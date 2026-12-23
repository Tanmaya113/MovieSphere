const { test, before, after, describe, mock } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { start, stop, newUser, request, state } = require('./helpers');
const mongoose = require('mongoose');
const tmdb = require('../utils/tmdb');

let app;
before(async () => { app = await start(); });
after(stop);

const movie = (contentId) => ({ contentId, contentType: 'movie' });

describe('accounts', () => {
  test('sign up, read session, log out', async () => {
    const me = await newUser(app);
    assert.equal((await me.get('/api/auth/me')).body.user.username, me.user.username);
    await me.post('/api/auth/logout').expect(200);
    const res = await me.get('/api/auth/me').expect(200);
    assert.equal(res.body.user, null);
  });

  test('a copied session stops working after logging out, other devices stay', async () => {
    const me = await newUser(app);
    const phone = request.agent(app);
    const login = await phone.post('/api/auth/login').send(me.credentials).expect(200);
    const copied = login.headers['set-cookie'][0].split(';')[0];
    await phone.post('/api/auth/logout').expect(200);
    assert.equal((await request(app).get('/api/auth/me').set('Cookie', copied)).body.user, null);
    assert.ok((await me.get('/api/auth/me')).body.user);
  });

  test('changing the email needs the current password, changing the colour does not', async () => {
    const me = await newUser(app);
    const url = `/api/users/${me.user.id}`;
    const email = `new-${me.user.email}`;
    await me.put(url).send({ email }).expect(400);
    await me.put(url).send({ email, currentPassword: 'wrong-password' }).expect(400);
    assert.equal((await me.get('/api/auth/me')).body.user.email, me.user.email);
    await me.put(url).send({ email, currentPassword: me.credentials.password }).expect(200);
    assert.equal((await me.get('/api/auth/me')).body.user.email, email);
    await me.put(url).send({ avatar: me.user.avatar }).expect(200);
  });

  test('repeated failed logins are blocked', async () => {
    const limited = require('../app')({ rateLimits: true });
    const attempt = () => request(limited).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'wrong-password' });
    const codes = [];
    for (let i = 0; i < 40 && !codes.includes(429); i++) codes.push((await attempt()).status);
    assert.equal(codes[0], 401);
    assert.equal(codes.at(-1), 429);
  });

  test('an account needs an 18+ confirmation and consent, each given explicitly', async () => {
    const body = { username: 'careful one', email: 'careful@example.com', password: 'correct-horse' };
    for (const extra of [{}, { adult: true }, { consent: true }, { adult: 'true', consent: 'true' }]) {
      await request(app).post('/api/auth/signup').send({ ...body, ...extra }).expect(400);
    }
    await request(app).post('/api/auth/signup').send({ ...body, adult: true, consent: true }).expect(201);
    const { consent } = await mongoose.model('User').findOne({ email: body.email });
    assert.ok(consent.version && Date.now() - consent.at < 60000);
  });

  test('members from before the privacy notice can agree to it', async () => {
    const me = await newUser(app);
    await mongoose.model('User').updateOne({ _id: me.user.id }, { $unset: { consent: 1 } });
    const agreed = async () => (await me.get('/api/auth/me')).body.user.agreed;
    assert.equal(await agreed(), false);
    await me.put(`/api/users/${me.user.id}/consent`).send({ consent: true }).expect(400);
    await me.put(`/api/users/${me.user.id}/consent`).send({ consent: true, adult: true }).expect(200);
    assert.equal(await agreed(), true);
  });

  test('the data download has everything of yours, nothing secret and nobody else’s', async () => {
    const [me, other] = [await newUser(app), await newUser(app)];
    await me.post('/api/ratings').send({ ...movie(603), rating: 5 });
    await me.post('/api/watchlist').send(movie(604));
    await me.post('/api/reviews').send({ ...movie(603), reviewText: 'My own words about it.' });
    await me.put('/api/recommendations/dismissed/movie/605');
    await other.post('/api/reviews').send({ ...movie(603), reviewText: 'Somebody else wrote this.' });
    const res = await me.get(`/api/users/${me.user.id}/export`).expect(200);
    assert.match(res.headers['content-disposition'], /attachment/);
    const { account, ...lists } = res.body;
    assert.equal(account.email, me.user.email);
    assert.ok(account.consent.version);
    for (const key of ['watchlist', 'verdicts', 'reviews', 'notInterested']) assert.equal(lists[key].length, 1, key);
    assert.doesNotMatch(JSON.stringify(res.body), /password|token|Somebody else/i);
    await other.get(`/api/users/${me.user.id}/export`).expect(403);
    await request(app).get(`/api/users/${me.user.id}/export`).expect(401);
  });

  test('policy pages exist and carry the version people agree to', async () => {
    const { NOTICE_VERSION } = require('../config/policy');
    for (const name of ['privacy', 'privacy-hi', 'data-rights', 'terms']) {
      const { text } = await request(app).get(`/${name}.html`).expect(200);
      if (name.startsWith('privacy')) assert.ok(text.includes(`datetime="${NOTICE_VERSION}"`), name);
    }
    await request(app).get('/api/contact').expect(200);
  });

  test('never returns password data', async () => {
    const me = await newUser(app);
    assert.doesNotMatch(JSON.stringify((await me.get('/api/auth/me')).body), /password|token/i);
  });

  test('rejects operator injection in credentials', async () => {
    for (const body of [
      { email: { $ne: null }, password: { $ne: null } },
      { email: 'user1@example.com', password: { $ne: null } }
    ]) await request(app).post('/api/auth/login').send(body).expect(400);
    await request(app).post('/api/auth/signup')
      .send({ username: { $ne: 1 }, email: 'x@example.com', password: 'correct-horse' }).expect(400);
  });

  test('rejects usernames containing markup', async () => {
    await request(app).post('/api/auth/signup')
      .send({ username: '<img src=x>', email: 'xss@example.com', password: 'correct-horse' }).expect(400);
  });

  test('duplicate email and username give 409', async () => {
    const { credentials } = await newUser(app);
    await request(app).post('/api/auth/signup').send({ ...credentials, username: 'someone else' }).expect(409);
    await request(app).post('/api/auth/signup').send({ ...credentials, email: 'other@example.com' }).expect(409);
  });

  test('changing the password signs out other devices but not this one', async () => {
    const laptop = await newUser(app);
    const phone = request.agent(app);
    await phone.post('/api/auth/login').send(laptop.credentials).expect(200);
    await laptop.put(`/api/users/${laptop.user.id}/password`)
      .send({ currentPassword: laptop.credentials.password, newPassword: 'battery-staple' }).expect(200);
    assert.equal((await phone.get('/api/auth/me')).body.user, null);
    assert.ok((await laptop.get('/api/auth/me')).body.user);
  });

  test('reset link works once', async () => {
    const me = await newUser(app);
    const token = 'known-token';
    await request(app).post('/api/auth/forgot-password').send({ email: me.user.email }).expect(200);
    await mongoose.model('User').updateOne({ _id: me.user.id }, {
      resetPasswordToken: crypto.createHash('sha256').update(token).digest('hex')
    });
    await request(app).post('/api/auth/reset-password').send({ token, newPassword: 'battery-staple' }).expect(200);
    await request(app).post('/api/auth/login').send({ email: me.user.email, password: 'battery-staple' }).expect(200);
    await request(app).post('/api/auth/reset-password').send({ token, newPassword: 'third-password' }).expect(400);
  });

  test('forgot-password answers the same for unknown emails', async () => {
    const me = await newUser(app);
    const known = await request(app).post('/api/auth/forgot-password').send({ email: me.user.email });
    const unknown = await request(app).post('/api/auth/forgot-password').send({ email: 'nobody@example.com' });
    assert.deepEqual([known.status, known.body], [unknown.status, unknown.body]);
  });

  test('you cannot read or change another account', async () => {
    const [a, b] = [await newUser(app), await newUser(app)];
    await a.get(`/api/users/${b.user.id}/stats`).expect(403);
    await a.put(`/api/users/${b.user.id}`).send({ email: 'stolen@example.com' }).expect(403);
    await a.delete(`/api/users/${b.user.id}`).send({ password: a.credentials.password }).expect(403);
  });

  test('deleting an account needs the password and removes its data', async () => {
    const me = await newUser(app);
    await me.post('/api/ratings').send({ ...movie(700), rating: 5 }).expect(200);
    await me.delete(`/api/users/${me.user.id}`).send({ password: 'wrong-password' }).expect(400);
    await me.delete(`/api/users/${me.user.id}`).send({ password: me.credentials.password }).expect(200);
    assert.equal((await request(app).get('/api/ratings/movie/700')).body.ratingCount, 0);
  });
});

