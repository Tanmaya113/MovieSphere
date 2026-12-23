const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const RevokedSession = require('../models/RevokedSession');
const { env } = require('../config/env');
const { isDatabaseReady } = require('../config/database');
const { HttpError, wrap } = require('../utils/http');

const cookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: 'strict',
  path: '/'
});

/** Signs the user in by setting the session cookie. */
function startSession(res, user) {
  const token = jwt.sign({ userId: user._id, v: user.tokenVersion || 0 }, env.jwtSecret, {
    expiresIn: env.jwtExpire,
    jwtid: crypto.randomUUID()
  });
  const { exp } = jwt.decode(token);
  res.cookie('token', token, { ...cookieOptions(), expires: new Date(exp * 1000) });
}

function readToken(req) {
  try {
    return jwt.verify(req.cookies?.token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return null; // missing, expired or forged
  }
}

/** Ends this session only. The token stops working even if someone copied it. */
async function endSession(req, res) {
  const session = readToken(req);
  res.clearCookie('token', cookieOptions());
  if (session?.jti) {
    await RevokedSession.updateOne({ _id: session.jti }, { expiresAt: new Date(session.exp * 1000) }, { upsert: true });
  }
}

/** The signed-in user, or null for a missing, expired or revoked session. */
async function loadUser(req) {
  const payload = readToken(req);
  if (!payload) return null;
  const [user, revoked] = await Promise.all([
    User.findById(payload.userId).select('-password'),
    payload.jti ? RevokedSession.exists({ _id: payload.jti }) : null
  ]);
  return user && !revoked && (payload.v || 0) === (user.tokenVersion || 0) ? user : null;
}

/** Rejects quickly with a clear message when the database is down. */
const requireDatabase = (req, res, next) =>
  next(isDatabaseReady() ? undefined : new HttpError(503, 'Accounts and reviews are temporarily unavailable'));

/** Requires a signed-in user. */
const auth = wrap(async (req, res, next) => {
  req.user = await loadUser(req);
  next(req.user ? undefined : new HttpError(401, 'Please log in to continue'));
});

/** Attaches the user when there is one; never rejects. */
const optionalAuth = wrap(async (req, res, next) => {
  req.user = await loadUser(req);
  next();
});

module.exports = { auth, optionalAuth, requireDatabase, startSession, endSession };
