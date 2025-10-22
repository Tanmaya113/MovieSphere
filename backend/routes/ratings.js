const express = require('express');
const Rating = require('../models/Rating');
const auth = require('../middleware/auth');

const router = express.Router();

/**
 * @route   POST /api/ratings
 * @desc    Create or update rating
 * @access  Private
 */
router.post('/', auth, async (req, res) => {
  try {
    const { contentId, contentType, rating } = req.body;

    // Validation
    if (!contentId || !contentType || rating === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Please provide contentId, contentType, and rating'
      });
    }

    if (!['movie', 'tv'].includes(contentType)) {
      return res.status(400).json({
        success: false,
        message: 'Content type must be "movie" or "tv"'
      });
    }

    // Validate rating value (0.5 to 5 in 0.5 increments)
    if (rating < 0.5 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be between 0.5 and 5'
      });
    }

    // Check if rating is in 0.5 increments
    if (rating % 0.5 !== 0) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be in 0.5 increments'
      });
    }

    // Upsert: Update if exists, create if not
    const userRating = await Rating.findOneAndUpdate(
      {
        userId: req.user._id,
        contentId,
        contentType
      },
      {
        userId: req.user._id,
        contentId,
        contentType,
        rating
      },
      {
        new: true,
        upsert: true,
        runValidators: true
      }
    );

    // Calculate average rating and count for this content
    const ratingStats = await Rating.aggregate([
      {
        $match: { contentId, contentType }
      },
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$rating' },
          ratingCount: { $sum: 1 }
        }
      }
    ]);

    const stats = ratingStats[0] || { avgRating: rating, ratingCount: 1 };

    res.json({
      success: true,
      message: 'Rating saved',
      userRating: rating,
      avgRating: Math.round(stats.avgRating * 10) / 10, // Round to 1 decimal
      ratingCount: stats.ratingCount
    });

  } catch (error) {
    console.error('Create/update rating error:', error);
    res.status(500).json({
      success: false,
      message: 'Error saving rating'
    });
  }
});

/**
 * @route   GET /api/ratings/:contentType/:contentId
 * @desc    Get ratings for content
 * @access  Public (but returns userRating only if authenticated)
 */
router.get('/:contentType/:contentId', async (req, res) => {
  try {
    const { contentType, contentId } = req.params;

    if (!['movie', 'tv'].includes(contentType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid content type'
      });
    }

    const parsedContentId = parseInt(contentId);

    // Calculate average rating and count
    const ratingStats = await Rating.aggregate([
      {
        $match: {
          contentId: parsedContentId,
          contentType
        }
      },
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$rating' },
          ratingCount: { $sum: 1 }
        }
      }
    ]);

    const stats = ratingStats[0] || { avgRating: null, ratingCount: 0 };

    // Get user's rating if authenticated
    let userRating = null;
    if (req.user) {
      const userRatingDoc = await Rating.findOne({
        userId: req.user._id,
        contentId: parsedContentId,
        contentType
      });
      userRating = userRatingDoc ? userRatingDoc.rating : null;
    }

    res.json({
      success: true,
      avgRating: stats.avgRating ? Math.round(stats.avgRating * 10) / 10 : null,
      ratingCount: stats.ratingCount,
      userRating
    });

  } catch (error) {
    console.error('Get ratings error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching ratings'
    });
  }
});

/**
 * @route   DELETE /api/ratings/:contentType/:contentId
 * @desc    Delete user's rating
 * @access  Private
 */
router.delete('/:contentType/:contentId', auth, async (req, res) => {
  try {
    const { contentType, contentId } = req.params;

    if (!['movie', 'tv'].includes(contentType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid content type'
      });
    }

    const result = await Rating.findOneAndDelete({
      userId: req.user._id,
      contentId: parseInt(contentId),
      contentType
    });

    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Rating not found'
      });
    }

    res.json({
      success: true,
      message: 'Rating deleted'
    });

  } catch (error) {
    console.error('Delete rating error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting rating'
    });
  }
});

module.exports = router;
