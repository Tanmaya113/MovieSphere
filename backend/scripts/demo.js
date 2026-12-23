/**
 * Runs MovieSphere with sample data in a throwaway database, so you can try
 * everything (including the admin dashboard) without touching the real one.
 *
 *   npm run demo
 */
process.env.NODE_ENV = 'development';
process.env.PORT = process.env.DEMO_PORT || '5055';
process.env.FRONTEND_URL = `http://localhost:${process.env.PORT}`;
process.env.JWT_SECRET = require('crypto').randomBytes(32).toString('hex');
process.env.MONGODB_URI = 'in-memory';
process.env.CONTACT_EMAIL = process.env.CONTACT_EMAIL || 'privacy@example.com';

const { MongoMemoryServer } = require('mongodb-memory-server');
const { env } = require('../config/env');
const { connectDatabase } = require('../config/database');
const tmdb = require('../utils/tmdb');
const { NOTICE_VERSION } = require('../config/policy');
const { toSnapshot } = require('../utils/snapshots');

const PASSWORD = 'demo-password';
const DAY = 24 * 60 * 60 * 1000;

// [type, id, rating]
const TASTE = {
  demo: [['movie', 603, 5], ['movie', 27205, 5], ['movie', 157336, 5], ['movie', 335984, 4], ['movie', 680, 4], ['movie', 155, 5],
    ['tv', 1396, 5], ['tv', 66732, 4], ['movie', 8966, 1], ['movie', 24428, 2.5], ['movie', 550, 4], ['movie', 129, 5]],
  admin: [['movie', 27205, 4], ['movie', 155, 5], ['movie', 278, 5], ['movie', 603, 4]],
  Meera: [['movie', 27205, 5], ['movie', 129, 5], ['movie', 19404, 5], ['tv', 66732, 5], ['movie', 157336, 4]],
  Jonas: [['movie', 27205, 2.5], ['movie', 157336, 1], ['movie', 680, 5], ['movie', 155, 4], ['tv', 1396, 5]],
  Priya: [['movie', 157336, 5], ['movie', 27205, 5], ['movie', 19404, 4], ['movie', 603, 5]]
};
const WATCHLIST = [['movie', 693134, 'planned'], ['movie', 872585, 'planned'], ['tv', 95396, 'watching'], ['tv', 94605, 'planned'],
  ['movie', 496243, 'planned'], ['movie', 129, 'watched']];
const REVIEWS = [
  ['Meera', 'movie', 27205, 'The hallway fight still holds up. I notice something new in the layers every time I watch it.'],
  ['Jonas', 'movie', 27205, 'Impressive to look at, but it spends half the film explaining its own rules to me.'],
  ['Priya', 'movie', 157336, 'The docking scene with that organ score is the best few minutes I have spent in a cinema.'],
  ['Jonas', 'movie', 157336, 'Three hours, and the ending lost me completely. Lovely black hole though.'],
  ['demo', 'movie', 603, 'Watched it for the fourth time. The pacing is perfect and the effects have aged far better than they should have.']
];

(async () => {
  const mongo = await MongoMemoryServer.create();
  await connectDatabase(mongo.getUri('moviesphere_demo'));
  const [User, Rating, Watchlist, Review] = ['User', 'Rating', 'Watchlist', 'Review'].map((m) => require(`../models/${m}`));
  const ago = (days) => new Date(Date.now() - days * DAY);

  const users = {};
  let i = 0;
  for (const name of Object.keys(TASTE)) {
    users[name] = await User.create({
      username: name, email: `${name.toLowerCase()}@example.com`, password: PASSWORD,
      role: name === 'admin' ? 'admin' : 'user',
      // The admin joined before the notice existed, so the demo shows how that looks
      ...(name !== 'admin' && { consent: { version: NOTICE_VERSION, at: ago(1) } }),
      createdAt: ago(3 + 5 * i++)
    });
  }

  const card = (type, id) => tmdb.card(type, id).catch(() => null);
  for (const [name, ratings] of Object.entries(TASTE)) {
    await Promise.all(ratings.map(async ([contentType, contentId, rating], n) => {
      const c = await card(contentType, contentId);
      const at = ago((n * 7) % 24);
      await Rating.create({ userId: users[name]._id, contentType, contentId, rating, ...(c && toSnapshot(c)), createdAt: at, updatedAt: at });
    }));
  }
  for (const [n, [contentType, contentId, status]] of WATCHLIST.entries()) {
    const c = await card(contentType, contentId);
    await Watchlist.create({
      userId: users.demo._id, contentType, contentId, status, addedAt: ago(n), title: c?.title || 'Untitled',
      ...(c && { ...toSnapshot(c), voteAverage: c.voteAverage })
    });
  }
  for (const [n, [name, contentType, contentId, reviewText]] of REVIEWS.entries()) {
    await Review.create({ userId: users[name]._id, contentType, contentId, reviewText, createdAt: ago(n * 2), updatedAt: ago(n * 2) });
  }

  require('../app')().listen(env.port, () => {
    console.log(`\nDemo: http://localhost:${env.port}`);
    console.log(`Log in as demo@example.com or admin@example.com, password: ${PASSWORD}\n`);
  });
  process.on('SIGINT', async () => { await mongo.stop(); process.exit(0); });
})().catch((error) => { console.error(error); process.exit(1); });
