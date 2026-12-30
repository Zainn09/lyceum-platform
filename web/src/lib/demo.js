// In-browser stand-in for the API, used only by the demo build so the
// published preview works with no server. It mirrors the real routes and
// rules closely enough to try every screen. Data stays in this browser.
import { SEED_USERS, SEED_ROOMS, SEED_MESSAGES, SEED_PAPERS } from '../../../shared/seed.js';
import { screenText } from '../../../shared/moderation.js';
import { HIDE_SCORE, AUTO_HIDE_REPORTS } from '../../../shared/constants.js';

const KEY = 'lyceum-demo-v1';
const MIN = 60_000;

function freshState() {
  const now = Date.now();
  let id = 1;
  const users = SEED_USERS.map((u) => ({ id: id++, ...u, verified_academic: u.verified, role: 'member', created_at: now - 90 * 864e5, email: `${u.handle}@sample.invalid` }));
  const uid = Object.fromEntries(users.map((u) => [u.handle, u.id]));
  const rooms = SEED_ROOMS.map((r, i) => ({ id: i + 1, ...r, schedule: r.schedule || '', owner_id: uid[r.owner], created_at: now - 30 * 864e5 }));
  const rid = Object.fromEntries(rooms.map((r) => [r.slug, r.id]));
  const messages = SEED_MESSAGES.map(([slug, h, kind, body, ago], i) => ({ id: i + 1, room_id: rid[slug], user_id: uid[h], kind, body, score: 0, hidden: 0, created_at: now - ago * MIN }));
  const papers = [];
  const responses = [];
  SEED_PAPERS.forEach((p, i) => {
    papers.push({ id: i + 1, user_id: uid[p.author], title: p.title, abstract: p.abstract, field: p.field, stage: p.stage, asks: p.asks, link: p.link, score: 4 + p.responses.length * 3, hidden: 0, created_at: now - p.minutesAgo * MIN });
    for (const [h, kind, body, ago, score] of p.responses) responses.push({ id: responses.length + 1, paper_id: i + 1, user_id: uid[h], parent_id: null, kind, body, score, hidden: 0, created_at: now - ago * MIN });
  });
  return { users, rooms, messages, papers, responses, votes: {}, reports: {}, saved: {}, notes: [], session: null };
}

const load = () => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    // Previews saved before these features existed don't have the lists yet.
    if (s?.users) return { ...s, saved: s.saved || {}, notes: s.notes || [] };
  } catch { /* fall through */ }
  return freshState();
};

// Simulated colleagues answer in the live rooms so the demo feels inhabited.
const REPLIES = {
  question: [
    ['mei', 'evidence', 'Good question. In my experience the answer depends on how you define the baseline. Can you say what you are comparing against?'],
    ['jonah', 'question', 'Before we answer, what would change your mind? If we know that, we know what evidence to look for.'],
    ['amara', 'suggestion', 'Write the question as a testable claim first. Half the time the answer falls out of the rewrite.']
  ],
  objection: [
    ['elias', 'question', 'Fair objection. Is it fatal, or does it only narrow the claim? Those need very different fixes.'],
    ['sana', 'evidence', 'I have seen this exact issue sink a defence. The committee asked for a robustness check on precisely this point.']
  ],
  evidence: [
    ['rafael', 'question', 'Is that result replicated anywhere, or one dataset? Worth saying in the thread so others can weigh it.'],
    ['theo', 'note', 'Saving this. It is the clearest summary of the evidence I have seen in a while.']
  ],
  suggestion: [
    ['noor', 'note', 'Trying this on my chapter tonight. I will report back here.'],
    ['mei', 'suggestion', 'Plus one. And add a small diagram; readers forgive a lot when they can see the structure.']
  ],
  note: [
    ['jonah', 'question', 'Interesting. What led you to this? I would like to understand the motivation before I respond.'],
    ['amara', 'note', 'Welcome to the room. Tag your next post as a Question or Objection and people will know how to answer.']
  ]
};

