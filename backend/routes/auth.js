const express = require('express');
const crypto = require('crypto');
const User = require('../models/User');
const { auth, optionalAuth, startSession, endSession } = require('../middleware/auth');
const { sendPasswordResetEmail } = require('../utils/email');
const { env } = require('../config/env');
const { NOTICE_VERSION } = require('../config/policy');
const { HttpError, wrap, text } = require('../utils/http');

const router = express.Router();

const EMAIL = /^\S+@\S+\.\S+$/;
const USERNAME = /^[\p{L}\p{N} ._-]+$/u;
const PASSWORD = { min: 8, max: 72, trim: false }; // bcrypt ignores bytes after 72

const publicUser = (user) => ({
  id: user._id,
  username: user.username,
  email: user.email,
  role: user.role,
  avatar: user.avatar,
  createdAt: user.createdAt,
  agreed: user.consent?.version === NOTICE_VERSION // to the current privacy notice
});

const consentNow = () => ({ version: NOTICE_VERSION, at: new Date() });

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

function emailAddress(value) {
  const email = text(value, 'Email', { max: 254 }).toLowerCase();
  if (!EMAIL.test(email)) throw new HttpError(400, 'Enter a valid email address');
  return email;
}

/** POST /api/auth/signup */
router.post('/signup', wrap(async (req, res) => {
  const username = text(req.body.username, 'Username', { min: 3, max: 30 });
  if (!USERNAME.test(username)) {
    throw new HttpError(400, 'Usernames can use letters, numbers, spaces, dots, dashes and underscores');
  }
  const email = emailAddress(req.body.email);
  const password = text(req.body.password, 'Password', PASSWORD);
  // Exactly true, so a missing or pre-filled value never counts as agreement
  if (req.body.adult !== true) throw new HttpError(400, 'Accounts are for people aged 18 or over who accept the terms');
  if (req.body.consent !== true) throw new HttpError(400, 'Agree to the privacy notice to create an account');

  if (await User.exists({ email })) throw new HttpError(409, 'That email already has an account');
  if (await User.exists({ username })) throw new HttpError(409, 'That username is taken');

  const user = await User.create({ username, email, password, consent: consentNow() });
  startSession(res, user);
  res.status(201).json({ success: true, user: publicUser(user) });
}));

/** POST /api/auth/login */
router.post('/login', wrap(async (req, res) => {
  const email = text(req.body.email, 'Email').toLowerCase();
  const password = text(req.body.password, 'Password', { max: 200, trim: false });

  const user = await User.findOne({ email });
  if (!user || !(await user.comparePassword(password))) {
    throw new HttpError(401, 'Email or password is incorrect');
  }
  startSession(res, user);
  res.json({ success: true, user: publicUser(user) });
}));

/** POST /api/auth/logout */
router.post('/logout', wrap(async (req, res) => {
  await endSession(req, res);
  res.json({ success: true });
}));

/** GET /api/auth/me - `user` is null when signed out, which is not an error. */
router.get('/me', optionalAuth, (req, res) => {
  res.json({ success: true, user: req.user ? publicUser(req.user) : null });
});

/** POST /api/auth/forgot-password */
router.post('/forgot-password', wrap(async (req, res) => {
  const email = emailAddress(req.body.email);
  const user = await User.findOne({ email });

  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = hashToken(token);
    user.resetPasswordExpires = Date.now() + 60 * 60 * 1000;
    await user.save();

    // Not awaited: a slower reply would reveal that the account exists.
    sendPasswordResetEmail(user.email, `${env.frontendUrl}/reset-password.html?token=${token}`, user.username)
      .catch((error) => console.error('Password reset email failed:', error.message));
  }

  res.json({ success: true, message: 'If that email has an account, a reset link is on its way.' });
}));

/** POST /api/auth/reset-password */
router.post('/reset-password', wrap(async (req, res) => {
  const token = text(req.body.token, 'Reset token');
  const password = text(req.body.newPassword, 'Password', PASSWORD);

  const user = await User.findOne({
    resetPasswordToken: hashToken(token),
    resetPasswordExpires: { $gt: Date.now() }
  });
  if (!user) throw new HttpError(400, 'This reset link has expired. Request a new one.');

  user.password = password;
  user.resetPasswordToken = null;
  user.resetPasswordExpires = null;
  await user.save();
  res.json({ success: true, message: 'Password changed. You can log in now.' });
}));

module.exports = { router, publicUser, consentNow, emailAddress, PASSWORD, auth };
