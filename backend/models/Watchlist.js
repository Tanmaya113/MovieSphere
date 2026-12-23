const mongoose = require('mongoose');

const watchlistSchema = new mongoose.Schema({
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
  title: {
    type: String,
    required: [true, 'Title is required']
  },
  posterPath: {
    type: String,
    default: null
  },
  status: {
    type: String,
    enum: ['planned', 'watching', 'watched'],
    default: 'planned'
  },
  genreIds: { type: [Number], default: undefined },
  year: Number,
  voteAverage: Number,
  addedAt: {
    type: Date,
    default: Date.now
  }
});

// Compound unique index: One watchlist entry per user per content
watchlistSchema.index({ userId: 1, contentId: 1, contentType: 1 }, { unique: true });

const Watchlist = mongoose.model('Watchlist', watchlistSchema);

module.exports = Watchlist;
