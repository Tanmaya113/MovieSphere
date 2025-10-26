const express = require('express');
const User = require('../models/User');
const Watchlist = require('../models/Watchlist');
const Rating = require('../models/Rating');
const Review = require('../models/Review');
const auth = require('../middleware/auth');

const router = express.Router();

/**
 * @route   GET /api/users/:userId
 * @desc    Get user profile
 * @access  Private
 */
router.get('/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;

    // Users can only view their own profile (unless admin in future)
    if (userId !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const user = await User.findById(userId).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        createdAt: user.createdAt
      }
    });

  } catch (error) {
    console.error('Get user profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user profile'
    });
  }
});

/**
 * @route   PUT /api/users/:userId
 * @desc    Update user profile
 * @access  Private
 */
router.put('/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    const { email, avatar } = req.body;

    // Users can only update their own profile
    if (userId !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only update your own profile.'
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update email if provided
    if (email) {
      // Validate email format
      const emailRegex = /^\S+@\S+\.\S+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid email address'
        });
      }

      // Check if email is already taken by another user
      const existingEmail = await User.findOne({
        email: email.toLowerCase(),
        _id: { $ne: userId }
      });

      if (existingEmail) {
        return res.status(409).json({
          success: false,
          message: 'Email already in use'
        });
      }

      user.email = email.toLowerCase();
    }

    // Update avatar if provided
    if (avatar !== undefined) {
      user.avatar = avatar;
    }

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        avatar: user.avatar
      }
    });

  } catch (error) {
    console.error('Update user profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating profile'
    });
  }
});

/**
 * @route   PUT /api/users/:userId/password
 * @desc    Change user password
 * @access  Private
 */
router.put('/:userId/password', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    const { currentPassword, newPassword } = req.body;

    // Users can only change their own password
    if (userId !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Validation
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide current password and new password'
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters'
      });
    }

    // Get user with password field
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify current password
    const isPasswordValid = await user.comparePassword(currentPassword);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Update password (will be hashed by pre-save hook)
    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: 'Password changed successfully'
    });

  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      success: false,
      message: 'Error changing password'
    });
  }
});

/**
 * @route   GET /api/users/:userId/stats
 * @desc    Get user statistics
 * @access  Private
 */
router.get('/:userId/stats', auth, async (req, res) => {
  try {
    const { userId } = req.params;

    // Users can only view their own stats (unless admin)
    if (userId !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Get counts (exclude moderated reviews from count)
    const watchlistCount = await Watchlist.countDocuments({ userId });
    const ratingsCount = await Rating.countDocuments({ userId });
    const reviewsCount = await Review.countDocuments({ 
      userId,
      isModerated: { $ne: true }  // Only count non-flagged reviews
    });

    // Get recent activity
    const recentRatings = await Rating.find({ userId })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    // Only fetch non-moderated (non-flagged) reviews for the user's profile
    const recentReviews = await Review.find({ 
      userId,
      isModerated: { $ne: true }  // Exclude flagged/moderated reviews
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    res.json({
      success: true,
      stats: {
        watchlistCount,
        ratingsCount,
        reviewsCount,
        recentRatings,
        recentReviews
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