describe('ratings', () => {
  test('average, verdicts and own rating', async () => {
    const [a, b] = [await newUser(app), await newUser(app)];
    // A string id used to be saved as a number but never matched afterwards
    await a.post('/api/ratings').send({ contentId: '100', contentType: 'movie', rating: 5 }).expect(200);
    const second = await b.post('/api/ratings').send({ ...movie(100), rating: 1 }).expect(200);
    assert.equal(second.body.avgRating, 3);
    const seen = (await a.get('/api/ratings/movie/100')).body;
    assert.equal(seen.userRating, 5);
    assert.deepEqual(seen.verdicts, { trash: 1, mehhh: 0, viewable: 0, masterpiece: 1 });
    assert.equal((await request(app).get('/api/ratings/movie/100')).body.userRating, null);
  });

  test('rejects bad values', async () => {
    const me = await newUser(app);
    for (const rating of [0, 5.5, 3.3, '5', null, NaN]) {
      await me.post('/api/ratings').send({ ...movie(101), rating }).expect(400);
    }
    await me.post('/api/ratings').send({ contentId: 1, contentType: 'book', rating: 5 }).expect(400);
    await me.post('/api/ratings').send({ ...movie(404), rating: 5 }).expect(404);
    await request(app).post('/api/ratings').send({ ...movie(101), rating: 5 }).expect(401);
  });

  test('rating a watchlist title marks it watched', async () => {
    const me = await newUser(app);
    await me.post('/api/watchlist').send(movie(102)).expect(201);
    await me.post('/api/ratings').send({ ...movie(102), rating: 4 }).expect(200);
    const [item] = (await me.get('/api/watchlist')).body.watchlist;
    assert.equal(item.status, 'watched');
    assert.equal(item.userRating, 4);
  });
});

