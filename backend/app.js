const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');
const { env } = require('./config/env');
const { isDatabaseReady } = require('./config/database');
const { requireDatabase } = require('./middleware/auth');
const { HttpError } = require('./utils/http');

const PUBLIC_DIR = path.join(__dirname, '../public');

const limiter = (limit, message, enabled) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => !enabled,
    message: { success: false, message }
  });

function createApp({ rateLimits = !env.isTest } = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Hosts such as Render and Railway put one proxy in front of the app; this
  // keeps rate limits per visitor instead of per proxy.
  if (env.isProduction) app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'https://image.tmdb.org'],
          frameSrc: ['https://www.youtube-nocookie.com'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          upgradeInsecureRequests: env.isProduction ? [] : null
        }
      },
      // YouTube refuses to play embeds that send no referrer
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
    })
  );
  app.use(compression());
  app.use(cors({ origin: env.frontendUrl, credentials: true }));
  app.use(express.json({ limit: '50kb' }));
  app.use((req, res, next) => {
    req.body = req.body && typeof req.body === 'object' ? req.body : {};
    next();
  });
  app.use(cookieParser());

  app.get('/api/health', (req, res) => {
    res.json({ success: true, database: isDatabaseReady() ? 'connected' : 'unavailable' });
  });

  app.get('/api/contact', (req, res) => {
    res.json({ success: true, email: env.contactEmail });
  });

  app.use('/api', limiter(1500, 'Too many requests. Wait a few minutes and try again.', rateLimits));
  const credentialLimit = limiter(20, 'Too many attempts. Try again in 15 minutes.', rateLimits);
  for (const route of ['login', 'signup', 'forgot-password', 'reset-password']) {
    app.use(`/api/auth/${route}`, credentialLimit);
  }

  app.use('/api/tmdb', require('./routes/tmdb'));
  app.use('/api/auth', requireDatabase, require('./routes/auth').router);
  app.use('/api/users', requireDatabase, require('./routes/users'));
  app.use('/api/watchlist', requireDatabase, require('./routes/watchlist'));
  app.use('/api/ratings', requireDatabase, require('./routes/ratings'));
  app.use('/api/reviews', requireDatabase, require('./routes/reviews'));
  app.use('/api/recommendations', requireDatabase, require('./routes/recommendations'));
  app.use('/api/admin', requireDatabase, require('./routes/admin'));
  app.use('/api', (req, res, next) => next(new HttpError(404, 'API endpoint not found')));

  // Old address, misspelled in v2; kept so existing links still work
  app.get('/genures.html', (req, res) => {
    const id = /^\d+$/.test(req.query.id || '') ? `?genres=${req.query.id}` : '';
    res.redirect(301, `/browse.html${id}`);
  });

  app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));
  app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html')));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    let status = err.status || 500;
    let message = err.expose || status < 500 ? err.message : 'Something went wrong on our side';

    if (err.name === 'ValidationError') {
      status = 400;
      message = Object.values(err.errors).map((e) => e.message).join('. ');
    } else if (err.code === 11000) {
      status = 409;
      const field = Object.keys(err.keyPattern || {})[0];
      message = ['email', 'username'].includes(field) ? `That ${field} is already in use` : 'You already saved this. Reload the page to see it.';
    } else if (err.type === 'entity.parse.failed') {
      message = 'Request body is not valid JSON';
    }

    if (status >= 500 && !err.expose) console.error(`${req.method} ${req.path}:`, err);
    // Never let a browser keep an error for a cacheable route
    res.set('Cache-Control', 'no-store').status(status).json({ success: false, message });
  });

  return app;
}

module.exports = createApp;
