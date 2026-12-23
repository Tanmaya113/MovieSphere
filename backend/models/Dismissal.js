const mongoose = require('mongoose');

/** A recommendation someone marked "not interested". */
const dismissalSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  contentId: { type: Number, required: true },
  contentType: { type: String, enum: ['movie', 'tv'], required: true }
}, { timestamps: { createdAt: true, updatedAt: false } });

dismissalSchema.index({ userId: 1, contentId: 1, contentType: 1 }, { unique: true });

module.exports = mongoose.model('Dismissal', dismissalSchema);