describe('watchlist', () => {
  test('add twice, change status, remove', async () => {
    const me = await newUser(app);
    assert.equal((await me.post('/api/watchlist').send(movie(200)).expect(201)).body.added, true);
    assert.equal((await me.post('/api/watchlist').send(movie(200)).expect(200)).body.added, false);
    await me.patch('/api/watchlist/movie/200').send({ status: 'watching' }).expect(200);
    await me.patch('/api/watchlist/movie/200').send({ status: 'nope' }).expect(400);
    assert.deepEqual((await me.get('/api/watchlist/ids')).body.ids, { movie_200: 'watching' });
    await me.delete('/api/watchlist/movie/200').expect(200);
    await me.delete('/api/watchlist/movie/200').expect(404);
  });

  test('a movie and a show with the same id are different entries', async () => {
    const me = await newUser(app);
    await me.post('/api/watchlist').send({ contentId: 201, contentType: 'movie' }).expect(201);
    await me.post('/api/watchlist').send({ contentId: 201, contentType: 'tv' }).expect(201);
    assert.equal((await me.get('/api/watchlist')).body.totalCount, 2);
  });

  test('entries from version 2 get a status and details', async () => {
    const me = await newUser(app);
    await mongoose.connection.collection('watchlists').insertOne({
      userId: new mongoose.Types.ObjectId(me.user.id), contentId: 202, contentType: 'movie', title: 'Old', addedAt: new Date()
    });
    const [item] = (await me.get('/api/watchlist')).body.watchlist;
    assert.equal(item.status, 'planned');
    assert.equal(item.year, 1999);
  });
});

