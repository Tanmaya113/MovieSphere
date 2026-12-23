/**
 * Prints live recommendations for a few very different tastes, so a change to
 * the ranking can be judged by eye. Uses TMDb but no database.
 *
 *   npm run check:picks            every profile
 *   npm run check:picks -- hindi   one profile
 */
const tmdb = require('../utils/tmdb');
const { recommend } = require('../utils/recommendations');

const m = (...ids) => ids.map((id) => ['movie', id]);
const tv = (...ids) => ids.map((id) => ['tv', id]);
const PROFILES = {
  hindi: { love: m(20453, 19404, 360814, 7508, 297222) }, // 3 Idiots, DDLJ, Dangal, Like Stars on Earth, PK
  telugu: { love: m(256040, 350312, 579974) }, // Baahubali 1 and 2, RRR
  family: { love: m(862, 354912, 109445) }, // Toy Story, Coco, Frozen
  romance: { love: m(597, 11036, 4348, 8966) }, // Titanic, The Notebook, Pride & Prejudice, Twilight
  horror: { love: m(694, 948, 138843, 419430, 493922) }, // The Shining, Halloween, The Conjuring, Get Out, Hereditary
  shows: { love: tv(1396, 60059, 1398) }, // Breaking Bad, Better Call Saul, The Sopranos
  'crime show hater': { love: tv(1396), hate: tv(1398, 1438, 60059) },
  'only dislikes': { hate: m(694, 948, 138843, 419430) },
  mixed: { love: m(20453, 27205, 496243, 129) } // 3 Idiots, Inception, Parasite, Spirited Away
};

(async () => {
  const wanted = process.argv.slice(2);
  for (const [name, { love = [], hate = [] }] of Object.entries(PROFILES)) {
    if (wanted.length && !wanted.includes(name)) continue;
    const entries = [...love.map((t) => [...t, 5]), ...hate.map((t) => [...t, 1])];
    const cards = await tmdb.cards(entries.map(([contentType, contentId]) => ({ contentType, contentId })));
    const ratings = entries.map(([contentType, contentId, rating], i) =>
      ({ contentType, contentId, rating, title: cards[i]?.title, genreIds: cards[i]?.genreIds }));
    const started = Date.now();
    const { status, recommendations } = await recommend({ ratings }, 20);
    console.log(`\n${name} (${status}, ${Date.now() - started} ms): ${ratings.map((r) => `${r.rating > 3 ? '+' : '-'}${r.title}`).join(', ')}`);
    for (const r of recommendations) {
      console.log(`  ${r.voteAverage.toFixed(1)} ${r.language} ${r.contentType.padEnd(5)} ${r.title} (${r.year})${r.reason ? `  <- ${r.reason.title}` : ''}`);
    }
  }
})();
