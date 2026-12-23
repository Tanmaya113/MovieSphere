/**
 * Personal recommendations.
 *
 * Four sources suggest candidates:
 *   1. The item-to-item model trained on MovieLens (ML/build_recommender.py):
 *      a strong taste signal, but only for films up to 2018, mostly in English.
 *   2. TMDb's own recommendations for the same titles: new films and TV.
 *   3. TMDb discover, for the languages and genres someone likes. This is what
 *      covers Hindi, Telugu, Korean and other cinema the model has never seen.
 *   4. The same lists for disliked titles, which count against a candidate.
 *
 * "People who liked X also liked Y" is not enough on its own: almost everyone
 * likes Toy Story. So each vote is scaled by how alike the two titles are, and
 * each candidate by how well it fits the person's languages, genres and dislikes.
 */
const path = require('path');
const fs = require('fs');
const Watchlist = require('../models/Watchlist');
const Rating = require('../models/Rating');
const Dismissal = require('../models/Dismissal');
const Cache = require('./cache');
const tmdb = require('./tmdb');

const MODEL_PATH = path.join(__dirname, '../data/similar-movies.json');
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const MAX_LIKED = 12;
const MAX_DISLIKED = 6;
const MAX_LOOKUPS = 40; // model candidates whose details are fetched
const FAMILY = 10751;

const cache = new Cache({ max: 500 });

const { movies: model, scale } = (() => {
  try {
    return JSON.parse(fs.readFileSync(MODEL_PATH, 'utf8'));
  } catch {
    console.warn('Recommendation model not found. Run: python ML/build_recommender.py');
    return { movies: {}, scale: 1 };
  }
})();

const keyOf = (type, id) => `${type}_${id}`;

/** -1 (hated) to +1 (loved). Trash=1, Mehhh=2.5, Viewable=4, Masterpiece=5. */
const ratingWeight = (rating) => Math.max(-1, Math.min(1, (rating - 3) / 2));

/** Neighbours of a movie as [{ id, similarity 0..1 }]. */
function neighboursOf(movieId) {
  const flat = model[movieId] || [];
  const out = [];
  for (let i = 0; i < flat.length; i += 2) out.push({ id: flat[i], similarity: flat[i + 1] / scale });
  return out;
}

/** Turns ratings and watchlist entries into weighted seeds, strongest first. */
function buildSeeds(ratings, watchlist) {
  const seeds = new Map();
  for (const r of ratings) {
    seeds.set(keyOf(r.contentType, r.contentId), {
      type: r.contentType, id: r.contentId, title: r.title, genreIds: r.genreIds || [], weight: ratingWeight(r.rating), rated: true
    });
  }
  for (const w of watchlist) {
    const key = keyOf(w.contentType, w.contentId);
    // Saving something is interest, not praise, so it counts for less.
    if (!seeds.has(key)) {
      seeds.set(key, { type: w.contentType, id: w.contentId, title: w.title, genreIds: w.genreIds || [], weight: 0.3, rated: false });
    }
  }
  return [...seeds.values()].sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
}

/* --------------------------------------------------------------- taste --- */

/** Movies and TV use different ids for the same idea; compare like with like. */
const SPLIT_GENRES = { 10759: [28, 12], 10765: [878, 14], 10762: [FAMILY, 16], 10768: [10752] };
const genresOf = (item) => [...new Set((item.genreIds || []).flatMap((g) => SPLIT_GENRES[g] || [g]))];

/** What the seeds say about languages, genres and family viewing. */
function buildTaste(seeds) {
  const liked = seeds.filter((s) => s.weight > 0);
  const total = liked.reduce((sum, s) => sum + s.weight, 0) || 1;
  const languages = {};
  const genres = {};
  let family = 0;
  for (const s of liked) {
    if (s.language) languages[s.language] = (languages[s.language] || 0) + s.weight / total;
    if (genresOf(s).includes(FAMILY)) family += s.weight / total;
  }
  for (const s of seeds) {
    for (const g of genresOf(s)) {
      const entry = (genres[g] = genres[g] || { up: 0, down: 0 });
      if (s.weight > 0) entry.up += s.weight;
      else entry.down -= s.weight;
    }
  }
  // -1 (always disliked) to +1 (always liked); a single title says little.
  const genreScore = Object.fromEntries(
    Object.entries(genres).map(([g, { up, down }]) => [g, (up - down) / (up + down + 1)])
  );
  return { languages, genreScore, hasLikes: liked.length > 0, familyOnly: liked.length >= 2 && family >= 0.7 };
}

/** 0.2 for nothing in common up to 1 for the same mix of genres. */
function likeness(a, b) {
  const [x, y] = [genresOf(a), genresOf(b)];
  if (!x.length || !y.length) return 0.5;
  const shared = x.filter((g) => y.includes(g)).length;
  if (!shared) return 0.2;
  return Math.min(1, 0.45 + shared / new Set([...x, ...y]).size);
}

