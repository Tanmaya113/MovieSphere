const { test, describe, before, after, afterEach } = require('node:test');
const assert = require('node:assert');
const { start, stop, newUser, request } = require('./helpers');
const { env } = require('../config/env');
const { sendPasswordResetEmail } = require('../utils/email');

describe('password reset email through Brevo', () => {
  const realFetch = global.fetch;
  let app;
  before(async () => {
    app = await start();
    env.email.brevoKey = 'test-key';
    env.email.from = 'site@example.com';
  });
  afterEach(() => { global.fetch = realFetch; });
  after(stop);

  test('the emailed link sets a new password', async () => {
    const me = await newUser(app);
    const sent = new Promise((resolve) => {
      global.fetch = async (url, options) => {
        resolve({ url, options });
        return new Response('{"messageId":"1"}', { status: 201 });
      };
    });
    await request(app).post('/api/auth/forgot-password').send({ email: me.user.email }).expect(200);

    const { url, options } = await sent;
    const body = JSON.parse(options.body);
    assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(options.headers['api-key'], 'test-key');
    assert.deepEqual(body.to, [{ email: me.user.email }]);
    assert.equal(body.sender.email, 'site@example.com');

    const token = body.textContent.match(/http:\/\/localhost\/reset-password\.html\?token=(\w+)/)[1];
    assert.ok(body.htmlContent.includes(token));
    await request(app).post('/api/auth/reset-password').send({ token, newPassword: 'battery-staple' }).expect(200);
    await request(app).post('/api/auth/login').send({ email: me.user.email, password: 'battery-staple' }).expect(200);
  });

  test('a refusal is reported with its reason but not the key', async () => {
    global.fetch = async () => new Response('{"message":"Sender not valid"}', { status: 400 });
    await assert.rejects(sendPasswordResetEmail('a@example.com', 'http://localhost/x', 'a'), (error) => {
      assert.match(error.message, /400: Sender not valid/);
      assert.ok(!error.message.includes('test-key'));
      return true;
    });
  });
});
