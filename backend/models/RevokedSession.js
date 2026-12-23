const mongoose = require('mongoose');

/** Sessions ended by logging out. MongoDB removes each one once it would have expired anyway. */
const revokedSessionSchema = new mongoose.Schema({
  _id: String, // the session's id (jti)
  expiresAt: { type: Date, required: true, expires: 0 }
});

module.exports = mongoose.model('RevokedSession', revokedSessionSchema);
