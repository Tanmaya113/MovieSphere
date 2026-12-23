const express = require('express');
const Dismissal = require('../models/Dismissal');
const { auth } = require('../middleware/auth');
const { getRecommendations, invalidate } = require('../utils/recommendations');
const { wrap, mediaType, contentId } = require('../utils/http');

const router = express.Router();
router.use(auth);

const entryFor = (req) => ({
  userId: req.user._id,
  contentType: mediaType(req.params.contentType),
  contentId: contentId(req.params.contentId)
});

/** GET /api/recommendations?limit=18 */
router.get('/', wrap(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 18, 1), 30);
  res.json({ success: true, ...(await getRecommendations(req.user._id, limit)) });
}));

/** PUT /api/recommendations/dismissed/:contentType/:contentId - "not interested" */
router.put('/dismissed/:contentType/:contentId', wrap(async (req, res) => {
  const entry = entryFor(req);
  await Dismissal.updateOne(entry, { $setOnInsert: entry }, { upsert: true });
  invalidate(req.user._id);
  res.json({ success: true });
}));

/** DELETE /api/recommendations/dismissed/:contentType/:contentId - undo */
router.delete('/dismissed/:contentType/:contentId', wrap(async (req, res) => {
  await Dismissal.deleteOne(entryFor(req));
  invalidate(req.user._id);
  res.json({ success: true });
}));

module.exports = router;
