const express = require('express');
const { auth } = require('../middleware/auth');
const { getRecommendations } = require('../utils/recommendations');
const { wrap } = require('../utils/http');

const router = express.Router();

/** GET /api/recommendations?limit=18 */
router.get('/', auth, wrap(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 18, 1), 30);
  res.json({ success: true, ...(await getRecommendations(req.user._id, limit)) });
}));

module.exports = router;
