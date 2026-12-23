process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-123';
process.env.MONGODB_URI = 'unused';
process.env.TMDB_API_KEY = 'unused';
process.env.FRONTEND_URL = 'http://localhost';
// Keep real mail settings in backend/.env out of the tests
for (const key of ['BREVO_API_KEY', 'EMAIL_FROM', 'EMAIL_SERVICE']) process.env[key] = '';

const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const tmdb = require('../utils/tmdb');

/** Offline TMDb: every id resolves to a predictable title. Id 404 is missing. */
const state = { down: false, calls: [], overrides: {} };
tmdb.fetchFromTmdb = async (path, params) => {
  state.calls.push({ path, params });
  if (state.down) throw Object.assign(new Error('TMDb is down'), { status: 502, expose: true });
  if (state.overrides[path]) return state.overrides[path];
  const title = path.match(/^\/(movie|tv)\/(\d+)$/);
  if (title) {
    const [, type, id] = title;
    if (id === '404') throw Object.assign(new Error('Title not found'), { status: 404, expose: true });
    return {
      id: Number(id),
      [type === 'movie' ? 'title' : 'name']: `${type} ${id}`,
      [type === 'movie' ? 'release_date' : 'first_air_date']: '1999-03-30',
      genres: [{ id: 18, name: 'Drama' }],
      poster_path: `/${id}.jpg`,
      vote_average: 7.5,
      vote_count: 1000
    };
  }
  if (path.startsWith('/genre/')) return { genres: [{ id: 18, name: 'Drama' }, { id: 35, name: 'Comedy' }] };
  if (path.startsWith('/trending/')) {
    return { results: [{ id: 1, media_type: 'movie', title: 'Trending', poster_path: '/t.jpg' }], page: 1, total_pages: 1 };
  }
  return { results: [], page: 1, total_pages: 1 };
};

let mongo;
async function start() {
  mongo = await MongoMemoryServer.create();
  mongoose.set('bufferCommands', false);
  await mongoose.connect(mongo.getUri());
  const app = require('../app')();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  return app;
}
async function stop() {
  await mongoose.disconnect();
  await mongo.stop();
}

let counter = 0;
/** A signed-in browser. */
async function newUser(app, { admin = false } = {}) {
  const agent = request.agent(app);
  const name = `user${++counter}`;
  const credentials = { username: name, email: `${name}@example.com`, password: 'correct-horse', adult: true, consent: true };
  const res = await agent.post('/api/auth/signup').send(credentials).expect(201);
  if (admin) await mongoose.model('User').updateOne({ _id: res.body.user.id }, { role: 'admin' });
  return Object.assign(agent, { user: res.body.user, credentials });
}

module.exports = { start, stop, newUser, request, state };
