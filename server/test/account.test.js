import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, client, reg, PASS } from './helpers.js';

let ctx;
const mails = [];
before(async () => { ctx = await startApp({ mailer: { async send(to, subject, text) { if (to.includes('broken')) throw new Error('smtp down'); mails.push({ to, subject, text }); } } }); });
after(() => ctx.stop());

test('password reset: one use, ends sessions, and does not reveal accounts', async () => {
  const c = client(ctx.base);
  await reg(c, 'resetter');
  const known = await client(ctx.base).call('POST', '/api/auth/forgot', { email: 'resetter@example.org' });
  const unknown = await client(ctx.base).call('POST', '/api/auth/forgot', { email: 'nobody@example.org' });
  assert.deepEqual(known, unknown);
  assert.equal(mails.length, 1);
  const token = mails[0].text.match(/\/reset#(\S+)/)[1];
  const next = 'another fine phrase 77';
  assert.equal((await client(ctx.base).call('POST', '/api/auth/reset', { token: 'x'.repeat(43), password: next })).status, 400);
  assert.equal((await client(ctx.base).call('POST', '/api/auth/reset', { token, password: next })).status, 200);
  assert.equal((await client(ctx.base).call('POST', '/api/auth/reset', { token, password: next })).status, 400);
  assert.equal((await c.call('GET', '/api/auth/me')).body.user, null);
  assert.equal((await client(ctx.base).call('POST', '/api/auth/login', { email: 'resetter@example.org', password: PASS })).status, 401);
  assert.equal((await client(ctx.base).call('POST', '/api/auth/login', { email: 'resetter@example.org', password: next })).status, 200);
});

test('expired reset links are refused', async () => {
  await reg(client(ctx.base), 'slowpoke');
  await client(ctx.base).call('POST', '/api/auth/forgot', { email: 'slowpoke@example.org' });
  const token = mails.at(-1).text.match(/\/reset#(\S+)/)[1];
  ctx.db.prepare("UPDATE email_tokens SET expires_at = 1 WHERE purpose = 'reset'").run();
  assert.equal((await client(ctx.base).call('POST', '/api/auth/reset', { token, password: 'another fine phrase 77' })).status, 400);
});

test('changing a password needs the current one and ends other sessions only', async () => {
  const here = client(ctx.base);
  await reg(here, 'changer');
  const there = client(ctx.base);
  await there.call('POST', '/api/auth/login', { email: 'changer@example.org', password: PASS });
  assert.equal((await here.call('POST', '/api/auth/password', { current: 'wrong password', password: 'brand new phrase 5' })).status, 400);
  assert.equal((await here.call('POST', '/api/auth/password', { current: PASS, password: 'brand new phrase 5' })).status, 200);
  assert.equal((await here.call('GET', '/api/auth/me')).body.user.handle, 'changer');
  assert.equal((await there.call('GET', '/api/auth/me')).body.user, null);
});

test('a mail failure does not break sign-up', async () => {
  const r = await reg(client(ctx.base), 'unlucky', 'unlucky@broken.edu');
  assert.equal(r.status, 201);
  assert.match(r.body.notice, /couldn.t send/);
});
