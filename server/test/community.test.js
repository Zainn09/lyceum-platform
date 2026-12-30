import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io } from 'socket.io-client';
import { startApp, client, reg, ORIGIN } from './helpers.js';
import { openDb } from '../src/db.js';

let ctx, admin, ann, ben;
const PAPER = { title: 'A draft about 100% certain things', abstract: 'We examine how confident claims survive careful reading, using a small set of drafts and the comments that readers left on them.', field: 'Physics', stage: 'Idea' };
const room = '/api/rooms/thesis-clinic';
before(async () => {
  ctx = await startApp();
  [admin, ann, ben] = [client(ctx.base), client(ctx.base), client(ctx.base)];
  await reg(admin, 'boss');
  await reg(ann, 'ann');
  await reg(ben, 'ben');
});
after(() => ctx.stop());

const say = async (c, body, kind = 'note') => (await c.call('POST', `${room}/messages`, { kind, body })).body.message;
const inRoom = async (id) => (await client(ctx.base).call('GET', room)).body.messages.find((m) => m.id === id);

test('members edit and delete only their own posts, and listeners see it live', async () => {
  const m = await say(ann, 'A first version of this thought.');
  const s = io(ctx.base, { transports: ['websocket'], extraHeaders: { origin: ORIGIN } });
  await new Promise((r) => s.emit('join', 'thesis-clinic', r));
  const updated = new Promise((r) => s.once('updated', r));
  assert.equal((await ben.call('PATCH', `/api/posts/message/${m.id}`, { body: 'Hijacked.' })).status, 403);
  assert.equal((await ann.call('PATCH', `/api/posts/message/${m.id}`, { body: 'you are an idiot' })).status, 400);
  assert.equal((await ann.call('PATCH', `/api/posts/message/${m.id}`, { body: 'A second version.' })).status, 200);
  const live = await updated;
  assert.equal(live.body, 'A second version.');
  assert.equal('myVote' in live, false);
  assert.ok((await inRoom(m.id)).editedAt);
  assert.equal((await ben.call('DELETE', `/api/posts/message/${m.id}`)).status, 403);
  assert.equal((await ann.call('DELETE', `/api/posts/message/${m.id}`)).status, 200);
  const gone = await inRoom(m.id);
  assert.equal(gone.deleted, true);
  assert.equal(gone.body, '');
  assert.equal((await admin.call('POST', '/api/mod/hide', { type: 'message', id: m.id, hidden: false })).status, 404);
  s.close();
});

test('questions are closed by the asker or a moderator, not by others', async () => {
  const q = await say(ann, 'Which test should I run?', 'question');
  assert.equal((await ben.call('POST', `/api/messages/${q.id}/resolve`, { resolved: true })).status, 403);
  assert.equal((await ann.call('POST', `/api/messages/${q.id}/resolve`, { resolved: true })).body.message.resolved, true);
  assert.equal((await admin.call('POST', `/api/messages/${q.id}/resolve`, { resolved: false })).body.message.resolved, false);
});

test('workshop: notifications, editing, reading list, reputation and withdrawal', async () => {
  const { id } = (await ann.call('POST', '/api/papers', PAPER)).body;
  const r = (await ben.call('POST', `/api/papers/${id}/responses`, { kind: 'objection', body: 'The sample is small, and @ann knows it.' })).body;
  let inbox = (await ann.call('GET', '/api/notifications')).body.items;
  assert.deepEqual(inbox.map((n) => n.kind), ['response'], 'one post makes one notification');
  assert.equal((await ann.call('GET', '/api/notifications/count')).body.unread, 1);
  await ann.call('POST', '/api/notifications/read', { upTo: inbox[0].id });
  assert.equal((await ann.call('GET', '/api/notifications/count')).body.unread, 0);
  await ann.call('POST', `/api/papers/${id}/responses`, { kind: 'question', body: 'How large a sample would convince you?', parentId: r.id });
  assert.equal((await ben.call('GET', '/api/notifications')).body.items[0].kind, 'reply');

  assert.equal((await ben.call('PATCH', `/api/papers/${id}`, PAPER)).status, 403);
  assert.equal((await ann.call('PATCH', `/api/papers/${id}`, { ...PAPER, stage: 'Proposal' })).status, 200);
  assert.equal((await ben.call('POST', `/api/papers/${id}/save`, { saved: true })).body.saved, true);
  assert.equal((await ben.call('GET', `/api/papers/${id}`)).body.paper.saved, true);
  assert.equal((await ben.call('GET', '/api/papers/saved')).body.papers[0].stage, 'Proposal');

  const rep = async () => (await ben.call('GET', '/api/users/ben')).body.user.reputation;
  assert.equal(await rep(), 2);
  await ben.call('DELETE', `/api/posts/response/${r.id}`);
  assert.equal(await rep(), 0);
  assert.equal((await ann.call('GET', '/api/notifications')).body.items.length, 0, 'removed posts leave the inbox');

  await ann.call('DELETE', `/api/posts/paper/${id}`);
  assert.equal((await ben.call('GET', `/api/papers/${id}`)).status, 404);
  assert.equal((await ben.call('GET', '/api/papers/saved')).body.papers.length, 0);
});

