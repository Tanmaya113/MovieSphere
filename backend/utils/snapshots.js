/**
 * Ratings and watchlist entries keep a small copy of the title's TMDb data.
 * These helpers create that copy and fill it in for entries saved before the
 * fields existed.
 */
const tmdb = require('./tmdb');

const toSnapshot = (card) => ({
  title: card.title,
  posterPath: card.posterPath,
  genreIds: card.genreIds,
  year: card.year
});

async function backfill(Model, docs, extra = () => ({})) {
  const missing = docs.filter((d) => !d.genreIds).slice(0, 100);
  if (missing.length === 0) return docs;

  const cards = await tmdb.cards(missing);
  const writes = [];
  missing.forEach((doc, i) => {
    if (!cards[i]) return;
    const fields = { ...toSnapshot(cards[i]), ...extra(cards[i]) };
    Object.assign(doc, fields);
    writes.push({ updateOne: { filter: { _id: doc._id }, update: { $set: fields }, timestamps: false } });
  });
  if (writes.length) await Model.bulkWrite(writes);
  return docs;
}

module.exports = { toSnapshot, backfill };