export function createDemo() {
  let s = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };
  const listeners = new Map(); // slug -> Set(handlers)
  const ok = (body, status = 200) => ({ status, body });
  const fail = (status, error) => ({ status, body: { error } });
  const me = () => s.users.find((u) => u.id === s.session) || null;
  const pub = (u, self) => u && ({ id: u.id, handle: u.handle, name: u.name, field: u.field, institution: u.institution, bio: u.bio, verified: !!u.verified_academic, reputation: u.reputation, joinedAt: u.created_at, ...(self && { role: u.role }) });
  const auth = (u) => u && ({ handle: u.handle, name: u.name, field: u.field, verified: !!u.verified_academic, reputation: u.reputation });
  const user = (id) => s.users.find((u) => u.id === id);
  const vote = (t, id) => (s.session ? s.votes[`${s.session}:${t}:${id}`] || 0 : 0);
  const shapeMsg = (m) => ({ id: m.id, roomId: m.room_id, kind: m.kind, body: m.hidden ? '' : m.body, score: m.score, hidden: !!m.hidden, deleted: !!m.deleted, resolved: !!m.resolved, editedAt: m.edited_at || null, collapsed: m.score <= HIDE_SCORE, createdAt: m.created_at, author: auth(user(m.user_id)), myVote: vote('message', m.id) });
  const shapeRoom = (r) => {
    const ms = s.messages.filter((m) => m.room_id === r.id);
    const o = user(r.owner_id);
    return { id: r.id, slug: r.slug, name: r.name, description: r.description, field: r.field, kind: r.kind, schedule: r.schedule, owner: { handle: o.handle, name: o.name }, messageCount: ms.length, lastActivity: Math.max(r.created_at, ...ms.map((m) => m.created_at)), online: 3 + ((r.id * 7) % 9) };
  };
  const shapePaper = (p) => ({ id: p.id, title: p.title, abstract: p.abstract, field: p.field, stage: p.stage, asks: p.asks, link: p.link, score: p.score, hidden: !!p.hidden, createdAt: p.created_at, editedAt: p.edited_at || null, saved: !!s.saved[`${s.session}:${p.id}`], author: auth(user(p.user_id)), responseCount: s.responses.filter((x) => x.paper_id === p.id && !x.hidden).length, myVote: vote('paper', p.id) });
  const nextId = (arr) => arr.reduce((a, x) => Math.max(a, x.id), 0) + 1;
  const emit = (slug, ev, data) => (listeners.get(slug) || new Set()).forEach((h) => h[ev]?.(data));

  function addMessage(room, u, kind, body) {
    const m = { id: nextId(s.messages), room_id: room.id, user_id: u.id, kind, body, score: 0, hidden: 0, created_at: Date.now() };
    s.messages.push(m);
    save();
    const shaped = shapeMsg(m);
    emit(room.slug, 'onMessage', shaped);
    return shaped;
  }

  function scheduleReply(room, kind) {
    const options = (REPLIES[kind] || REPLIES.note).filter(([h]) => h !== me()?.handle);
    const [h, k, body] = options[Math.floor(Math.random() * options.length)];
    const u = s.users.find((x) => x.handle === h);
    setTimeout(() => emit(room.slug, 'onTyping', { slug: room.slug, handle: u.handle, name: u.name }), 1200);
    const asker = me();
    setTimeout(() => {
      addMessage(room, u, k, `@${asker.handle} ${body}`);
      s.notes.push({ id: nextId(s.notes), user_id: asker.id, actor_id: u.id, kind: 'mention', read: false, createdAt: Date.now(), body, ref: { type: 'room', id: room.slug, title: room.name } });
      save();
    }, 3600 + Math.random() * 1800);
  }

  async function handle(method, rawPath, body = {}) {
    await new Promise((r) => setTimeout(r, 120 + Math.random() * 160));
    const url = new URL(rawPath, 'https://demo.local');
    const p = url.pathname;
    const q = url.searchParams;
    const u = me();
    const need = () => (u ? null : fail(401, 'Please sign in to take part.'));
    let m;

    if (p === '/api/auth/me' && method === 'GET') return ok({ user: pub(u, true), csrf: u ? 'demo' : null });
    if (p === '/api/auth/register') {
      const handle = String(body.handle || '').trim();
      if (!/^[a-zA-Z0-9_]{3,24}$/.test(handle)) return fail(400, 'handle: Use 3 to 24 letters, numbers or underscores.');
      if (String(body.name || '').trim().length < 2) return fail(400, 'name: Please add your name.');
      if (!/^\S+@\S+\.\S+$/.test(String(body.email || ''))) return fail(400, 'email: Please enter a valid email.');
      if (String(body.password || '').length < 10) return fail(400, 'password: Use at least 10 characters.');
      if (s.users.some((x) => x.handle.toLowerCase() === handle.toLowerCase() || x.email === body.email.toLowerCase())) return fail(409, 'That handle or email is already in use.');
      const nu = { id: nextId(s.users), handle, name: body.name.trim(), email: body.email.toLowerCase(), field: body.field, institution: body.institution || '', bio: '', verified_academic: 0, reputation: 0, role: 'member', created_at: Date.now() };
      s.users.push(nu);
      s.session = nu.id;
      save();
      return ok({ user: pub(nu, true), csrf: 'demo', notice: 'Demo mode: accounts live only in this browser, and no password is sent anywhere.' }, 201);
    }
    if (p === '/api/auth/login') {
      const found = s.users.find((x) => x.email === String(body.email || '').toLowerCase() && !x.email.endsWith('@sample.invalid'));
      if (!found) return fail(401, 'That email and password don\u2019t match. (Demo: create an account first.)');
      s.session = found.id;
      save();
      return ok({ user: pub(found, true), csrf: 'demo' });
    }
    if (p === '/api/auth/logout') { s.session = null; save(); return ok({ ok: true }); }
    if (p === '/api/auth/me' && method === 'PATCH') {
      if (need()) return need();
      Object.assign(u, { name: body.name, field: body.field, institution: body.institution, bio: String(body.bio || '').slice(0, 400) });
      save();
      return ok({ user: pub(u, true) });
    }
    if (p === '/api/stats') return ok({ members: s.users.length + 1204, rooms: s.rooms.length, papers: s.papers.length, contributions: s.messages.length + s.responses.length + 8630 });
    if (p === '/api/activity') {
      const items = [
        ...s.responses.filter((x) => !x.hidden && !s.papers.find((pp) => pp.id === x.paper_id).hidden).map((x) => ({ type: 'response', id: x.id, kind: x.kind, body: x.body.slice(0, 220), createdAt: x.created_at, ref: { id: x.paper_id, title: s.papers.find((pp) => pp.id === x.paper_id).title }, author: auth(user(x.user_id)) })),
        ...s.messages.filter((x) => !x.hidden).map((x) => { const r = s.rooms.find((rr) => rr.id === x.room_id); return { type: 'message', id: x.id, kind: x.kind, body: x.body.slice(0, 220), createdAt: x.created_at, ref: { id: r.slug, title: r.name }, author: auth(user(x.user_id)) }; })
      ].sort((a, b) => b.createdAt - a.createdAt).slice(0, 12);
      return ok({ items });
    }
    if (p === '/api/rooms' && method === 'GET') {
      const f = q.get('field');
      return ok({ rooms: s.rooms.filter((r) => !f || r.field === f).map(shapeRoom).sort((a, b) => b.lastActivity - a.lastActivity) });
    }
    if (p === '/api/rooms' && method === 'POST') {
      if (need()) return need();
      if (String(body.name || '').trim().length < 3) return fail(400, 'name: Give the room a name.');
      if (String(body.description || '').trim().length < 10) return fail(400, 'description: Say what the room is for.');
      const slug = body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + (s.rooms.some((r) => r.slug.startsWith(body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'))) ? '-' + Math.random().toString(36).slice(2, 5) : '');
      s.rooms.push({ id: nextId(s.rooms), slug, name: body.name.trim(), description: body.description.trim(), field: body.field, kind: body.kind, schedule: body.schedule || '', owner_id: u.id, created_at: Date.now() });
      save();
      return ok({ slug }, 201);
    }
    if ((m = p.match(/^\/api\/rooms\/([^/]+)$/))) {
      const r = s.rooms.find((x) => x.slug === decodeURIComponent(m[1]));
      if (!r) return fail(404, 'Room not found.');
      return ok({ room: shapeRoom(r), messages: s.messages.filter((x) => x.room_id === r.id).slice(-60).map(shapeMsg) });
    }
    if ((m = p.match(/^\/api\/rooms\/([^/]+)\/messages$/)) && method === 'GET') return ok({ messages: [] });
    if (p === '/api/papers' && method === 'GET') {
      let list = s.papers.filter((x) => !x.hidden).map(shapePaper);
      const f = q.get('field');
      const text = (q.get('q') || '').toLowerCase();
      if (f) list = list.filter((x) => x.field === f);
      if (text) list = list.filter((x) => (x.title + x.abstract).toLowerCase().includes(text));
      const sort = q.get('sort');
      list.sort(sort === 'top' ? (a, b) => b.score - a.score : sort === 'needs-readers' ? (a, b) => a.responseCount - b.responseCount : (a, b) => b.createdAt - a.createdAt);
      return ok({ papers: list });
    }
    if (p === '/api/papers' && method === 'POST') {
      if (need()) return need();
      if (String(body.title || '').trim().length < 8) return fail(400, 'title: Use a descriptive title.');
      if (String(body.abstract || '').trim().length < 80) return fail(400, 'abstract: Give readers at least a few sentences.');
      if (body.link && !/^https:\/\//.test(body.link)) return fail(400, 'link: Links must start with https://');
      const check = screenText(`${body.title}\n${body.abstract}`);
      if (!check.ok) return fail(400, check.reason);
      const id = nextId(s.papers);
      s.papers.push({ id, user_id: u.id, title: body.title.trim(), abstract: body.abstract.trim(), field: body.field, stage: body.stage, asks: body.asks || '', link: body.link || '', score: 0, hidden: 0, created_at: Date.now() });
      save();
      return ok({ id }, 201);
    }
    if (p === '/api/papers/saved') {
      if (need()) return need();
      return ok({ papers: s.papers.filter((x) => !x.hidden && s.saved[`${u.id}:${x.id}`]).map(shapePaper) });
    }
    if ((m = p.match(/^\/api\/papers\/(\d+)\/save$/))) {
      if (need()) return need();
      s.saved[`${u.id}:${m[1]}`] = body.saved;
      save();
      return ok({ saved: body.saved });
    }
    if ((m = p.match(/^\/api\/posts\/(message|response|paper)\/(\d+)$/))) {
      if (need()) return need();
      const t = { message: s.messages, response: s.responses, paper: s.papers }[m[1]].find((x) => x.id === Number(m[2]));
      if (!t || t.hidden) return fail(404, 'Not found.');
      if (t.user_id !== u.id) return fail(403, 'You can only change your own posts.');
      if (method === 'DELETE') Object.assign(t, { deleted: 1, hidden: 1, body: '' });
      else {
        const check = screenText(body.body);
        if (!check.ok) return fail(400, check.reason);
        Object.assign(t, { body: body.body.trim(), edited_at: Date.now() });
      }
      save();
      return ok({ ok: true });
    }
    if ((m = p.match(/^\/api\/messages\/(\d+)\/resolve$/))) {
      if (need()) return need();
      const t = s.messages.find((x) => x.id === Number(m[1]));
      t.resolved = body.resolved;
      save();
      return ok({ message: shapeMsg(t) });
    }
    if (p.startsWith('/api/notifications')) {
      if (need()) return need();
      const mine = s.notes.filter((n) => n.user_id === u.id);
      if (p.endsWith('/count')) return ok({ unread: mine.filter((n) => !n.read).length });
      if (p.endsWith('/read')) { mine.forEach((n) => { if (n.id <= body.upTo) n.read = true; }); save(); return ok({ ok: true }); }
      return ok({ items: mine.slice().reverse().map((n) => ({ ...n, author: auth(user(n.actor_id)) })) });
    }
    if (p === '/api/search') {
      const text = (q.get('q') || '').trim().toLowerCase();
      if (text.length < 2) return ok({ papers: [], rooms: [], people: [] });
      const has = (...parts) => parts.some((x) => x.toLowerCase().includes(text));
      return ok({ papers: s.papers.filter((x) => !x.hidden && has(x.title, x.abstract)).slice(0, 12), rooms: s.rooms.filter((x) => has(x.name, x.description)).slice(0, 12), people: s.users.filter((x) => has(x.name, x.handle)).slice(0, 12).map((x) => auth(x)) });
    }
    if ((m = p.match(/^\/api\/papers\/(\d+)$/))) {
      const pp = s.papers.find((x) => x.id === Number(m[1]));
      if (!pp || pp.hidden) return fail(404, 'This work isn\u2019t available.');
      if (method === 'PATCH') {
        if (need()) return need();
        if (pp.user_id !== u.id) return fail(403, 'You can only change your own work.');
        if (String(body.title || '').trim().length < 8) return fail(400, 'title: Use a descriptive title.');
        if (String(body.abstract || '').trim().length < 80) return fail(400, 'abstract: Give readers at least a few sentences.');
        if (body.link && !/^https:\/\//.test(body.link)) return fail(400, 'link: Links must start with https://');
        const check = screenText(`${body.title}\n${body.abstract}\n${body.asks}`);
        if (!check.ok) return fail(400, check.reason);
        Object.assign(pp, { title: body.title.trim(), abstract: body.abstract.trim(), field: body.field, stage: body.stage, asks: body.asks || '', link: body.link || '', edited_at: Date.now() });
        save();
        return ok({ id: pp.id });
      }
      const responses = s.responses.filter((x) => x.paper_id === pp.id).sort((a, b) => a.created_at - b.created_at)
        .map((x) => ({ id: x.id, parentId: x.parent_id, kind: x.kind, body: x.hidden ? '' : x.body, score: x.score, hidden: !!x.hidden, deleted: !!x.deleted, editedAt: x.edited_at || null, collapsed: x.score <= HIDE_SCORE, createdAt: x.created_at, author: auth(user(x.user_id)), myVote: vote('response', x.id) }));
      return ok({ paper: shapePaper(pp), responses });
    }
    if ((m = p.match(/^\/api\/papers\/(\d+)\/responses$/))) {
      if (need()) return need();
      const pp = s.papers.find((x) => x.id === Number(m[1]));
      if (String(body.body || '').trim().length < 20) return fail(400, 'body: Say a little more, so the author can act on it.');
      if (body.kind === 'praise' && pp.user_id === u.id) return fail(400, 'Praise is for other people\u2019s work.');
      const check = screenText(body.body);
      if (!check.ok) return fail(400, check.reason);
      const id = nextId(s.responses);
      s.responses.push({ id, paper_id: pp.id, user_id: u.id, parent_id: body.parentId || null, kind: body.kind, body: body.body.trim(), score: 0, hidden: 0, created_at: Date.now() });
      if (pp.user_id !== u.id) u.reputation += 2;
      save();
      return ok({ id }, 201);
    }
    if (p === '/api/vote') {
      if (need()) return need();
      const table = { message: s.messages, paper: s.papers, response: s.responses }[body.type];
      const t = table?.find((x) => x.id === body.id);
      if (!t) return fail(404, 'Not found.');
      if (t.user_id === u.id) return fail(400, 'You can\u2019t vote on your own post.');
      const k = `${u.id}:${body.type}:${body.id}`;
      const prev = s.votes[k] || 0;
      s.votes[k] = body.value;
      t.score += body.value - prev;
      save();
      return ok({ score: t.score, myVote: body.value });
    }
    if (p === '/api/report') {
      if (need()) return need();
      const k = `${body.type}:${body.id}`;
      s.reports[k] = [...new Set([...(s.reports[k] || []), u.id])];
      if (s.reports[k].length >= AUTO_HIDE_REPORTS) {
        const table = { message: s.messages, paper: s.papers, response: s.responses }[body.type];
        const t = table.find((x) => x.id === body.id);
        if (t) t.hidden = 1;
      }
      save();
      return ok({ ok: true, message: 'Thanks. A moderator will take a look.' });
    }
    if ((m = p.match(/^\/api\/users\/([^/]+)$/))) {
      const x = s.users.find((uu) => uu.handle.toLowerCase() === decodeURIComponent(m[1]).toLowerCase());
      if (!x) return fail(404, 'No one by that handle.');
      return ok({
        user: pub(x),
        papers: s.papers.filter((pp) => pp.user_id === x.id && !pp.hidden).map((pp) => ({ id: pp.id, title: pp.title, field: pp.field, stage: pp.stage, score: pp.score, createdAt: pp.created_at })),
        counts: { responses: s.responses.filter((r) => r.user_id === x.id).length, messages: s.messages.filter((r) => r.user_id === x.id).length, rooms: s.rooms.filter((r) => r.owner_id === x.id).length }
      });
    }
    if (p.startsWith('/api/mod')) return fail(403, 'Not allowed.');
    return fail(404, 'Not found.');
  }

  function connectRoom(slug, handlers) {
    if (!listeners.has(slug)) listeners.set(slug, new Set());
    listeners.get(slug).add(handlers);
    const room = s.rooms.find((r) => r.slug === slug);
    const people = s.users.filter((u) => u.field === room?.field || u.handle === user(room?.owner_id)?.handle).slice(0, 4);
    const extra = s.users.filter((u) => !people.includes(u)).slice(0, 2);
    const members = [...people, ...extra, ...(me() ? [me()] : [])].map((u) => ({ handle: u.handle, name: u.name, field: u.field }));
    setTimeout(() => { handlers.onStatus?.('live'); handlers.onPresence?.({ slug, members, listeners: 7 + (room?.id || 1) * 3 }); }, 200);
    return {
      async send(kind, body) {
        const u = me();
        if (!u) return { error: 'Please sign in to take part.' };
        const check = screenText(body);
        if (!check.ok) return { error: check.reason };
        const message = addMessage(room, u, kind, body.trim());
        scheduleReply(room, kind);
        return { ok: true, message };
      },
      typing() {},
      close() { listeners.get(slug)?.delete(handlers); }
    };
  }

  return { handle, connectRoom, reset: () => { s = freshState(); save(); } };
}
