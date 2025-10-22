const express = require('express');
const Watchlist = require('../models/Watchlist');
const Rating = require('../models/Rating');
const auth = require('../middleware/auth');

const router = express.Router();

/**
 * @route   POST /api/watchlist
 * @desc    Add item to watchlist
 * @access  Private
 */
router.post('/', auth, async (req, res) => {
  try {
    const { contentId, contentType, title, posterPath } = req.body;

    // Validation
    if (!contentId || !contentType || !title) {
      return res.status(400).json({
        success: false,
        message: 'Please provide contentId, contentType, and title'
      });
    }

    if (!['movie', 'tv'].includes(contentType)) {
      return res.status(400).json({
        success: false,
        message: 'Content type must be "movie" or "tv"'
      });
    }

    // Check if already in watchlist
    const existing = await Watchlist.findOne({
      userId: req.user._id,
      contentId,
      contentType
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Already in watchlist'
      });
    }

    // Create watchlist entry
    const watchlistItem = await Watchlist.create({
      userId: req.user._id,
      contentId,
      contentType,
      title,
      posterPath: posterPath || null
    });

    res.status(201).json({
      success: true,
      message: 'Added to watchlist',
      watchlistItem: {
        id: watchlistItem._id,
        contentId: watchlistItem.contentId,
        contentType: watchlistItem.contentType,
        title: watchlistItem.title,
        posterPath: watchlistItem.posterPath,
        addedAt: watchlistItem.addedAt
      }
    });

  } catch (error) {
    console.error('Add to watchlist error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding to watchlist'
    });
  }
});

/**
 * @route   GET /api/watchlist
 * @desc    Get user's watchlist
 * @access  Private
 */
router.get('/', auth, async (req, res) => {
  try {
    const { type, sort } = req.query;

    // Build query
    const query = { userId: req.user._id };

    // Filter by content type if specified
    if (type && type !== 'all') {
      if (!['movie', 'tv'].includes(type)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid content type filter'
        });
      }
      query.contentType = type;
    }

    // Determine sort order
    let sortOption = { addedAt: -1 }; // Default: most recent first

    switch (sort) {
      case 'title':
        sortOption = { title: 1 };
        break;
      case 'release_date':
        // This would require storing release date, for now sort by addedAt
        sortOption = { addedAt: -1 };
        break;
      case 'rating':
        // We'll handle this separately with aggregation
        break;
      default:
        sortOption = { addedAt: -1 };
    }

    // Fetch watchlist items
    const watchlistItems = await Watchlist.find(query)
      .sort(sortOption)
      .lean();

    // If sorting by rating, fetch user ratings and sort in memory
    if (sort === 'rating') {
      const contentIds = watchlistItems.map(item => item.contentId);
      const ratings = await Rating.find({
        userId: req.user._id,
        contentId: { $in: contentIds }
      }).lean();

      // Create rating map
      const ratingMap = {};
      ratings.forEach(r => {
        const key = `${r.contentId}_${r.contentType}`;
        ratingMap[key] = r.rating;
      });

      // Add ratings to items and sort
      watchlistItems.forEach(item => {
        const key = `${item.contentId}_${item.contentType}`;
        item.userRating = ratingMap[key] || null;
      });

      watchlistItems.sort((a, b) => {
        return (b.userRating || 0) - (a.userRating || 0);
      });
    }

    res.json({
      success: true,
      watchlist: watchlistItems,
      totalCount: watchlistItems.length
    });

  } catch (error) {
    console.error('Get watchlist error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching watchlist'
    });
  }
});

/**
 * @route   GET /api/watchlist/check/:contentType/:contentId
 * @desc    Check if content is in watchlist
 * @access  Private
 */
router.get('/check/:contentType/:contentId', auth, async (req, res) => {
  try {
    const { contentType, contentId } = req.params;

    if (!['movie', 'tv'].includes(contentType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid content type'
      });
    }

    const exists = await Watchlist.findOne({
      userId: req.user._id,
      contentId: parseInt(contentId),
      contentType
    });

    res.json({
      success: true,
      inWatchlist: !!exists
    });

  } catch (error) {
    console.error('Check watchlist error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking watchlist'
    });
  }
});

/**
 * @route   DELETE /api/watchlist/:contentType/:contentId
 * @desc    Remove from watchlist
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

    const result = await Watchlist.findOneAndDelete({
      userId: req.user._id,
      contentId: parseInt(contentId),
      contentType
    });

    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Not in watchlist'
      });
    }

    res.json({
      success: true,
      message: 'Removed from watchlist'
    });

  } catch (error) {
    console.error('Remove from watchlist error:', error);
    res.status(500).json({
      success: false,
      message: 'Error removing from watchlist'
    });
  }
});

module.exports = router;
