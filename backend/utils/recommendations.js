/**
 * Personal recommendations.
 *
 * Two sources vote on every candidate:
 *   1. The item-to-item model trained on MovieLens (ML/build_recommender.py):
 *      strong taste signal, but it only knows films up to 2018.
 *   2. TMDb's own recommendations for the same titles: covers new films and TV.
 *
 * Each vote is weighted by how much the person liked the title it came from,
 * and the strongest vote becomes the reason shown on the card.
 */
const path = require('path');
const fs = require('fs');
const Watchlist = require('../models/Watchlist');
const Rating = require('../models/Rating');
const Cache = require('./cache');
const tmdb = require('./tmdb');

const MODEL_PATH = path.join(__dirname, '../data/similar-movies.json');
const HOUR = 60 * 60 * 1000;

const MAX_SEEDS = 12; // titles whose neighbours are looked up
const MAX_TMDB_SEEDS = 6; // each of these costs one TMDb request
const MAX_PER_SEED = 4; // keeps one favourite from filling the whole row

const cache = new Cache({ max: 500 });

const model = (() => {
  try {
    return JSON.parse(fs.readFileSync(MODEL_PATH, 'utf8')).movies;
  } catch {
    console.warn('Recommendation model not found. Run: python ML/build_recommender.py');
    return {};
  }
})();

const keyOf = (type, id) => `${type}_${id}`;

/** -1 (hated) to +1 (loved). Trash=1, Mehhh=2.5, Viewable=4, Masterpiece=5. */
const ratingWeight = (rating) => Math.max(-1, Math.min(1, (rating - 3) / 2));

/** Neighbours of a movie as [{ id, similarity 0..1 }]. */
function neighboursOf(movieId) {
  const flat = model[movieId] || [];
  const out = [];
  for (let i = 0; i < flat.length; i += 2) out.push({ id: flat[i], similarity: flat[i + 1] / 100 });
  return out;
}

/** Turns ratings and watchlist entries into weighted seeds, strongest first. */
function buildSeeds(ratings, watchlist) {
  const seeds = new Map();
  for (const r of ratings) {
    seeds.set(keyOf(r.contentType, r.contentId), {
      type: r.contentType, id: r.contentId, title: r.title, weight: ratingWeight(r.rating), rated: true
    });
  }
  for (const w of watchlist) {
    const key = keyOf(w.contentType, w.contentId);
    // Saving something is interest, not praise, so it counts for less.
    if (!seeds.has(key)) {
      seeds.set(key, { type: w.contentType, id: w.contentId, title: w.title, weight: 0.3, rated: false });
    }
  }
  return [...seeds.values()].sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
}

/** Adds up votes per candidate and remembers which seed argued hardest. */
function collectVotes(seeds, tmdbLists, exclude) {
  const candidates = new Map();
  const vote = (type, id, amount, seed, card) => {
    const key = keyOf(type, id);
    if (exclude.has(key)) return;
    const entry = candidates.get(key) || { type, id, score: 0, best: 0, reason: null, card: null };
    entry.score += amount;
    if (amount > entry.best) {
      entry.best = amount;
      entry.reason = seed;
    }
    entry.card = entry.card || card || null;
    candidates.set(key, entry);
  };

  for (const seed of seeds) {
    if (seed.type === 'movie') {
      for (const n of neighboursOf(seed.id)) vote('movie', n.id, seed.weight * n.similarity, seed);
    }
    (tmdbLists.get(seed) || []).forEach((card, rank) => {
      vote(card.contentType, card.id, seed.weight * 0.6 * (1 - rank / 25), seed, card);
    });
  }
  return [...candidates.values()].filter((c) => c.score > 0);
}

/** Pulls small-sample averages toward 6.5, so 9.8 from 12 votes is not a hit. */
const qualityOf = (card) => (card.voteAverage * card.voteCount + 6.5 * 300) / (card.voteCount + 300);

function rank(candidates, limit) {
  for (const c of candidates) c.final = c.score * (0.4 + qualityOf(c.card) / 10);
  candidates.sort((a, b) => b.final - a.final);

  const picked = [];
  const overflow = [];
  const perSeed = new Map();
  for (const c of candidates) {
    const used = perSeed.get(c.reason) || 0;
    if (used >= MAX_PER_SEED) overflow.push(c);
    else {
      perSeed.set(c.reason, used + 1);
      picked.push(c);
    }
  }
  return [...picked, ...overflow].slice(0, limit);
}

async function trendingFallback(limit) {
  const { results } = await tmdb.trending('all', 'week');
  return { personalized: false, seedCount: 0, recommendations: results.slice(0, limit) };
}

async function generate(userId, limit) {
  const [ratings, watchlist] = await Promise.all([
    Rating.find({ userId }).sort({ updatedAt: -1 }).limit(300).lean(),
    Watchlist.find({ userId }).sort({ addedAt: -1 }).limit(300).lean()
  ]);

  const all = buildSeeds(ratings, watchlist);
  const liked = all.filter((s) => s.weight > 0).slice(0, MAX_SEEDS);
  if (liked.length === 0) return trendingFallback(limit);
  const disliked = all.filter((s) => s.weight < 0).slice(0, MAX_SEEDS);

  const exclude = new Set(all.map((s) => keyOf(s.type, s.id)));
  const tmdbLists = new Map();
  await Promise.all(
    liked.slice(0, MAX_TMDB_SEEDS).map(async (seed) => {
      try {
        const raw = await tmdb.rawDetails(seed.type, seed.id);
        seed.title = raw.title || raw.name;
        tmdbLists.set(seed, tmdb.toCards(raw.recommendations?.results, seed.type).slice(0, 20));
      } catch {
        /* one missing seed should not empty the row */
      }
    })
  );

  // Dislikes only subtract through the model: TMDb lists are too broad for that.
  const pool = collectVotes([...liked, ...disliked], tmdbLists, exclude)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit * 2 + 6);

  const missing = pool.filter((c) => !c.card);
  const loaded = await tmdb.cards(missing.map((c) => ({ contentType: c.type, contentId: c.id })));
  missing.forEach((c, i) => { c.card = loaded[i]; });

  const ranked = rank(pool.filter((c) => c.card?.posterPath), limit);
  if (ranked.length === 0) return trendingFallback(limit);

  return {
    personalized: true,
    seedCount: liked.length,
    recommendations: ranked.map((c) => ({
      ...c.card,
      reason: c.reason?.title
        ? { title: c.reason.title, contentType: c.reason.type, id: c.reason.id, rated: c.reason.rated }
        : null
    }))
  };
}

async function getRecommendations(userId, limit = 18) {
  const key = String(userId);
  const hit = cache.get(key);
  if (hit?.fresh && hit.value.limit >= limit) {
    return { ...hit.value.data, recommendations: hit.value.data.recommendations.slice(0, limit) };
  }
  const data = await generate(userId, limit);
  cache.set(key, { data, limit }, HOUR);
  return data;
}

/** Called whenever ratings or the watchlist change. */
const invalidate = (userId) => cache.delete(String(userId));

module.exports = { getRecommendations, invalidate, buildSeeds, collectVotes, rank, neighboursOf, ratingWeight };