describe('reviews', () => {
  const body = 'A solid review with enough characters.';

  test('permissions, sorting and one review per person', async () => {
    const [a, b] = [await newUser(app), await newUser(app)];
    await a.post('/api/reviews').send({ ...movie(300), reviewText: body }).expect(201);
    await a.post('/api/reviews').send({ ...movie(300), reviewText: body }).expect(409);
    await b.post('/api/reviews').send({ ...movie(300), reviewText: body }).expect(201);
    await a.post('/api/ratings').send({ ...movie(300), rating: 1 });
    await b.post('/api/ratings').send({ ...movie(300), rating: 5 });

    const recent = (await a.get('/api/reviews/movie/300')).body;
    assert.deepEqual(recent.reviews.map((r) => [r.username, r.canEdit]), [[b.user.username, false], [a.user.username, true]]);
    assert.deepEqual([recent.myReview.username, recent.myReview.rating, recent.myReview.canEdit], [a.user.username, 1, true]);
    const lowest = (await a.get('/api/reviews/movie/300?sort=lowest')).body.reviews;
    assert.deepEqual(lowest.map((r) => r.rating), [1, 5]);

    const { reviewId } = recent.reviews[1];
    await b.put(`/api/reviews/${reviewId}`).send({ reviewText: body }).expect(403);
    await b.delete(`/api/reviews/${reviewId}`).expect(403);
    await a.put(`/api/reviews/${reviewId}`).send({ reviewText: `${body} Edited.` }).expect(200);
    await a.delete(`/api/reviews/${reviewId}`).expect(200);
    await a.delete('/api/reviews/not-an-id').expect(400);
  });

  test('hidden reviews are never sent to the public', async () => {
    const [author, admin] = [await newUser(app), await newUser(app, { admin: true })];
    const { body: made } = await author.post('/api/reviews').send({ ...movie(301), reviewText: body });
    await admin.put(`/api/admin/reviews/${made.review.reviewId}/moderate`).send({ isModerated: true }).expect(200);
    const count = async (who) => (await who.get('/api/reviews/movie/301')).body.reviews.length;
    assert.deepEqual([await count(request(app)), await count(author), await count(admin)], [0, 1, 1]);
    // Deleting and posting again would undo the moderation
    await author.delete(`/api/reviews/${made.review.reviewId}`).expect(403);
    const again = await author.post('/api/reviews').send({ ...movie(301), reviewText: body });
    assert.ok(again.status >= 400);
    assert.equal(await count(request(app)), 0);
    await admin.delete(`/api/reviews/${made.review.reviewId}`).expect(200);
  });

  test('survives a deleted author', async () => {
    const me = await newUser(app);
    await me.post('/api/reviews').send({ ...movie(302), reviewText: body });
    await mongoose.model('User').deleteOne({ _id: me.user.id });
    const res = await request(app).get('/api/reviews/movie/302').expect(200);
    assert.equal(res.body.reviews[0].username, 'Deleted user');
  });
});

