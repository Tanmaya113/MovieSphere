const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');

process.env.NODE_ENV = 'test';
process.env.TMDB_API_KEY = 'unused';
process.env.TMDB_ACCESS_TOKEN = '';
process.env.TMDB_BASE_URL = '';

const { fetchFromTmdb } = require('../utils/tmdb');

const realFetch = global.fetch;
const realError = console.error;
let calls;

/** Answers the client's requests with these statuses in turn, repeating the last. */
function answerWith(...statuses) {
  calls = [];
  global.fetch = async (url) => {
    if (String(url).endsWith('/configuration')) return { status: 200 };
    const status = statuses[Math.min(calls.length, statuses.length - 1)];
    calls.push(new URL(url).host);
    return { status, json: async () => ({ id: 1 }) };
  };
}

beforeEach(() => { console.error = () => {}; });
afterEach(() => {
  global.fetch = realFetch;
  console.error = realError;
});

test('a refused key is retried on the other host', async () => {
  answerWith(401, 200);
  assert.deepEqual(await fetchFromTmdb('/movie/1', {}), { id: 1 });
  assert.equal(new Set(calls).size, 2);
});

test('a refusal by every host is retried once more', async () => {
  answerWith(401, 401, 200);
  assert.deepEqual(await fetchFromTmdb('/movie/1', {}), { id: 1 });
  assert.equal(calls.length, 3);
});

test('a key that stays refused gives up with a plain message', async () => {
  answerWith(401);
  await assert.rejects(fetchFromTmdb('/movie/1', {}), (error) => {
    assert.equal(error.status, 502);
    assert.doesNotMatch(error.message, /credential/i);
    return true;
  });
  assert.equal(calls.length, 4);
});

test('a missing title is not retried', async () => {
  answerWith(404);
  await assert.rejects(fetchFromTmdb('/movie/1', {}), { status: 404 });
  assert.equal(calls.length, 1);
});
