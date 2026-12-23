const express = require('express');
const Review = require('../models/Review');
const Rating = require('../models/Rating');
const { auth, optionalAuth } = require('../middleware/auth');
const { choose, HttpError, wrap, mediaType, contentId, text, objectId, pageNumber } = require('../utils/http');

const router = express.Router();
const PAGE_SIZE = 10;
const REVIEW_TEXT = { min: 10, max: 2000 };

const SORTS = {
  recent: { createdAt: -1, _id: -1 },
  highest: { rating: -1, createdAt: -1 },
  lowest: { rating: 1, createdAt: -1 }
};

/** POST /api/reviews */
router.post('/', auth, wrap(async (req, res) => {
  const filter = {
    userId: req.user._id,
    contentId: contentId(req.body.contentId),
    contentType: mediaType(req.body.contentType)
  };
  const reviewText = text(req.body.reviewText, 'Review', REVIEW_TEXT);
  if (await Review.exists(filter)) {
    throw new HttpError(409, 'You already reviewed this title. Edit your review instead.');
  }
  const review = await Review.create({ ...filter, reviewText });
  res.status(201).json({ success: true, review: { reviewId: review._id, reviewText, createdAt: review.createdAt } });
}));

/** GET /api/reviews/:contentType/:contentId?sort=recent|highest|lowest&page=1 */
router.get('/:contentType/:contentId', optionalAuth, wrap(async (req, res) => {
  const match = { contentId: contentId(req.params.contentId), contentType: mediaType(req.params.contentType) };
  const isAdmin = req.user?.role === 'admin';
  // Hidden reviews stay visible to their author and to admins.
  if (!isAdmin) match.$or = [{ isModerated: { $ne: true } }, ...(req.user ? [{ userId: req.user._id }] : [])];

  const page = pageNumber(req.query.page);
  const sort = choose(SORTS, req.query.sort) || SORTS.recent;

  const [{ reviews, total }] = await Review.aggregate([
    { $match: match },
    {
      $lookup: {
        from: 'ratings',
        let: { user: '$userId' },
        pipeline: [
          { $match: { contentId: match.contentId, contentType: match.contentType, $expr: { $eq: ['$userId', '$$user'] } } },
          { $project: { rating: 1 } }
        ],
        as: 'ratingDoc'
      }
    },
    { $set: { rating: { $first: '$ratingDoc.rating' } } },
    {
      $facet: {
        reviews: [
          { $sort: sort },
          { $skip: (page - 1) * PAGE_SIZE },
          { $limit: PAGE_SIZE },
          { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' } },
          { $set: { user: { $first: '$user' } } }
        ],
        total: [{ $count: 'count' }]
      }
    }
  ]);

  const present = (r) => {
    const isAuthor = Boolean(req.user) && String(r.userId) === req.user.id;
    return {
      reviewId: r._id,
      username: r.user?.username || 'Deleted user',
      avatar: r.user?.avatar || null,
      reviewText: r.reviewText,
      rating: r.rating ?? null,
      createdAt: r.createdAt,
      edited: r.updatedAt - r.createdAt > 60000,
      isModerated: r.isModerated,
      canEdit: isAuthor,
      canDelete: isAdmin || (isAuthor && !r.isModerated)
    };
  };

  // Sent separately so people always find their own review, whatever page it is on.
  let myReview = null;
  if (req.user) {
    const own = { userId: req.user._id, contentId: match.contentId, contentType: match.contentType };
    const [review, rating] = await Promise.all([Review.findOne(own).lean(), Rating.findOne(own).lean()]);
    if (review) myReview = present({ ...review, user: req.user, rating: rating?.rating });
  }
  const totalCount = total[0]?.count || 0;

  res.json({
    success: true,
    reviews: reviews.map(present),
    myReview,
    totalCount,
    page,
    totalPages: Math.ceil(totalCount / PAGE_SIZE)
  });
}));

async function findReview(req) {
  const review = await Review.findById(objectId(req.params.reviewId, 'review id'));
  if (!review) throw new HttpError(404, 'Review not found');
  return review;
}

/** PUT /api/reviews/:reviewId - author only */
router.put('/:reviewId', auth, wrap(async (req, res) => {
  const review = await findReview(req);
  if (!review.userId.equals(req.user._id)) throw new HttpError(403, 'You can only edit your own review');
  review.reviewText = text(req.body.reviewText, 'Review', REVIEW_TEXT);
  await review.save();
  res.json({ success: true, review: { reviewId: review._id, reviewText: review.reviewText } });
}));

/** DELETE /api/reviews/:reviewId - author or admin */
router.delete('/:reviewId', auth, wrap(async (req, res) => {
  const review = await findReview(req);
  if (!review.userId.equals(req.user._id) && req.user.role !== 'admin') {
    throw new HttpError(403, 'You can only delete your own review');
  }
  // Otherwise the author could post the same text again and undo the moderation.
  if (review.isModerated && req.user.role !== 'admin') {
    throw new HttpError(403, 'A moderator hid this review, so it can’t be deleted or replaced');
  }
  await review.deleteOne();
  res.json({ success: true });
}));

module.exports = router;