describe('admin', () => {
  test('is closed to everyone else', async () => {
    const me = await newUser(app);
    for (const path of ['stats', 'users', 'reviews', 'ratings', 'activity', 'top-content']) {
      await request(app).get(`/api/admin/${path}`).expect(401);
      await me.get(`/api/admin/${path}`).expect(403);
    }
  });

  test('search treats special characters literally and spans pages', async () => {
    const admin = await newUser(app, { admin: true });
    assert.equal((await admin.get('/api/admin/users?search=.*').expect(200)).body.totalCount, 0);
    await admin.get('/api/admin/users?search=(').expect(200);
    const target = await newUser(app);
    await target.post('/api/ratings').send({ ...movie(400), rating: 4 });
    const found = (await admin.get(`/api/admin/ratings?search=${target.user.username}`)).body;
    assert.equal(found.totalCount, 1);
    assert.equal(found.ratings[0].title, 'movie 400');
  });

  test('roles, deletion and activity', async () => {
    const admin = await newUser(app, { admin: true });
    const target = await newUser(app);
    await admin.put(`/api/admin/users/${admin.user.id}/role`).send({ role: 'user' }).expect(400);
    await admin.put(`/api/admin/users/${target.user.id}/role`).send({ role: 'admin' }).expect(200);
    await admin.delete(`/api/admin/users/${target.user.id}`).expect(400);
    await admin.put(`/api/admin/users/${target.user.id}/role`).send({ role: 'user' }).expect(200);
    await admin.delete(`/api/admin/users/${target.user.id}`).expect(200);
    assert.equal((await target.get('/api/auth/me')).body.user, null);
    const { activity } = (await admin.get('/api/admin/activity?days=7')).body;
    assert.equal(activity.length, 7);
    assert.ok(activity.at(-1).users > 0);
    await admin.get('/api/admin/top-content?metric=ratings').expect(200);
    await admin.get('/api/admin/top-content?metric=constructor').expect(400);
  });
});

describe('recommendations and stats', () => {
  test('starts with trending, then explains personal picks', async () => {
    const me = await newUser(app);
    assert.equal((await me.get('/api/recommendations')).body.personalized, false);
    await me.post('/api/ratings').send({ ...movie(603), rating: 5 }).expect(200); // The Matrix
    const { personalized, recommendations } = (await me.get('/api/recommendations?limit=12')).body;
    assert.equal(personalized, true);
    assert.ok(recommendations.length >= 10);
    assert.ok(recommendations.every((r) => r.id !== 603));
    assert.equal(recommendations[0].reason.title, 'movie 603');
  });

  test('disliking only gets popular titles without the disliked genres', async () => {
    const me = await newUser(app);
    await me.post('/api/ratings').send({ ...movie(603), rating: 1 }).expect(200);
    const { status, personalized } = (await me.get('/api/recommendations')).body;
    assert.deepEqual([status, personalized], ['avoiding', false]);
  });

  test('"not interested" removes a pick and can be undone', async () => {
    const me = await newUser(app);
    await me.post('/api/ratings').send({ ...movie(603), rating: 5 });
    const picks = async () => (await me.get('/api/recommendations?limit=30')).body.recommendations.map((r) => r.id);
    const [first] = await picks();
    await me.put(`/api/recommendations/dismissed/movie/${first}`).expect(200);
    await me.put(`/api/recommendations/dismissed/movie/${first}`).expect(200);
    assert.ok(!(await picks()).includes(first));
    await me.delete(`/api/recommendations/dismissed/movie/${first}`).expect(200);
    assert.ok((await picks()).includes(first));
  });

  test('a TMDb outage is reported as one and not remembered for an hour', async () => {
    const me = await newUser(app);
    await me.post('/api/ratings').send({ ...movie(603), rating: 5 });
    const { fetchFromTmdb } = tmdb;
    tmdb.clearCache();
    tmdb.fetchFromTmdb = (path, params) => (path.startsWith('/movie/') ? Promise.reject(new Error('down')) : fetchFromTmdb(path, params));
    try {
      assert.equal((await me.get('/api/recommendations')).body.status, 'unavailable');
    } finally {
      tmdb.fetchFromTmdb = fetchFromTmdb;
    }
    const later = Date.now() + 2 * 60 * 1000;
    mock.method(Date, 'now', () => later);
    try {
      assert.equal((await me.get('/api/recommendations')).body.status, 'personal');
    } finally {
      mock.restoreAll();
    }
  });

  test('changing a verdict while picks are being made does not store old picks', async () => {
    const me = await newUser(app);
    await me.post('/api/ratings').send({ ...movie(603), rating: 5 });
    const { fetchFromTmdb } = tmdb;
    tmdb.clearCache();
    let release;
    let started;
    const gate = new Promise((resolve) => { release = resolve; });
    const waiting = new Promise((resolve) => { started = resolve; });
    // Only the picks wait: saving a verdict needs nothing but the title itself
    tmdb.fetchFromTmdb = async (path, params) => {
      if (path !== '/movie/603') { started(); await gate; }
      return fetchFromTmdb(path, params);
    };
    try {
      const slow = me.get('/api/recommendations').then((r) => r.body);
      await waiting;
      await me.post('/api/ratings').send({ ...movie(603), rating: 1 }).expect(200);
      release();
      assert.equal((await slow).status, 'personal');
    } finally {
      tmdb.fetchFromTmdb = fetchFromTmdb;
    }
    assert.equal((await me.get('/api/recommendations')).body.status, 'avoiding');
  });

  test('disliked titles are not used as reasons', async () => {
    const me = await newUser(app);
    await me.post('/api/ratings').send({ ...movie(603), rating: 1 }).expect(200);
    assert.equal((await me.get('/api/recommendations')).body.personalized, false);
  });

  test('taste profile', async () => {
    const me = await newUser(app);
    await me.post('/api/ratings').send({ ...movie(501), rating: 5 });
    await me.post('/api/ratings').send({ ...movie(502), rating: 1 });
    const { stats } = (await me.get(`/api/users/${me.user.id}/stats`).expect(200)).body;
    assert.equal(stats.ratingsCount, 2);
    assert.equal(stats.averageRating, 3);
    assert.deepEqual(stats.topGenres, [{ id: 18, name: 'Drama', count: 1 }]);
    assert.deepEqual(stats.decades, [{ decade: 1990, count: 1 }]);
    assert.equal(stats.recentRatings[0].title, 'movie 502');
  });
});

