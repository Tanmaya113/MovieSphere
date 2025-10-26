const express = require('express');
const User = require('../models/User');
const Review = require('../models/Review');
const Watchlist = require('../models/Watchlist');
const Rating = require('../models/Rating');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/admin');

const router = express.Router();

// All routes require authentication AND admin role
router.use(auth);
router.use(adminCheck);

/**
 * @route   GET /api/admin/stats
 * @desc    Get dashboard statistics
 * @access  Admin
 */
router.get('/stats', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalReviews = await Review.countDocuments();
    const flaggedReviews = await Review.countDocuments({ isModerated: true });
    const activeAdmins = await User.countDocuments({ role: 'admin' });

    res.json({
      success: true,
      stats: {
        totalUsers,
        totalReviews,
        flaggedReviews,
        activeAdmins
      }
    });

  } catch (error) {
    console.error('Get admin stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching statistics'
    });
  }
});

/**
 * @route   GET /api/admin/users
 * @desc    Get all users with pagination and filtering
 * @access  Admin
 */
router.get('/users', async (req, res) => {
  try {
    const { search, filter = 'all', sort = 'newest', page = 1 } = req.query;

    const limit = 20;
    const skip = (parseInt(page) - 1) * limit;

    // Build query
    let query = {};

    // Search filter
    if (search) {
      query.$or = [
        { username: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    // Role filter
    if (filter === 'admins') {
      query.role = 'admin';
    } else if (filter === 'users') {
      query.role = 'user';
    }

    // Sort options
    let sortOption = { createdAt: -1 }; // Default: newest first
    if (sort === 'oldest') {
      sortOption = { createdAt: 1 };
    } else if (sort === 'username') {
      sortOption = { username: 1 };
    }

    // Get total count
    const totalCount = await User.countDocuments(query);

    // Fetch users
    const users = await User.find(query)
      .select('-password')
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .lean();

    // Get stats for each user
    const usersWithStats = await Promise.all(
      users.map(async (user) => {
        const watchlistCount = await Watchlist.countDocuments({ userId: user._id });
        const ratingsCount = await Rating.countDocuments({ userId: user._id });
        const reviewsCount = await Review.countDocuments({ userId: user._id });

        return {
          id: user._id,
          username: user.username,
          email: user.email,
          role: user.role,
          avatar: user.avatar,
          createdAt: user.createdAt,
          watchlistCount,
          ratingsCount,
          reviewsCount
        };
      })
    );

    res.json({
      success: true,
      users: usersWithStats,
      totalCount,
      page: parseInt(page),
      totalPages: Math.ceil(totalCount / limit)
    });

  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users'
    });
  }
});

/**
 * @route   PUT /api/admin/users/:userId/role
 * @desc    Change user role (make admin or revoke admin)
 * @access  Admin
 */
router.put('/users/:userId/role', async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    // Validation
    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Role must be "user" or "admin"'
      });
    }

    // Prevent admins from demoting themselves
    if (userId === req.user._id.toString() && role === 'user') {
      return res.status(400).json({
        success: false,
        message: 'You cannot revoke your own admin privileges'
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    user.role = role;
    await user.save();

    res.json({
      success: true,
      message: role === 'admin' ? 'User promoted to admin' : 'Admin privileges revoked',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    console.error('Change user role error:', error);
    res.status(500).json({
      success: false,
      message: 'Error changing user role'
    });
  }
});

/**
 * @route   DELETE /api/admin/users/:userId
 * @desc    Delete user and all their data
 * @access  Admin
 */
router.delete('/users/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    // Prevent admins from deleting themselves
    if (userId === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own account'
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Delete all user data
    await Promise.all([
      User.findByIdAndDelete(userId),
      Watchlist.deleteMany({ userId }),
      Rating.deleteMany({ userId }),
      Review.deleteMany({ userId })
    ]);

    res.json({
      success: true,
      message: 'User and all associated data deleted successfully'
    });

  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting user'
    });
  }
});

/**
 * @route   GET /api/admin/reviews
 * @desc    Get all reviews with filtering
 * @access  Admin
 */