/** How well a title suits this person overall; 1 is neutral. */
function fit(taste, card) {
  const genres = genresOf(card);
  const scores = genres.map((g) => taste.genreScore[g] || 0);
  const genreFit = scores.length ? 1 + 0.7 * (scores.reduce((a, b) => a + b, 0) / scores.length) : 1;
  const known = Object.keys(taste.languages).length > 0 && card.language;
  const languageFit = known ? Math.min(1, 0.2 + 1.6 * (taste.languages[card.language] || 0)) : 1;
  const familyFit = taste.familyOnly && !genres.includes(FAMILY) ? 0.15 : 1;
  return genreFit * languageFit * familyFit;
}

/* --------------------------------------------------------------- votes --- */

/**
 * Collects every vote per candidate.
 * `lists` holds { card, seed, amount } suggestions that came from TMDb.
 */
function collectVotes(seeds, lists, exclude) {
  const candidates = new Map();
  const vote = (type, id, amount, seed, card) => {
    const key = keyOf(type, id);
    if (exclude.has(key)) return;
    const entry = candidates.get(key) || { type, id, votes: [], card: null };
    entry.votes.push({ seed, amount });
    entry.card = entry.card || card || null;
    candidates.set(key, entry);
  };
  for (const seed of seeds) {
    if (seed.type !== 'movie') continue;
    for (const n of neighboursOf(seed.id)) vote('movie', n.id, seed.weight * n.similarity, seed);
  }
  for (const { card, seed, amount } of lists) vote(card.contentType, card.id, amount, seed, card);
  return [...candidates.values()];
}

/** Pulls small-sample averages toward 6.5, so 9.8 from 12 votes is not a hit. */
const qualityOf = (card) => (card.voteAverage * card.voteCount + 6.5 * 250) / (card.voteCount + 250);

/** Best first. `nudge(candidate)` is a factor near 1 that varies the order from day to day. */
function rank(candidates, taste, limit, nudge = () => 1) {
  const scored = [];
  for (const c of candidates) {
    if (!c.card) continue;
    let score = 0;
    let best = 0;
    c.reason = null;
    for (const { seed, amount } of c.votes) {
      const value = amount * likeness(seed, c.card);
      score += value;
      if (value > best) [best, c.reason] = [value, seed];
    }
    if (score <= 0) continue;
    // Squared, so a 6.0 clearly loses to an 8.0 that got the same votes.
    c.final = score * fit(taste, c.card) * (qualityOf(c.card) / 7) ** 2 * nudge(c);
    scored.push(c);
  }
  scored.sort((a, b) => b.final - a.final);

  // Share the row between favourites, without padding it with weak matches
  // when there are only a few of them.
  const reasons = new Set(scored.map((c) => c.reason)).size;
  const maxPerSeed = Math.max(4, Math.ceil((1.6 * limit) / reasons));
  const picked = [];
  const overflow = [];
  const perSeed = new Map();
  for (const c of scored) {
    const used = perSeed.get(c.reason) || 0;
    (used >= maxPerSeed ? overflow : picked).push(c);
    perSeed.set(c.reason, used + 1);
  }
  return [...picked, ...overflow].slice(0, limit);
}

/** A stable value from 0 to 1 for a piece of text. */
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}

/* ------------------------------------------------------------- sources --- */

/** Adds language, genres and TMDb's own suggestions to a seed. */
async function describe(seed) {
  try {
    const { card, recommendations } = await tmdb.related(seed.type, seed.id);
    Object.assign(seed, { title: card.title, genreIds: card.genreIds, language: card.language });
    return recommendations.slice(0, 20).map((c, i) => ({
      card: c, seed, amount: seed.weight * (seed.weight > 0 ? 0.6 : 0.4) * (1 - i / 25)
    }));
  } catch {
    return null; // one failed lookup should not empty the row
  }
}

/** Well-liked titles in the languages and genres of the liked seeds. */
async function discoverFor(liked, taste) {
  const groups = new Map();
  for (const s of liked) {
    // The model already covers English films well.
    if (!s.language || (s.language === 'en' && s.type === 'movie')) continue;
    const key = `${s.type}|${s.language}`;
    groups.set(key, [...(groups.get(key) || []), s]);
  }
  const lists = await Promise.all([...groups].slice(0, 3).map(async ([key, seeds]) => {
    const [type, language] = key.split('|');
    const counts = new Map();
    for (const s of seeds) for (const g of s.genreIds) counts.set(g, (counts.get(g) || 0) + s.weight);
    const genres = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g).join('|');
    const pages = await Promise.all(['popular', 'rating'].map((sort) =>
      tmdb.discover(type, { language, genres, sort, minRating: 6.5, minVotes: sort === 'rating' ? 100 : 50 })
        .then((p) => p.results).catch(() => [])));
    return pages.flatMap((cards) => cards.map((card, i) => {
      // Credit the most similar favourite, which is the honest reason to show.
      const seed = seeds.reduce((best, s) => (s.weight * likeness(s, card) > best.weight * likeness(best, card) ? s : best));
      return { card, seed, amount: seed.weight * 0.5 * (1 - i / 30) * (0.5 + taste.languages[language] / 2) };
    }));
  }));
  return lists.flat();
}