describe('catalogue', () => {
  test('list routes are not swallowed by the title route', async () => {
    await request(app).get('/api/tmdb/list/movie/popular').expect(200);
    assert.equal(state.calls.at(-1).path, '/movie/popular');
    await request(app).get('/api/tmdb/list/movie/secret').expect(400);
  });

  test('discover ignores malformed filters', async () => {
    await request(app).get('/api/tmdb/discover/movie?genres=18;drop&minRating=99&sort=__proto__&yearFrom=1990').expect(200);
    const { params } = state.calls.at(-1);
    assert.equal(params.with_genres, undefined);
    assert.equal(params['vote_average.gte'], undefined);
    assert.equal(params.sort_by, 'popularity.desc');
    assert.equal(params['primary_release_date.gte'], '1990-01-01');
  });

  test('ratings survive a TMDb outage and errors are not cached', async () => {
    const me = await newUser(app);
    state.down = true;
    try {
      await me.post('/api/ratings').send({ ...movie(9001), rating: 4 }).expect(200);
      const res = await request(app).get('/api/tmdb/title/movie/9002').expect(502);
      assert.equal(res.headers['cache-control'], 'no-store');
    } finally {
      state.down = false;
    }
    await request(app).get('/api/tmdb/title/movie/9002').expect(200);
  });

  test('unknown routes, old links and security headers', async () => {
    await request(app).get('/api/nope').expect(404);
    const old = await request(app).get('/genures.html?id=28&name=Action').expect(301);
    assert.equal(old.headers.location, '/browse.html?genres=28');
    const { headers } = await request(app).get('/api/health').expect(200);
    assert.match(headers['content-security-policy'], /script-src 'self'(;|$)/);
    await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad').expect(400);
  });
});
