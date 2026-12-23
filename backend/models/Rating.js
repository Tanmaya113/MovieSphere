const mongoose = require('mongoose');

const ratingSchema = new mongoose.Schema({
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
  rating: {
    type: Number,
    required: [true, 'Rating is required'],
    min: [0.5, 'Rating must be at least 0.5'],
    max: [5, 'Rating must not exceed 5']
  },
  // Copied from TMDb so lists and taste stats need no lookups
  title: String,
  posterPath: String,
  genreIds: { type: [Number], default: undefined },
  year: Number
}, {
  timestamps: true // Adds createdAt and updatedAt
});

// Compound unique index: One rating per user per content
ratingSchema.index({ userId: 1, contentId: 1, contentType: 1 }, { unique: true });

// Index for aggregating ratings by content
ratingSchema.index({ contentId: 1, contentType: 1 });

/** The four verdicts people pick from; other values map to the nearest one. */
ratingSchema.statics.verdictOf = (rating) => {
  if (rating < 1.75) return 'trash';
  if (rating < 3.25) return 'mehhh';
  if (rating < 4.5) return 'viewable';
  return 'masterpiece';
};

const Rating = mongoose.model('Rating', ratingSchema);

module.exports = Rating;
