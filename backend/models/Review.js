const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required']
  },
  contentId: {
    type: Number,
    required: [true, 'Content ID is required']
  },
  contentType: {
    type: String,
    enum: ['movie', 'tv'],
    required: [true, 'Content type is required']
  },
  reviewText: {
    type: String,
    required: [true, 'Review text is required'],
    minlength: [10, 'Review must be at least 10 characters'],
    maxlength: [2000, 'Review must not exceed 2000 characters'],
    trim: true
  },
  isModerated: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true // Adds createdAt and updatedAt
});

// Compound unique index: One review per user per content
reviewSchema.index({ userId: 1, contentId: 1, contentType: 1 }, { unique: true });

// Index for fetching all reviews for a content
reviewSchema.index({ contentId: 1, contentType: 1 });

// Index for admin moderation queries
reviewSchema.index({ isModerated: 1 });

const Review = mongoose.model('Review', reviewSchema);

module.exports = Review;
