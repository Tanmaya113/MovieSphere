/** The ranking rules, checked on fixed candidates. No network or database. */
require('./helpers');
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { buildSeeds, buildTaste, collectVotes, rank, neighboursOf } = require('../utils/recommendations');

const [DRAMA, COMEDY, HORROR, FAMILY, ANIMATION, CRIME] = [18, 35, 27, 10751, 16, 80];
let nextId = 1;
const title = (name, genreIds, extra = {}) => ({
  id: 1e8 + nextId++, contentType: 'movie', title: name, genreIds, language: 'en', voteAverage: 7.5, voteCount: 5000, posterPath: '/p.jpg', ...extra
});
const seed = (name, genreIds, weight = 1, extra = {}) => {
  const t = title(name, genreIds, extra);
  return { type: t.contentType, id: t.id, title: name, genreIds, language: t.language, weight, rated: true };
};
/** Every card is suggested equally strongly by every seed, so only the ranking rules decide. */
const order = (seeds, cards, { limit = 20, exclude = new Set(), nudge } = {}) => {
  const lists = seeds.flatMap((s) => cards.map((card) => ({ card, seed: s, amount: 0.5 * s.weight })));
  return rank(collectVotes(seeds, lists, exclude), buildTaste(seeds), limit, nudge).map((c) => c.card.title);
};

describe('ranking', () => {
  test('better films come first when everything else is equal', () => {
    const cards = [title('Poor', [DRAMA], { voteAverage: 5 }), title('Great', [DRAMA], { voteAverage: 8.5 }), title('Fine', [DRAMA], { voteAverage: 7 })];
    assert.deepEqual(order([seed('Liked', [DRAMA])], cards), ['Great', 'Fine', 'Poor']);
  });

  test('a high score from a handful of votes does not win', () => {
    const cards = [title('Twelve fans', [DRAMA], { voteAverage: 9.8, voteCount: 12 }), title('Classic', [DRAMA], { voteAverage: 8.2 })];
    assert.equal(order([seed('Liked', [DRAMA])], cards)[0], 'Classic');
  });

  test('someone who loves Hindi films gets Hindi films first', () => {
    const seeds = ['A', 'B', 'C'].map((n) => seed(n, [DRAMA, COMEDY], 1, { language: 'hi' }));
    const cards = [title('English hit', [DRAMA, COMEDY], { voteAverage: 8.5 }), title('Hindi film', [DRAMA, COMEDY], { language: 'hi', voteAverage: 7 })];
    assert.equal(order(seeds, cards)[0], 'Hindi film');
  });

  test('a family viewer is kept away from films that are not for families', () => {
    const seeds = [seed('Toys', [ANIMATION, FAMILY, COMEDY]), seed('Ice', [ANIMATION, FAMILY])];
    const cards = [title('Cartoon for adults', [ANIMATION, COMEDY], { voteAverage: 8.5 }), title('Fish', [ANIMATION, FAMILY], { voteAverage: 6.5 })];
    assert.equal(order(seeds, cards)[0], 'Fish');
  });

  test('sharing genres beats sharing none', () => {
    const cards = [title('Unrelated', [COMEDY], { voteAverage: 8.5 }), title('Scary', [HORROR], { voteAverage: 7 })];
    assert.equal(order([seed('Haunted', [HORROR])], cards)[0], 'Scary');
  });

  test('disliked genres sink, for shows as well as films', () => {
    const liked = seed('Good show', [CRIME, DRAMA], 1, { contentType: 'tv' });
    const cards = [title('Crime show', [CRIME, DRAMA], { contentType: 'tv' }), title('Drama show', [DRAMA], { contentType: 'tv' })];
    assert.equal(order([liked], cards)[0], 'Crime show');
    const hated = ['X', 'Y', 'Z'].map((n) => seed(n, [CRIME], -1, { contentType: 'tv' }));
    const seeds = [liked, ...hated];
    const lists = cards.map((card) => ({ card, seed: liked, amount: 0.5 }));
    assert.equal(rank(collectVotes(seeds, lists, new Set()), buildTaste(seeds), 5)[0].card.title, 'Drama show');
  });

  test('titles suggested mostly by dislikes are dropped', () => {
    const [good, bad] = [seed('Good', [DRAMA]), seed('Bad', [DRAMA], -1)];
    const card = title('More of the bad one', [DRAMA]);
    const votes = collectVotes([good, bad], [{ card, seed: good, amount: 0.2 }, { card, seed: bad, amount: -0.4 }], new Set());
    assert.deepEqual(rank(votes, buildTaste([good, bad]), 5), []);
  });

  test('one favourite does not fill the row, and reasons name the closest favourite', () => {
    const [a, b] = [seed('Haunted', [HORROR]), seed('Jokes', [COMEDY], 0.6)];
    const cards = [...Array.from({ length: 20 }, (_, i) => title(`Horror ${i}`, [HORROR])), ...Array.from({ length: 5 }, (_, i) => title(`Comedy ${i}`, [COMEDY]))];
    const lists = [a, b].flatMap((s) => cards.map((card) => ({ card, seed: s, amount: 0.5 * s.weight })));
    const picks = rank(collectVotes([a, b], lists, new Set()), buildTaste([a, b]), 12);
    assert.ok(picks.some((p) => p.card.title.startsWith('Comedy')));
    for (const p of picks) assert.equal(p.reason, p.card.title.startsWith('Horror') ? a : b);
  });

  test('excluded titles never appear and the daily change only swaps close calls', () => {
    const cards = [title('Seen', [DRAMA]), title('Weak', [DRAMA], { voteAverage: 5 }), title('Strong', [DRAMA], { voteAverage: 8.5 })];
    const exclude = new Set([`movie_${cards[0].id}`]);
    const nudge = (c) => (c.card.title === 'Weak' ? 1.12 : 0.88);
    assert.deepEqual(order([seed('Liked', [DRAMA])], cards, { exclude, nudge }), ['Strong', 'Weak']);
  });
});

describe('seeds and model', () => {
  test('verdicts outrank saved titles, and dislikes are negative', () => {
    const seeds = buildSeeds(
      [{ contentType: 'movie', contentId: 1, rating: 5 }, { contentType: 'movie', contentId: 2, rating: 1 }],
      [{ contentType: 'movie', contentId: 1 }, { contentType: 'tv', contentId: 3 }]
    );
    assert.deepEqual(seeds.map((s) => [s.id, s.weight]), [[1, 1], [2, -1], [3, 0.3]]);
  });

  test('the model file gives sensible neighbours, strongest first', () => {
    const near = neighboursOf(603); // The Matrix
    assert.ok(near.length > 20);
    assert.ok(near.every((n, i) => n.similarity > 0 && n.similarity <= 1 && (!i || n.similarity <= near[i - 1].similarity)));
  });
});