router.get('/reviews', async (req, res) => {
  try {
    const { search, filter = 'all', sort = 'newest', page = 1 } = req.query;

    const limit = 20;
    const skip = (parseInt(page) - 1) * limit;

    // Build query
    let query = {};

    // Status filter
    if (filter === 'active') {
      query.isModerated = false;
    } else if (filter === 'flagged') {
      query.isModerated = true;
    }

    // Sort options
    let sortOption = { createdAt: -1 }; // Default: newest first
    if (sort === 'oldest') {
      sortOption = { createdAt: 1 };
    }

    // Get total count
    const totalCount = await Review.countDocuments(query);

    // Fetch reviews with user data
    let reviews = await Review.find(query)
      .populate('userId', 'username avatar')
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .lean();

    // If searching, filter by username or content
    if (search) {
      reviews = reviews.filter(review => {
        const username = review.userId?.username || '';
        const reviewText = review.reviewText || '';
        const searchLower = search.toLowerCase();
        return (
          username.toLowerCase().includes(searchLower) ||
          reviewText.toLowerCase().includes(searchLower)
        );
      });
    }

    // Get ratings for sorting if needed
    if (sort === 'highest' || sort === 'lowest') {
      const userIds = reviews.map(r => r.userId._id);
      const contentMap = {};

      reviews.forEach(r => {
        contentMap[`${r.userId._id}_${r.contentId}_${r.contentType}`] = true;
      });

      const ratings = await Rating.find({
        userId: { $in: userIds }
      }).lean();

      const ratingMap = {};
      ratings.forEach(r => {
        const key = `${r.userId}_${r.contentId}_${r.contentType}`;
        ratingMap[key] = r.rating;
      });

      reviews = reviews.map(review => ({
        ...review,
        rating: ratingMap[`${review.userId._id}_${review.contentId}_${review.contentType}`] || null
      }));

      if (sort === 'highest') {
        reviews.sort((a, b) => (b.rating || 0) - (a.rating || 0));
      } else if (sort === 'lowest') {
        reviews.sort((a, b) => (a.rating || 0) - (b.rating || 0));
      }
    }

    // Format reviews for response
    const formattedReviews = reviews.map(review => ({
      reviewId: review._id,
      username: review.userId?.username || 'Unknown',
      avatar: review.userId?.avatar,
      contentId: review.contentId,
      contentType: review.contentType,
      reviewText: review.reviewText,
      reviewExcerpt: review.reviewText.substring(0, 100) + (review.reviewText.length > 100 ? '...' : ''),
      rating: review.rating || null,
      createdAt: review.createdAt,
      isModerated: review.isModerated
    }));

    res.json({
      success: true,
      reviews: formattedReviews,
      totalCount,
      page: parseInt(page),
      totalPages: Math.ceil(totalCount / limit)
    });

  } catch (error) {
    console.error('Get all reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching reviews'
    });
  }
});

/**
 * @route   PUT /api/admin/reviews/:reviewId/moderate
 * @desc    Flag or unflag review
 * @access  Admin
 */
router.put('/reviews/:reviewId/moderate', async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { isModerated } = req.body;

    if (typeof isModerated !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'Please provide isModerated as boolean'
      });
    }

    const review = await Review.findById(reviewId);

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    review.isModerated = isModerated;
    await review.save();

    res.json({
      success: true,
      message: isModerated ? 'Review flagged' : 'Review unflagged',
      review: {
        reviewId: review._id,
        isModerated: review.isModerated
      }
    });

  } catch (error) {
    console.error('Moderate review error:', error);
    res.status(500).json({
      success: false,
      message: 'Error moderating review'
    });
  }
});

/**
 * @route   GET /api/admin/analytics/user-growth
 * @desc    Get user growth data
 * @access  Admin
 */
router.get('/analytics/user-growth', async (req, res) => {
  try {
    const { range = '30' } = req.query; // 7, 30, 90, or 'all'

    let startDate;
    if (range === 'all') {
      startDate = new Date(0); // Beginning of time
    } else {
      const days = parseInt(range);
      startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
    }

    const users = await User.find({
      createdAt: { $gte: startDate }
    }).select('createdAt').lean();

    // Group by date
    const growthData = {};
    users.forEach(user => {
      const date = user.createdAt.toISOString().split('T')[0];
      growthData[date] = (growthData[date] || 0) + 1;
    });

    // Convert to array and sort
    const growthArray = Object.entries(growthData)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    res.json({
      success: true,
      data: growthArray
    });

  } catch (error) {
    console.error('Get user growth error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user growth data'
    });
  }
});

/**
 * @route   GET /api/admin/analytics/top-content
 * @desc    Get top content by metric
 * @access  Admin
 */
router.get('/analytics/top-content', async (req, res) => {
  try {
    const { metric = 'watchlist' } = req.query; // watchlist, ratings, reviews

    let aggregation;

    if (metric === 'watchlist') {
      aggregation = await Watchlist.aggregate([
        {
          $group: {
            _id: { contentId: '$contentId', contentType: '$contentType', title: '$title' },
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } },
        { $limit: 20 }
      ]);
    } else if (metric === 'ratings') {
      aggregation = await Rating.aggregate([
        {
          $group: {
            _id: { contentId: '$contentId', contentType: '$contentType' },
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } },
        { $limit: 20 }
      ]);
    } else if (metric === 'reviews') {
      aggregation = await Review.aggregate([
        {
          $group: {
            _id: { contentId: '$contentId', contentType: '$contentType' },
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } },
        { $limit: 20 }
      ]);
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid metric. Use: watchlist, ratings, or reviews'
      });
    }

    const topContent = aggregation.map(item => ({
      contentId: item._id.contentId,
      contentType: item._id.contentType,
      title: item._id.title || 'Unknown',
      count: item.count
    }));

    res.json({
      success: true,
      topContent
    });

  } catch (error) {
    console.error('Get top content error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching top content'
    });
  }
});