/** Popular titles, minus what the person has seen or tends to dislike. */
async function fallback(status, limit, exclude = new Set(), taste = null) {
  const pages = await Promise.all([
    tmdb.trending('all', 'week'),
    ...(taste ? [tmdb.list('movie', 'top_rated', 1), tmdb.list('tv', 'top_rated', 1)] : [])
  ]);
  let cards = pages.flatMap((p) => p.results).filter((c, i, all) =>
    !exclude.has(keyOf(c.contentType, c.id)) && all.findIndex((o) => o.id === c.id && o.contentType === c.contentType) === i);
  if (taste) {
    const value = (c) => fit(taste, c) * (qualityOf(c) / 7) ** 2;
    cards = cards.sort((a, b) => value(b) - value(a));
  }
  return { status, personalized: false, seedCount: 0, recommendations: cards.slice(0, limit) };
}

/**
 * status: 'personal'     picks based on what the person likes
 *         'avoiding'     only dislikes so far: popular titles that avoid them
 *         'new'          nothing rated or saved yet
 *         'unavailable'  TMDb could not be reached; try again shortly
 */
async function recommend({ ratings = [], watchlist = [], dismissed = [] }, limit, nudge) {
  const all = buildSeeds(ratings, watchlist);
  const exclude = new Set([
    ...all.map((s) => keyOf(s.type, s.id)),
    ...dismissed.map((d) => keyOf(d.contentType, d.contentId))
  ]);
  if (all.length === 0) return fallback('new', limit, exclude);

  const liked = all.filter((s) => s.weight > 0).slice(0, MAX_LIKED);
  const disliked = all.filter((s) => s.weight < 0).slice(0, MAX_DISLIKED);
  const seeds = [...liked, ...disliked];
  const described = await Promise.all(seeds.map(describe));
  const taste = buildTaste(seeds);
  if (liked.length === 0) return fallback('avoiding', limit, exclude, taste);

  const lists = [...described.filter(Boolean).flat(), ...(await discoverFor(liked, taste))];
  const candidates = collectVotes(seeds, lists, exclude);

  // TMDb suggestions arrive with details; model ones need a request each.
  const total = (c) => c.votes.reduce((sum, v) => sum + v.amount, 0);
  const missing = candidates.filter((c) => !c.card).sort((a, b) => total(b) - total(a)).slice(0, MAX_LOOKUPS);
  const loaded = await tmdb.cards(missing.map((c) => ({ contentType: c.type, contentId: c.id })));
  missing.forEach((c, i) => { c.card = loaded[i]; });

  const ranked = rank(candidates.filter((c) => c.card?.posterPath), taste, limit, nudge);
  if (ranked.length === 0) return fallback('unavailable', limit, exclude);

  return {
    status: 'personal',
    personalized: true,
    // Built while some lookups failed: fine to show, not worth keeping.
    partial: described.includes(null) || undefined,
    seedCount: liked.length,
    recommendations: ranked.map((c) => ({
      ...c.card,
      reason: c.reason?.title
        ? { title: c.reason.title, contentType: c.reason.type, id: c.reason.id, rated: c.reason.rated }
        : null
    }))
  };
}

/* --------------------------------------------------------------- cache --- */

/** Raised by every change, so a slow job cannot store picks from old ratings. */
const versions = new Map();
const versionOf = (key) => versions.get(key) || 0;

async function getRecommendations(userId, limit = 18) {
  const key = String(userId);
  const day = new Date().toISOString().slice(0, 10);
  const hit = cache.get(key);
  if (hit?.fresh && hit.value.limit >= limit && hit.value.day === day) {
    return { ...hit.value.data, recommendations: hit.value.data.recommendations.slice(0, limit) };
  }

  const version = versionOf(key);
  const newest = (Model, field) => Model.find({ userId }).sort({ [field]: -1 }).limit(300).lean();
  const [ratings, watchlist, dismissed] = await Promise.all([
    newest(Rating, 'updatedAt'), newest(Watchlist, 'addedAt'), Dismissal.find({ userId }).lean()
  ]);
  // Close calls change places daily, so the row does not look frozen.
  const nudge = (c) => 0.88 + 0.24 * hash(`${key}|${day}|${c.type}|${c.id}`);
  const data = await recommend({ ratings, watchlist, dismissed }, limit, nudge);

  if (versionOf(key) === version) {
    const complete = data.status !== 'unavailable' && !data.partial;
    cache.set(key, { data, limit, day }, complete ? HOUR : MINUTE);
  }
  return data;
}

/** Called whenever ratings, the watchlist or dismissals change. */
function invalidate(userId) {
  const key = String(userId);
  versions.set(key, versionOf(key) + 1);
  cache.delete(key);
}

module.exports = { getRecommendations, recommend, invalidate, buildSeeds, buildTaste, collectVotes, rank, neighboursOf, ratingWeight };
