import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { io as ioClient } from 'socket.io-client';
import { createApp, loadConfig } from '../src/app.js';

let ctx, base;

function client() {
  let cookie = '';
  let csrf = '';
  const call = async (method, path, body, headers = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(cookie && { cookie }), ...(csrf && { 'x-csrf-token': csrf }), ...headers },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'manual'
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const json = await res.json().catch(() => ({}));
    if (json.csrf) csrf = json.csrf;
    return { status: res.status, body: json };
  };
  return { call, get cookie() { return cookie; }, set csrf(v) { csrf = v; }, get csrf() { return csrf; } };
}

const reg = (c, handle, email = `${handle}@example.org`) =>
  c.call('POST', '/api/auth/register', { handle, name: `Person ${handle}`, email, password: 'a long passphrase 42', field: 'Physics' });

before(async () => {
  const config = { ...loadConfig({ NODE_ENV: 'test' }), dbFile: ':memory:', rateLimits: false, allowedOrigins: ['http://localhost:5173'] };
  ctx = createApp(config);
  await new Promise((r) => ctx.server.listen(0, r));
  base = `http://127.0.0.1:${ctx.server.address().port}`;
});

after(() => {
  ctx.realtime.io.close();
  ctx.server.close();
});

test('health and seeded public content are readable without an account', async () => {
  const c = client();
  assert.equal((await c.call('GET', '/api/health')).body.ok, true);
  const rooms = await c.call('GET', '/api/rooms');
  assert.ok(rooms.body.rooms.length >= 7);
  const room = await c.call('GET', '/api/rooms/causal-inference');
  assert.ok(room.body.messages.length >= 4);
  const papers = await c.call('GET', '/api/papers?sort=top');
  assert.ok(papers.body.papers.length >= 6);
  const paper = await c.call('GET', `/api/papers/${papers.body.papers[0].id}`);
  assert.ok(Array.isArray(paper.body.responses));
  const activity = await c.call('GET', '/api/activity');
  assert.equal(activity.status, 200);
  assert.ok(activity.body.items.length > 0);
  const stats = await c.call('GET', '/api/stats');
  assert.ok(stats.body.members >= 8);
});

test('register validates input and does not leak which field is taken', async () => {
  const c = client();
  const weak = await c.call('POST', '/api/auth/register', { handle: 'shorty', name: 'S', email: 'x@y.org', password: 'short', field: 'Physics' });
  assert.equal(weak.status, 400);
  const bad = await c.call('POST', '/api/auth/register', { handle: 'has space', name: 'Ok Name', email: 'x@y.org', password: 'a long passphrase 42', field: 'Physics' });
  assert.equal(bad.status, 400);
  assert.equal((await reg(c, 'ada')).status, 201);
  const dupe = await reg(client(), 'ada2', 'ada@example.org');
  assert.equal(dupe.status, 409);
  assert.match(dupe.body.error, /handle or email/);
});

test('session cookie is httpOnly and login rejects wrong passwords', async () => {
  const res = await fetch(base + '/api/auth/register', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ handle: 'grace', name: 'Grace H', email: 'grace@example.org', password: 'a long passphrase 42', field: 'Mathematics' })
  });
  assert.match(res.headers.get('set-cookie'), /HttpOnly/i);
  assert.match(res.headers.get('set-cookie'), /SameSite=Lax/i);
  const c = client();
  assert.equal((await c.call('POST', '/api/auth/login', { email: 'grace@example.org', password: 'wrong password!!' })).status, 401);
  assert.equal((await c.call('POST', '/api/auth/login', { email: 'nobody@example.org', password: 'wrong password!!' })).status, 401);
  const ok = await c.call('POST', '/api/auth/login', { email: 'grace@example.org', password: 'a long passphrase 42' });
  assert.equal(ok.status, 200);
  assert.equal((await c.call('GET', '/api/auth/me')).body.user.handle, 'grace');
});

test('writes need a session and the CSRF token', async () => {
  const anon = client();
  assert.equal((await anon.call('POST', '/api/rooms/causal-inference/messages', { body: 'hello' })).status, 401);
  const c = client();
  await reg(c, 'csrfy');
  const token = c.csrf;
  c.csrf = '';
  assert.equal((await c.call('POST', '/api/rooms/causal-inference/messages', { body: 'no token here' })).status, 403);
  c.csrf = token;
  const ok = await c.call('POST', '/api/rooms/causal-inference/messages', { kind: 'question', body: 'With the token this goes through.' });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.message.kind, 'question');
});

test('cross-site writes are blocked by origin', async () => {
  const c = client();
  await reg(c, 'origin_test');
  const r = await c.call('POST', '/api/rooms/causal-inference/messages', { body: 'from elsewhere' }, { origin: 'https://evil.example' });
  assert.equal(r.status, 403);
});

test('moderation screens abuse and link spam; HTML is stored as plain text', async () => {
  const c = client();
  await reg(c, 'modtest');
  const abuse = await c.call('POST', '/api/rooms/thesis-clinic/messages', { body: 'you are an idiot' });
  assert.equal(abuse.status, 400);
  const spam = await c.call('POST', '/api/rooms/thesis-clinic/messages', { body: 'https://a.io https://b.io https://c.io https://d.io' });
  assert.equal(spam.status, 400);
  const html = await c.call('POST', '/api/rooms/thesis-clinic/messages', { body: '<img src=x onerror=alert(1)> is a classic' });
  assert.equal(html.status, 201);
  assert.equal(html.body.message.body, '<img src=x onerror=alert(1)> is a classic');
});