/**
 * @route   GET /api/admin/ratings
 * @desc    Get all ratings with filtering
 * @access  Admin
 */
router.get('/ratings', async (req, res) => {
  try {
    const { search, filter = 'all', sort = 'newest', page = 1 } = req.query;

    const limit = 20;
    const skip = (parseInt(page) - 1) * limit;

    // Build query
    let query = {};

    // Filter by content type
    if (filter === 'movie') {
      query.contentType = 'movie';
    } else if (filter === 'tv') {
      query.contentType = 'tv';
    }

    // Sort options
    let sortOption = { createdAt: -1 }; // Default: newest first
    if (sort === 'oldest') {
      sortOption = { createdAt: 1 };
    } else if (sort === 'highest') {
      sortOption = { rating: -1 };
    } else if (sort === 'lowest') {
      sortOption = { rating: 1 };
    }

    // Get total count
    const totalCount = await Rating.countDocuments(query);

    // Fetch ratings with user data
    let ratings = await Rating.find(query)
      .populate('userId', 'username avatar')
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .lean();

    // If searching, filter by username
    if (search) {
      ratings = ratings.filter(rating => {
        const username = rating.userId?.username || '';
        return username.toLowerCase().includes(search.toLowerCase());
      });
    }

    // Format ratings for response
    const formattedRatings = ratings.map(rating => ({
      ratingId: rating._id,
      username: rating.userId?.username || 'Unknown',
      userId: rating.userId?._id,
      contentId: rating.contentId,
      contentType: rating.contentType,
      rating: rating.rating,
      createdAt: rating.createdAt
    }));

    res.json({
      success: true,
      ratings: formattedRatings,
      totalCount,
      page: parseInt(page),
      totalPages: Math.ceil(totalCount / limit)
    });

  } catch (error) {
    console.error('Get all ratings error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching ratings'
    });
  }
});

/**
 * @route   DELETE /api/admin/ratings/:ratingId
 * @desc    Delete a rating
 * @access  Admin
 */
router.delete('/ratings/:ratingId', async (req, res) => {
  try {
    const { ratingId } = req.params;

    const rating = await Rating.findById(ratingId);

    if (!rating) {
      return res.status(404).json({
        success: false,
        message: 'Rating not found'
      });
    }

    await rating.deleteOne();

    res.json({
      success: true,
      message: 'Rating deleted successfully'
    });

  } catch (error) {
    console.error('Delete rating error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting rating'
    });
  }
});

/**
 * @route   DELETE /api/admin/ratings/content/:contentType/:contentId
 * @desc    Delete all ratings for specific content
 * @access  Admin
 */
router.delete('/ratings/content/:contentType/:contentId', async (req, res) => {
  try {
    const { contentType, contentId } = req.params;

    if (!['movie', 'tv'].includes(contentType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid content type'
      });
    }

    const result = await Rating.deleteMany({
      contentId: parseInt(contentId),
      contentType
    });

    res.json({
      success: true,
      message: `${result.deletedCount} rating(s) deleted successfully`,
      deletedCount: result.deletedCount
    });

  } catch (error) {
    console.error('Delete content ratings error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting ratings'
    });
  }
});

/**
 * @route   GET /api/admin/analytics/user-stats
 * @desc    Get user activity statistics
 * @access  Admin
 */
router.get('/analytics/user-stats', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalWatchlistItems = await Watchlist.countDocuments();
    const totalRatings = await Rating.countDocuments();
    const totalReviews = await Review.countDocuments();

    const avgWatchlistPerUser = totalUsers > 0 ? (totalWatchlistItems / totalUsers).toFixed(2) : 0;
    const avgRatingsPerUser = totalUsers > 0 ? (totalRatings / totalUsers).toFixed(2) : 0;
    const avgReviewsPerUser = totalUsers > 0 ? (totalReviews / totalUsers).toFixed(2) : 0;

    // Get most active users
    const activeUsers = await Promise.all([
      Watchlist.aggregate([
        { $group: { _id: '$userId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]),
      Rating.aggregate([
        { $group: { _id: '$userId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]),
      Review.aggregate([
        { $group: { _id: '$userId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ])
    ]);

    res.json({
      success: true,
      stats: {
        totalUsers,
        avgWatchlistPerUser: parseFloat(avgWatchlistPerUser),
        avgRatingsPerUser: parseFloat(avgRatingsPerUser),
        avgReviewsPerUser: parseFloat(avgReviewsPerUser),
        totalWatchlistItems,
        totalRatings,
        totalReviews
      }
    });

  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user statistics'
    });
  }
});

module.exports = router;
