const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Watchlist = require('../models/Watchlist');
const Rating = require('../models/Rating');
const Review = require('../models/Review');
const Dismissal = require('../models/Dismissal');
const tmdb = require('../utils/tmdb');
const { backfill } = require('../utils/snapshots');
const { invalidate } = require('../utils/recommendations');
const { auth, startSession, endSession } = require('../middleware/auth');
const { publicUser, consentNow, emailAddress, PASSWORD } = require('./auth');
const { HttpError, wrap, text } = require('../utils/http');
const { env } = require('../config/env');

const router = express.Router();

/** Everything here is about your own account. */
router.use('/:userId', auth, (req, res, next) => {
  next(req.params.userId === req.user.id ? undefined : new HttpError(403, 'You can only access your own account'));
});

/** GET /api/users/:userId */
router.get('/:userId', (req, res) => {
  res.json({ success: true, user: publicUser(req.user) });
});

/** PUT /api/users/:userId - change profile colour, or email with `currentPassword` */
router.put('/:userId', wrap(async (req, res) => {
  const { user } = req;
  if (req.body.email !== undefined) {
    const email = emailAddress(req.body.email);
    // Whoever controls the email can reset the password, so ask for it first.
    if (email !== user.email) {
      const password = text(req.body.currentPassword, 'Current password', { max: 200, trim: false });
      const { password: hashed } = await User.findById(user._id).select('password');
      if (!(await bcrypt.compare(password, hashed))) throw new HttpError(400, 'Current password is incorrect');
      user.resetPasswordToken = null; // links sent to the old address stop working
      user.resetPasswordExpires = null;
    }
    if (await User.exists({ email, _id: { $ne: user._id } })) {
      throw new HttpError(409, 'That email already has an account');
    }
    user.email = email;
  }
  if (req.body.avatar !== undefined) {
    const { avatar } = req.body;
    if (avatar !== null && !/^#[0-9a-f]{6}$/i.test(String(avatar))) {
      throw new HttpError(400, 'Profile colour must look like #22b8e6');
    }
    user.avatar = avatar;
  }
  await user.save();
  res.json({ success: true, user: publicUser(user) });
}));

/** PUT /api/users/:userId/consent - an existing member agrees to the current privacy notice */
router.put('/:userId/consent', wrap(async (req, res) => {
  if (req.body.consent !== true || req.body.adult !== true) {
    throw new HttpError(400, 'Confirm that you are 18 or over and agree to the privacy notice');
  }
  req.user.consent = consentNow();
  await req.user.save();
  res.json({ success: true, user: publicUser(req.user) });
}));

/** GET /api/users/:userId/export - everything held about you, as a file */
router.get('/:userId/export', wrap(async (req, res) => {
  const mine = { userId: req.user._id };
  const entries = (Model) => Model.find(mine).select('-_id -userId -__v').lean();
  const [watchlist, verdicts, reviews, notInterested] = await Promise.all([Watchlist, Rating, Review, Dismissal].map(entries));
  const { username, email, role, avatar, createdAt, updatedAt, consent } = req.user.toJSON();
  res.set({
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': 'attachment; filename="moviesphere-data.json"'
  });
  res.send(JSON.stringify({
    about: `Your MovieSphere data. Purposes and recipients: ${env.frontendUrl}/privacy.html`,
    exportedAt: new Date(),
    account: { username, email, role, avatar, createdAt, updatedAt, consent: consent || null },
    watchlist,
    verdicts,
    reviews,
    notInterested
  }, null, 2));
}));

/** PUT /api/users/:userId/password */
router.put('/:userId/password', wrap(async (req, res) => {
  const current = text(req.body.currentPassword, 'Current password', { max: 200, trim: false });
  const next = text(req.body.newPassword, 'New password', PASSWORD);

  const user = await User.findById(req.user._id);
  if (!(await user.comparePassword(current))) throw new HttpError(400, 'Current password is incorrect');

  user.password = next;
  await user.save();
  startSession(res, user); // other devices are signed out, this one stays in
  res.json({ success: true, message: 'Password changed' });
}));