test('workshop: share work, respond, vote; no self-votes or self-praise', async () => {
  const author = client();
  await reg(author, 'author1');
  const bad = await author.call('POST', '/api/papers', { title: 'Too short', abstract: 'tiny', field: 'Physics', stage: 'Idea' });
  assert.equal(bad.status, 400);
  const link = await author.call('POST', '/api/papers', { title: 'A proper working title', abstract: 'x'.repeat(100), field: 'Physics', stage: 'Idea', link: 'javascript:alert(1)' });
  assert.equal(link.status, 400);
  const created = await author.call('POST', '/api/papers', {
    title: 'Phonons in twisted graphene at low temperature', abstract: 'We study phonon modes in twisted bilayer graphene and their coupling to flat electronic bands near the magic angle, using a continuum model.',
    field: 'Physics', stage: 'Working draft', asks: 'Is the continuum model justified?', link: 'https://example.org/draft.pdf'
  });
  assert.equal(created.status, 201);
  const id = created.body.id;
  assert.equal((await author.call('POST', `/api/papers/${id}/responses`, { kind: 'praise', body: 'I really like my own paper a lot.' })).status, 400);
  assert.equal((await author.call('POST', '/api/vote', { type: 'paper', id, value: 1 })).status, 400);

  const reader = client();
  await reg(reader, 'reader1');
  const resp = await reader.call('POST', `/api/papers/${id}/responses`, { kind: 'objection', body: 'The continuum model breaks down below a few degrees of twist; you need lattice relaxation.' });
  assert.equal(resp.status, 201);
  const reply = await author.call('POST', `/api/papers/${id}/responses`, { kind: 'question', body: 'Would a relaxed lattice from LAMMPS be enough here?', parentId: resp.body.id });
  assert.equal(reply.status, 201);
  const v = await reader.call('POST', '/api/vote', { type: 'paper', id, value: 1 });
  assert.equal(v.body.score, 1);
  const again = await reader.call('POST', '/api/vote', { type: 'paper', id, value: 1 });
  assert.equal(again.body.score, 1, 'voting twice does not double count');
  const detail = await reader.call('GET', `/api/papers/${id}`);
  assert.equal(detail.body.responses.length, 2);
  assert.equal(detail.body.paper.myVote, 1);
});

test('three distinct reports hide a post until a moderator reviews it', async () => {
  const poster = client();
  await reg(poster, 'poster9');
  const m = await poster.call('POST', '/api/rooms/proofs-in-progress/messages', { body: 'A borderline post that others may object to.' });
  const id = m.body.message.id;
  for (const h of ['rep_a', 'rep_b', 'rep_c']) {
    const c = client();
    await reg(c, h);
    assert.equal((await c.call('POST', '/api/report', { type: 'message', id, reason: 'off topic' })).status, 200);
  }
  const room = await client().call('GET', '/api/rooms/proofs-in-progress');
  const msg = room.body.messages.find((x) => x.id === id);
  assert.equal(msg.hidden, true);
  assert.equal(msg.body, '');
  // A normal member cannot see the moderation queue.
  assert.equal((await poster.call('GET', '/api/mod/reports')).status, 403);
});

test('live rooms: anyone can listen, only members can speak', async () => {
  const listener = ioClient(base, { transports: ['websocket'], extraHeaders: { origin: 'http://localhost:5173' } });
  const received = new Promise((resolve) => listener.on('message', resolve));
  await new Promise((r) => listener.emit('join', 'interpretability', r));
  const denied = await new Promise((r) => listener.emit('message', { slug: 'interpretability', body: 'hi' }, r));
  assert.match(denied.error, /sign in/);

  const member = client();
  await reg(member, 'livemember');
  const speaker = ioClient(base, { transports: ['websocket'], extraHeaders: { cookie: member.cookie, origin: 'http://localhost:5173' } });
  await new Promise((r) => speaker.emit('join', 'interpretability', r));
  const sent = await new Promise((r) => speaker.emit('message', { slug: 'interpretability', kind: 'evidence', body: 'Patching head 1.3 restores 80% of copying accuracy.' }, r));
  assert.equal(sent.ok, true);
  const got = await received;
  assert.equal(got.author.handle, 'livemember');
  assert.equal(got.kind, 'evidence');
  listener.close();
  speaker.close();
});

test('sockets from other origins are refused', async () => {
  const s = ioClient(base, { transports: ['websocket'], extraHeaders: { origin: 'https://evil.example' }, reconnection: false });
  const err = await new Promise((r) => s.on('connect_error', r));
  assert.match(String(err.message), /origin/);
  s.close();
});

test('signing out stops an already open live connection from posting', async () => {
  const member = client();
  await reg(member, 'leaver');
  const s = ioClient(base, { transports: ['websocket'], extraHeaders: { cookie: member.cookie, origin: 'http://localhost:5173' } });
  await new Promise((r) => s.emit('join', 'interpretability', r));
  const send = (body) => new Promise((r) => s.emit('message', { slug: 'interpretability', kind: 'note', body }, r));
  assert.equal((await send('Still signed in here.')).ok, true);
  await member.call('POST', '/api/auth/logout');
  assert.match((await send('This should be refused.')).error, /sign in/);
  s.close();
});
