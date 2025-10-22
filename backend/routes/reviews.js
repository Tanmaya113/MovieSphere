const express = require('express');
const Review = require('../models/Review');
const Rating = require('../models/Rating');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

/**
 * @route   POST /api/reviews
 * @desc    Create review
 * @access  Private
 */
router.post('/', auth, async (req, res) => {
  try {
    const { contentId, contentType, reviewText } = req.body;

    // Validation
    if (!contentId || !contentType || !reviewText) {
      return res.status(400).json({
        success: false,
        message: 'Please provide contentId, contentType, and reviewText'
      });
    }

    if (!['movie', 'tv'].includes(contentType)) {
      return res.status(400).json({
        success: false,
        message: 'Content type must be "movie" or "tv"'
      });
    }

    const trimmedReview = reviewText.trim();

    if (trimmedReview.length < 10 || trimmedReview.length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'Review must be between 10 and 2000 characters'
      });
    }

    // Check if user already reviewed this content
    const existing = await Review.findOne({
      userId: req.user._id,
      contentId,
      contentType
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: "You've already reviewed this content. Use PUT to update your review."
      });
    }

    // Create review
    const review = await Review.create({
      userId: req.user._id,
      contentId,
      contentType,
      reviewText: trimmedReview
    });

    res.status(201).json({
      success: true,
      message: 'Review submitted successfully',
      review: {
        id: review._id,
        contentId: review.contentId,
        contentType: review.contentType,
        reviewText: review.reviewText,
        createdAt: review.createdAt,
        username: req.user.username,
        avatar: req.user.avatar
      }
    });

  } catch (error) {
    console.error('Create review error:', error);
    res.status(500).json({
      success: false,
      message: 'Error submitting review'
    });
  }
});

/**
 * @route   GET /api/reviews/:contentType/:contentId
 * @desc    Get reviews for content (with pagination and sorting)
 * @access  Public
 */
router.get('/:contentType/:contentId', async (req, res) => {
  try {
    const { contentType, contentId } = req.params;
    const { sort = 'recent', page = 1 } = req.query;

    if (!['movie', 'tv'].includes(contentType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid content type'
      });
    }

    const parsedContentId = parseInt(contentId);
    const parsedPage = parseInt(page);
    const limit = 10;
    const skip = (parsedPage - 1) * limit;

    // Determine sort order
    let sortOption = { createdAt: -1 }; // Default: most recent

    // Build query
    const query = {
      contentId: parsedContentId,
      contentType
    };

    // Get total count
    const totalCount = await Review.countDocuments(query);

    // Fetch reviews with user data
    let reviews = await Review.find(query)
      .populate('userId', 'username avatar')
      .skip(skip)
      .limit(limit)
      .lean();

    // Get ratings for these reviews
    const userIds = reviews.map(r => r.userId._id);
    const ratings = await Rating.find({
      userId: { $in: userIds },
      contentId: parsedContentId,
      contentType
    }).lean();

    // Create rating map
    const ratingMap = {};
    ratings.forEach(r => {
      ratingMap[r.userId.toString()] = r.rating;
    });

    // Enhance reviews with rating data and permissions
    reviews = reviews.map(review => ({
      reviewId: review._id,
      username: review.userId.username,
      avatar: review.userId.avatar,
      userId: review.userId._id,
      reviewText: review.reviewText,
      rating: ratingMap[review.userId._id.toString()] || null,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
      isModerated: review.isModerated,
      canEdit: req.user ? review.userId._id.toString() === req.user._id.toString() : false,
      canDelete: req.user ? (
        review.userId._id.toString() === req.user._id.toString() ||
        req.user.role === 'admin'
      ) : false
    }));

    // Apply sorting
    if (sort === 'highest') {
      reviews.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (sort === 'lowest') {
      reviews.sort((a, b) => (a.rating || 0) - (b.rating || 0));
    }
    // 'recent' is already sorted by createdAt desc

    res.json({
      success: true,
      reviews,
      totalCount,
      page: parsedPage,
      totalPages: Math.ceil(totalCount / limit)
    });

  } catch (error) {
    console.error('Get reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching reviews'
    });
  }
});

/**
 * @route   PUT /api/reviews/:reviewId
 * @desc    Update review
 * @access  Private (author only)
 */
router.put('/:reviewId', auth, async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { reviewText } = req.body;

    if (!reviewText) {
      return res.status(400).json({
        success: false,
        message: 'Please provide reviewText'
      });
    }

    const trimmedReview = reviewText.trim();

    if (trimmedReview.length < 10 || trimmedReview.length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'Review must be between 10 and 2000 characters'
      });
    }

    // Find review
    const review = await Review.findById(reviewId);

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    // Check if user is the author
    if (review.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to edit this review'
      });
    }

    // Update review
    review.reviewText = trimmedReview;
    await review.save();

    res.json({
      success: true,
      message: 'Review updated successfully',
      review: {
        reviewId: review._id,
        reviewText: review.reviewText,
        updatedAt: review.updatedAt
      }
    });

  } catch (error) {
    console.error('Update review error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating review'
    });
  }
});

/**
 * @route   DELETE /api/reviews/:reviewId
 * @desc    Delete review
 * @access  Private (author or admin)
 */
router.delete('/:reviewId', auth, async (req, res) => {
  try {
    const { reviewId } = req.params;

    // Find review
    const review = await Review.findById(reviewId);

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    // Check if user is the author or admin
    const isAuthor = review.userId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isAuthor && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this review'
      });
    }

    // Delete review
    await review.deleteOne();

    res.json({
      success: true,
      message: 'Review deleted successfully'
    });

  } catch (error) {
    console.error('Delete review error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting review'
    });
  }
});

module.exports = router;
