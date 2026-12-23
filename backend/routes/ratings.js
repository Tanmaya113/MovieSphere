const express = require('express');
const Rating = require('../models/Rating');
const Watchlist = require('../models/Watchlist');
const tmdb = require('../utils/tmdb');
const { toSnapshot } = require('../utils/snapshots');
const { invalidate } = require('../utils/recommendations');
const { auth, optionalAuth } = require('../middleware/auth');
const { HttpError, wrap, mediaType, contentId } = require('../utils/http');

const router = express.Router();

/** Average, count and verdict breakdown for one title. */
async function summarize(filter) {
  const groups = await Rating.aggregate([
    { $match: filter },
    { $group: { _id: '$rating', count: { $sum: 1 } } }
  ]);
  const verdicts = { trash: 0, mehhh: 0, viewable: 0, masterpiece: 0 };
  let count = 0;
  let sum = 0;
  for (const g of groups) {
    verdicts[Rating.verdictOf(g._id)] += g.count;
    count += g.count;
    sum += g._id * g.count;
  }
  return { avgRating: count ? Math.round((sum / count) * 10) / 10 : null, ratingCount: count, verdicts };
}

/** GET /api/ratings - every rating of the signed-in user, as a compact map */
router.get('/', auth, wrap(async (req, res) => {
  const ratings = await Rating.find({ userId: req.user._id }).select('contentId contentType rating').lean();
  res.json({
    success: true,
    ratings: Object.fromEntries(ratings.map((r) => [`${r.contentType}_${r.contentId}`, r.rating]))
  });
}));

/** POST /api/ratings - create or change your rating */
router.post('/', auth, wrap(async (req, res) => {
  const filter = { contentId: contentId(req.body.contentId), contentType: mediaType(req.body.contentType) };
  const { rating } = req.body;
  if (typeof rating !== 'number' || rating < 0.5 || rating > 5 || rating % 0.5 !== 0) {
    throw new HttpError(400, 'Rating must be from 0.5 to 5 in steps of 0.5');
  }

  const card = await tmdb.card(filter.contentType, filter.contentId).catch((error) => {
    if (error.status === 404) throw error;
    return null; // TMDb being down should not lose someone's rating
  });
  const mine = { ...filter, userId: req.user._id };
  await Rating.findOneAndUpdate(
    mine,
    { $set: { rating, ...(card && toSnapshot(card)) } },
    { upsert: true, runValidators: true }
  );
  // You can only judge what you have seen.
  await Watchlist.updateOne(mine, { $set: { status: 'watched' } });
  invalidate(req.user._id);

  res.json({ success: true, userRating: rating, ...(await summarize(filter)) });
}));

/** GET /api/ratings/:contentType/:contentId */
router.get('/:contentType/:contentId', optionalAuth, wrap(async (req, res) => {
  const filter = { contentId: contentId(req.params.contentId), contentType: mediaType(req.params.contentType) };
  const [summary, own] = await Promise.all([
    summarize(filter),
    req.user ? Rating.findOne({ ...filter, userId: req.user._id }).lean() : null
  ]);
  res.json({ success: true, ...summary, userRating: own?.rating ?? null });
}));

/** DELETE /api/ratings/:contentType/:contentId */
router.delete('/:contentType/:contentId', auth, wrap(async (req, res) => {
  const filter = { contentId: contentId(req.params.contentId), contentType: mediaType(req.params.contentType) };
  const removed = await Rating.findOneAndDelete({ ...filter, userId: req.user._id });
  if (!removed) throw new HttpError(404, 'You have not rated this title');
  invalidate(req.user._id);
  res.json({ success: true, userRating: null, ...(await summarize(filter)) });
}));

module.exports = router;
