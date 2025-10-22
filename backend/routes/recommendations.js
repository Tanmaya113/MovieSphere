const express = require('express');
const auth = require('../middleware/auth');
const { generateUserRecommendations } = require('../utils/recommendations');

const router = express.Router();

// Simple in-memory cache for recommendations
const recommendationCache = new Map();
const CACHE_DURATION = 60 * 60 * 1000; // 1 hour in milliseconds

/**
 * @route   GET /api/recommendations
 * @desc    Get personalized recommendations for authenticated user
 * @access  Private
 */
router.get('/', auth, async (req, res) => {
  try {
    const { limit = 12 } = req.query;
    const userId = req.user._id.toString();
    const cacheKey = `${userId}_${limit}`;

    // Check cache
    const cached = recommendationCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return res.json({
        success: true,
        recommendations: cached.data,
        cached: true
      });
    }

    // Generate fresh recommendations
    const recommendations = await generateUserRecommendations(userId, parseInt(limit));

    // Cache the results
    recommendationCache.set(cacheKey, {
      data: recommendations,
      timestamp: Date.now()
    });

    res.json({
      success: true,
      recommendations,
      cached: false
    });

  } catch (error) {
    console.error('Get recommendations error:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating recommendations'
    });
  }
});

/**
 * @route   DELETE /api/recommendations/cache
 * @desc    Clear recommendation cache for current user (useful after watchlist/rating changes)
 * @access  Private
 */
router.delete('/cache', auth, (req, res) => {
  try {
    const userId = req.user._id.toString();

    // Clear all cache entries for this user
    for (const key of recommendationCache.keys()) {
      if (key.startsWith(userId)) {
        recommendationCache.delete(key);
      }
    }

    res.json({
      success: true,
      message: 'Recommendation cache cleared'
    });

  } catch (error) {
    console.error('Clear cache error:', error);
    res.status(500).json({
      success: false,
      message: 'Error clearing cache'
    });
  }
});

module.exports = router;
