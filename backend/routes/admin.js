const express = require('express');
const User = require('../models/User');
const Review = require('../models/Review');
const Watchlist = require('../models/Watchlist');
const Rating = require('../models/Rating');
const Dismissal = require('../models/Dismissal');
const tmdb = require('../utils/tmdb');
const { invalidate } = require('../utils/recommendations');
const { auth } = require('../middleware/auth');
const adminCheck = require('../middleware/admin');
const { choose, HttpError, wrap, objectId, pageNumber, containsRegex } = require('../utils/http');

const router = express.Router();
router.use(auth, adminCheck);

const PAGE_SIZE = 20;

/** Counts and sends one page of `Model`; `present` maps documents to JSON. */
async function sendPage(req, res, Model, { query, sort, key, populate, present }) {
  const page = pageNumber(req.query.page);
  const find = Model.find(query).sort(sort).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE);
  if (populate) find.populate(...populate);
  const [docs, totalCount] = await Promise.all([find.lean(), Model.countDocuments(query)]);
  res.json({
    success: true,
    [key]: await present(docs),
    totalCount,
    page,
    totalPages: Math.ceil(totalCount / PAGE_SIZE)
  });
}

const idsOfUsersMatching = async (search) =>
  (await User.find({ username: containsRegex(search) }).select('_id').limit(500).lean()).map((u) => u._id);

async function titlesFor(docs) {
  const cards = await tmdb.cards(docs);
  return docs.map((d, i) => d.title || cards[i]?.title || `${d.contentType} ${d.contentId}`);
}

/** GET /api/admin/stats */
router.get('/stats', wrap(async (req, res) => {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [totalUsers, newUsers, activeAdmins, totalReviews, flaggedReviews, totalRatings, totalWatchlistItems] =
    await Promise.all([
      User.countDocuments(),
      User.countDocuments({ createdAt: { $gte: since } }),
      User.countDocuments({ role: 'admin' }),
      Review.countDocuments(),
      Review.countDocuments({ isModerated: true }),
      Rating.countDocuments(),
      Watchlist.countDocuments()
    ]);
  res.json({
    success: true,
    stats: { totalUsers, newUsers, activeAdmins, totalReviews, flaggedReviews, totalRatings, totalWatchlistItems }
  });
}));

/** GET /api/admin/activity?days=30 - daily sign-ups, ratings and reviews */
router.get('/activity', wrap(async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 7), 90);
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (days - 1));

  const perDay = async (Model) => {
    const rows = await Model.aggregate([
      { $match: { createdAt: { $gte: start } } },
      { $group: { _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d' } }, count: { $sum: 1 } } }
    ]);
    return new Map(rows.map((r) => [r._id, r.count]));
  };
  const [users, ratings, reviews] = await Promise.all([User, Rating, Review].map(perDay));

  res.json({
    success: true,
    activity: Array.from({ length: days }, (_, i) => {
      const date = new Date(start.getTime() + i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      return { date, users: users.get(date) || 0, ratings: ratings.get(date) || 0, reviews: reviews.get(date) || 0 };
    })
  });
}));

/** GET /api/admin/top-content?metric=watchlist|ratings|reviews */
router.get('/top-content', wrap(async (req, res) => {
  const Model = choose({ watchlist: Watchlist, ratings: Rating, reviews: Review }, req.query.metric || 'watchlist');
  if (!Model) throw new HttpError(400, 'Metric must be watchlist, ratings or reviews');
  const rows = await Model.aggregate([
    { $group: { _id: { id: '$contentId', type: '$contentType' }, count: { $sum: 1 } } },
    { $sort: { count: -1, '_id.id': 1 } },
    { $limit: 8 }
  ]);
  const items = rows.map((r) => ({ contentId: r._id.id, contentType: r._id.type, count: r.count }));
  const titles = await titlesFor(items);
  res.json({ success: true, topContent: items.map((item, i) => ({ ...item, title: titles[i] })) });
}));

/** GET /api/admin/users */
router.get('/users', wrap(async (req, res) => {
  const { search, filter, sort } = req.query;
  const query = {};
  if (search) query.$or = [{ username: containsRegex(search) }, { email: containsRegex(search) }];
  if (filter === 'admins') query.role = 'admin';
  if (filter === 'users') query.role = 'user';

  await sendPage(req, res, User, {
    query,
    sort: choose({ oldest: { createdAt: 1 }, username: { username: 1 } }, sort) || { createdAt: -1 },
    key: 'users',
    present: async (users) => {
      const ids = users.map((u) => u._id);
      const countsIn = async (Model) => {
        const rows = await Model.aggregate([
          { $match: { userId: { $in: ids } } },
          { $group: { _id: '$userId', count: { $sum: 1 } } }
        ]);
        return new Map(rows.map((r) => [String(r._id), r.count]));
      };
      const [watchlist, ratings, reviews] = await Promise.all([Watchlist, Rating, Review].map(countsIn));
      return users.map((u) => ({
        id: u._id,
        username: u.username,
        email: u.email,
        role: u.role,
        avatar: u.avatar,
        createdAt: u.createdAt,
        watchlistCount: watchlist.get(String(u._id)) || 0,
        ratingsCount: ratings.get(String(u._id)) || 0,
        reviewsCount: reviews.get(String(u._id)) || 0
      }));
    }
  });
}));