/** DELETE /api/users/:userId - delete your account and everything in it */
router.delete('/:userId', wrap(async (req, res) => {
  const password = text(req.body.password, 'Password', { max: 200, trim: false });
  const user = await User.findById(req.user._id);
  if (!(await user.comparePassword(password))) throw new HttpError(400, 'Password is incorrect');
  if (user.role === 'admin' && (await User.countDocuments({ role: 'admin' })) === 1) {
    throw new HttpError(400, 'Make someone else an admin before deleting the only admin account');
  }
  const mine = { userId: user._id };
  await Promise.all([Watchlist.deleteMany(mine), Rating.deleteMany(mine), Review.deleteMany(mine), Dismissal.deleteMany(mine)]);
  await user.deleteOne();
  invalidate(user._id);
  await endSession(req, res);
  res.json({ success: true });
}));

const countBy = (items, keysOf) => {
  const counts = new Map();
  for (const item of items) for (const key of keysOf(item)) counts.set(key, (counts.get(key) || 0) + 1);
  return [...counts.entries()];
};

/** GET /api/users/:userId/stats - counts, taste profile and recent activity */
router.get('/:userId/stats', wrap(async (req, res) => {
  const mine = { userId: req.user._id };
  const [watchlist, ratings, reviews, movieGenres, tvGenres] = await Promise.all([
    Watchlist.find(mine).lean(),
    Rating.find(mine).sort({ updatedAt: -1 }).lean(),
    Review.find(mine).sort({ createdAt: -1 }).lean(),
    tmdb.genres('movie').catch(() => []),
    tmdb.genres('tv').catch(() => [])
  ]);
  await backfill(Rating, ratings);

  const genreName = new Map([...tvGenres, ...movieGenres].map((g) => [g.id, g.name]));
  const liked = ratings.filter((r) => r.rating >= 3.5);
  const ratingOf = new Map(ratings.map((r) => [`${r.contentType}_${r.contentId}`, r]));

  const recentReviews = reviews.slice(0, 20);
  const missing = recentReviews.filter((r) => !ratingOf.get(`${r.contentType}_${r.contentId}`)?.title);
  const cards = await tmdb.cards(missing);
  const cardOf = new Map(missing.map((r, i) => [r, cards[i]]));

  res.json({
    success: true,
    stats: {
      watchlistCount: watchlist.length,
      watchedCount: watchlist.filter((w) => w.status === 'watched').length,
      ratingsCount: ratings.length,
      reviewsCount: reviews.length,
      averageRating: ratings.length ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length : null,
      verdicts: Object.fromEntries(countBy(ratings, (r) => [Rating.verdictOf(r.rating)])),
      topGenres: countBy(liked, (r) => r.genreIds || [])
        .filter(([id]) => genreName.has(id))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([id, count]) => ({ id, name: genreName.get(id), count })),
      decades: countBy(liked, (r) => (r.year ? [Math.floor(r.year / 10) * 10] : []))
        .sort((a, b) => a[0] - b[0])
        .map(([decade, count]) => ({ decade, count })),
      recentRatings: ratings.slice(0, 18).map((r) => ({
        id: r.contentId,
        contentType: r.contentType,
        title: r.title || 'Unknown title',
        posterPath: r.posterPath || null,
        year: r.year || null,
        rating: r.rating
      })),
      recentReviews: recentReviews.map((r) => {
        const rating = ratingOf.get(`${r.contentType}_${r.contentId}`);
        const info = rating?.title ? rating : cardOf.get(r);
        return {
          reviewId: r._id,
          contentId: r.contentId,
          contentType: r.contentType,
          title: info?.title || 'Unknown title',
          posterPath: info?.posterPath || null,
          reviewText: r.reviewText,
          rating: rating?.rating ?? null,
          isModerated: r.isModerated,
          createdAt: r.createdAt
        };
      })
    }
  });
}));

module.exports = router;
