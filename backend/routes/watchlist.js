const express = require('express');
const Watchlist = require('../models/Watchlist');
const Rating = require('../models/Rating');
const tmdb = require('../utils/tmdb');
const { toSnapshot, backfill } = require('../utils/snapshots');
const { invalidate } = require('../utils/recommendations');
const { auth } = require('../middleware/auth');
const { HttpError, wrap, mediaType, contentId, text } = require('../utils/http');

const router = express.Router();
router.use(auth);

const STATUSES = ['planned', 'watching', 'watched'];

function watchStatus(value) {
  if (!STATUSES.includes(value)) throw new HttpError(400, 'Status must be planned, watching or watched');
  return value;
}

const own = (req) => ({
  userId: req.user._id,
  contentId: contentId(req.params.contentId),
  contentType: mediaType(req.params.contentType)
});

const toItem = (doc, rating) => ({
  id: doc.contentId,
  contentType: doc.contentType,
  title: doc.title,
  posterPath: doc.posterPath,
  year: doc.year || null,
  voteAverage: doc.voteAverage || 0,
  genreIds: doc.genreIds || [],
  status: doc.status || 'planned', // entries saved before statuses existed
  addedAt: doc.addedAt,
  userRating: rating ?? null
});

/** GET /api/watchlist */
router.get('/', wrap(async (req, res) => {
  const mine = { userId: req.user._id };
  const [items, ratings] = await Promise.all([
    Watchlist.find(mine).sort({ addedAt: -1 }).lean(),
    Rating.find(mine).select('contentId contentType rating').lean()
  ]);
  await backfill(Watchlist, items, (card) => ({ voteAverage: card.voteAverage }));

  const ratingOf = new Map(ratings.map((r) => [`${r.contentType}_${r.contentId}`, r.rating]));
  res.json({
    success: true,
    watchlist: items.map((i) => toItem(i, ratingOf.get(`${i.contentType}_${i.contentId}`))),
    totalCount: items.length
  });
}));

/** GET /api/watchlist/ids - compact map used to mark cards across the site */
router.get('/ids', wrap(async (req, res) => {
  const items = await Watchlist.find({ userId: req.user._id }).select('contentId contentType status').lean();
  res.json({
    success: true,
    ids: Object.fromEntries(items.map((i) => [`${i.contentType}_${i.contentId}`, i.status || 'planned']))
  });
}));

/** POST /api/watchlist - safe to repeat; a second add changes nothing */
router.post('/', wrap(async (req, res) => {
  const filter = {
    userId: req.user._id,
    contentId: contentId(req.body.contentId),
    contentType: mediaType(req.body.contentType)
  };
  const status = watchStatus(req.body.status ?? 'planned');

  const card = await tmdb.card(filter.contentType, filter.contentId).catch((error) => {
    if (error.status === 404) throw error;
    return null;
  });
  const snapshot = card
    ? { ...toSnapshot(card), voteAverage: card.voteAverage }
    : { title: text(req.body.title, 'Title', { max: 300 }) };

  const result = await Watchlist.updateOne(
    filter,
    { $setOnInsert: { ...snapshot, status, addedAt: new Date() } },
    { upsert: true, runValidators: true }
  );
  invalidate(req.user._id);
  res.status(result.upsertedCount ? 201 : 200).json({ success: true, added: result.upsertedCount > 0 });
}));

/** PATCH /api/watchlist/:contentType/:contentId - change the status */
router.patch('/:contentType/:contentId', wrap(async (req, res) => {
  const status = watchStatus(req.body.status);
  const result = await Watchlist.updateOne(own(req), { $set: { status } });
  if (!result.matchedCount) throw new HttpError(404, 'That title is not on your watchlist');
  res.json({ success: true, status });
}));

/** DELETE /api/watchlist/:contentType/:contentId */
router.delete('/:contentType/:contentId', wrap(async (req, res) => {
  const result = await Watchlist.deleteOne(own(req));
  if (!result.deletedCount) throw new HttpError(404, 'That title is not on your watchlist');
  invalidate(req.user._id);
  res.json({ success: true });
}));

module.exports = router;