test('mentions notify, without telling people about themselves', async () => {
  await say(ben, 'Over to you, @Ann and @ben (mail me at x@boss.org).');
  assert.equal((await ann.call('GET', '/api/notifications')).body.items[0].kind, 'mention');
  assert.ok(!(await ben.call('GET', '/api/notifications')).body.items.some((n) => n.kind === 'mention'));
  assert.equal((await admin.call('GET', '/api/notifications')).body.items.length, 0);
});

test('search treats wildcards as plain text', async () => {
  const { id } = (await ann.call('POST', '/api/papers', PAPER)).body;
  const find = async (q) => (await client(ctx.base).call('GET', `/api/search?q=${encodeURIComponent(q)}`)).body;
  assert.deepEqual((await find('100%')).papers.map((p) => p.id), [id]);
  assert.equal((await find('%%')).papers.length, 0);
  assert.equal((await find('thesis clinic')).rooms[0].slug, 'thesis-clinic');
  const people = (await find('ann')).people;
  assert.ok(people.some((p) => p.handle === 'ann'));
  assert.ok(people.every((p) => !('email' in p)));
});

test('admins appoint moderators, who can review reports but not manage accounts', async () => {
  assert.equal((await ann.call('POST', '/api/mod/role', { handle: 'ann', role: 'moderator' })).status, 403);
  assert.equal((await admin.call('POST', '/api/mod/role', { handle: 'ann', role: 'moderator' })).status, 200);
  const m = await say(ben, 'Something a reader might report.');
  await ann.call('POST', '/api/report', { type: 'message', id: m.id, reason: 'Off topic' });
  const item = (await ann.call('GET', '/api/mod/reports')).body.items.find((x) => x.id === m.id);
  assert.equal(item.author.handle, 'ben');
  assert.equal(item.link, '/rooms/thesis-clinic');
  assert.equal((await ann.call('POST', '/api/mod/hide', { type: 'message', id: m.id, hidden: true })).status, 200);
  assert.equal((await inRoom(m.id)).hidden, true);
  assert.equal((await ben.call('DELETE', `/api/posts/message/${m.id}`)).status, 409, 'hidden posts stay for review');
  assert.equal((await ann.call('POST', '/api/mod/ban', { handle: 'ben', banned: true })).status, 403);
  assert.equal((await admin.call('GET', '/api/mod/team')).body.team.length, 2);
});

test('databases from the first release gain the new columns and keep their data', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lyceum-'));
  const file = join(dir, 'old.db');
  const old = new DatabaseSync(file);
  old.exec("CREATE TABLE messages (id INTEGER PRIMARY KEY, room_id INTEGER, user_id INTEGER, kind TEXT, body TEXT, score INTEGER, hidden INTEGER, created_at INTEGER); INSERT INTO messages (id, body) VALUES (1, 'kept')");
  old.close();
  for (let i = 0; i < 2; i++) {
    const db = openDb(file);
    const row = db.prepare('SELECT body, deleted, resolved FROM messages').get();
    assert.deepEqual({ ...row }, { body: 'kept', deleted: 0, resolved: 0 });
    db.close();
  }
  rmSync(dir, { recursive: true });
});