/** PUT /api/admin/users/:userId/role */
router.put('/users/:userId/role', wrap(async (req, res) => {
  const userId = objectId(req.params.userId, 'user id');
  const { role } = req.body;
  if (!['user', 'admin'].includes(role)) throw new HttpError(400, 'Role must be "user" or "admin"');
  if (userId === req.user.id && role === 'user') throw new HttpError(400, 'You cannot remove your own admin access');

  const user = await User.findByIdAndUpdate(userId, { role }, { returnDocument: 'after' });
  if (!user) throw new HttpError(404, 'User not found');
  res.json({ success: true, user: { id: user._id, username: user.username, role: user.role } });
}));

/** DELETE /api/admin/users/:userId - removes the user and all their data */
router.delete('/users/:userId', wrap(async (req, res) => {
  const userId = objectId(req.params.userId, 'user id');
  if (userId === req.user.id) throw new HttpError(400, 'Delete your own account from your profile');
  const user = await User.findById(userId);
  if (!user) throw new HttpError(404, 'User not found');
  if (user.role === 'admin') throw new HttpError(400, 'Remove admin access before deleting this user');

  await Promise.all([Watchlist, Rating, Review, Dismissal].map((Model) => Model.deleteMany({ userId })));
  await user.deleteOne();
  invalidate(userId);
  res.json({ success: true });
}));

/** GET /api/admin/reviews */
router.get('/reviews', wrap(async (req, res) => {
  const { search, filter, sort } = req.query;
  const query = {};
  if (filter === 'active') query.isModerated = { $ne: true };
  if (filter === 'flagged') query.isModerated = true;
  if (search) query.$or = [{ reviewText: containsRegex(search) }, { userId: { $in: await idsOfUsersMatching(search) } }];

  await sendPage(req, res, Review, {
    query,
    sort: { createdAt: sort === 'oldest' ? 1 : -1 },
    key: 'reviews',
    populate: ['userId', 'username'],
    present: async (reviews) => {
      const titles = await titlesFor(reviews);
      return reviews.map((r, i) => ({
        reviewId: r._id,
        username: r.userId?.username || 'Deleted user',
        contentId: r.contentId,
        contentType: r.contentType,
        title: titles[i],
        reviewText: r.reviewText,
        createdAt: r.createdAt,
        isModerated: r.isModerated
      }));
    }
  });
}));

/** PUT /api/admin/reviews/:reviewId/moderate */
router.put('/reviews/:reviewId/moderate', wrap(async (req, res) => {
  const { isModerated } = req.body;
  if (typeof isModerated !== 'boolean') throw new HttpError(400, 'isModerated must be true or false');
  const review = await Review.findByIdAndUpdate(objectId(req.params.reviewId, 'review id'), { isModerated }, { timestamps: false });
  if (!review) throw new HttpError(404, 'Review not found');
  res.json({ success: true, isModerated });
}));

/** GET /api/admin/ratings */
router.get('/ratings', wrap(async (req, res) => {
  const { search, filter, sort } = req.query;
  const query = {};
  if (['movie', 'tv'].includes(filter)) query.contentType = filter;
  if (search) query.$or = [{ title: containsRegex(search) }, { userId: { $in: await idsOfUsersMatching(search) } }];

  await sendPage(req, res, Rating, {
    query,
    sort: choose({ oldest: { createdAt: 1 }, highest: { rating: -1, _id: 1 }, lowest: { rating: 1, _id: 1 } }, sort) || { createdAt: -1 },
    key: 'ratings',
    populate: ['userId', 'username'],
    present: async (ratings) => {
      const titles = await titlesFor(ratings);
      return ratings.map((r, i) => ({
        ratingId: r._id,
        username: r.userId?.username || 'Deleted user',
        contentId: r.contentId,
        contentType: r.contentType,
        title: titles[i],
        rating: r.rating,
        createdAt: r.createdAt
      }));
    }
  });
}));

/** DELETE /api/admin/ratings/:ratingId */
router.delete('/ratings/:ratingId', wrap(async (req, res) => {
  const rating = await Rating.findByIdAndDelete(objectId(req.params.ratingId, 'rating id'));
  if (!rating) throw new HttpError(404, 'Rating not found');
  invalidate(rating.userId);
  res.json({ success: true });
}));

module.exports = router;
