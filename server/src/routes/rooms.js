import { Router } from 'express';
import { z } from 'zod';
import { FIELDS, LIMITS, MESSAGE_KINDS } from '../../../shared/constants.js';
import { screenText } from '../../../shared/moderation.js';
import { requireUser } from '../auth.js';
import { AUTHOR_COLS, shapeMessage, audit } from '../util.js';
import { notifyAbout } from '../notify.js';

const roomSchema = z.object({
  name: z.string().trim().min(3).max(LIMITS.roomName),
  description: z.string().trim().min(10).max(LIMITS.roomDescription),
  field: z.enum(FIELDS),
  kind: z.enum(['open', 'seminar', 'reading']),
  schedule: z.string().trim().max(80).default('')
});

export const messageSchema = z.object({
  kind: z.enum(MESSAGE_KINDS).default('note'),
  body: z.string().trim().min(1).max(LIMITS.message)
});

const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'room';

export function shapeRoom(r, presence) {
  return {
    id: r.id, slug: r.slug, name: r.name, description: r.description, field: r.field, kind: r.kind, schedule: r.schedule,
    owner: { handle: r.o_handle, name: r.o_name },
    messageCount: r.message_count ?? 0, lastActivity: r.last_activity ?? r.created_at,
    online: presence ? presence(r.slug) : 0
  };
}

export function listMessages(db, roomId, { before, limit = 60, userId }) {
  const rows = db.prepare(`SELECT m.*, ${AUTHOR_COLS} FROM messages m JOIN users u ON u.id = m.user_id
    WHERE m.room_id = ? ${before ? 'AND m.id < ?' : ''} ORDER BY m.id DESC LIMIT ?`)
    .all(...[roomId, ...(before ? [before] : []), limit]);
  const votes = userId ? new Map(db.prepare("SELECT target_id, value FROM votes WHERE user_id = ? AND target_type = 'message'").all(userId).map((v) => [v.target_id, v.value])) : new Map();
  return rows.reverse().map((m) => shapeMessage(m, votes.get(m.id) || 0));
}

/** Shared by the HTTP route and the live socket so both apply the same checks. */
export function postMessage(db, { room, user, kind, body }) {
  const check = screenText(body);
  if (!check.ok) return { error: check.reason };
  const info = db.prepare('INSERT INTO messages (room_id,user_id,kind,body,created_at) VALUES (?,?,?,?,?)').run(room.id, user.id, kind, body, Date.now());
  notifyAbout(db, { actorId: user.id, type: 'message', id: Number(info.lastInsertRowid), body });
  const row = db.prepare(`SELECT m.*, ${AUTHOR_COLS} FROM messages m JOIN users u ON u.id = m.user_id WHERE m.id = ?`).get(info.lastInsertRowid);
  return { message: shapeMessage(row) };
}

export function roomRoutes({ db, presence, broadcast, writeLimiter }) {
  const r = Router();
  const ROOM_SELECT = `SELECT r.*, o.handle AS o_handle, o.name AS o_name,
      (SELECT COUNT(*) FROM messages m WHERE m.room_id = r.id AND m.hidden = 0) AS message_count,
      (SELECT MAX(created_at) FROM messages m WHERE m.room_id = r.id) AS last_activity
    FROM rooms r JOIN users o ON o.id = r.owner_id`;

  r.get('/', (req, res) => {
    const field = typeof req.query.field === 'string' && FIELDS.includes(req.query.field) ? req.query.field : null;
    const rows = db.prepare(`${ROOM_SELECT} ${field ? 'WHERE r.field = ?' : ''} ORDER BY last_activity DESC`).all(...(field ? [field] : []));
    res.json({ rooms: rows.map((x) => shapeRoom(x, presence)) });
  });

  r.get('/:slug', (req, res) => {
    const room = db.prepare(`${ROOM_SELECT} WHERE r.slug = ?`).get(String(req.params.slug));
    if (!room) return res.status(404).json({ error: 'Room not found.' });
    res.json({ room: shapeRoom(room, presence), messages: listMessages(db, room.id, { userId: req.user?.id }) });
  });

  r.get('/:slug/messages', (req, res) => {
    const room = db.prepare('SELECT id FROM rooms WHERE slug = ?').get(String(req.params.slug));
    if (!room) return res.status(404).json({ error: 'Room not found.' });
    const before = Number.parseInt(req.query.before, 10) || null;
    res.json({ messages: listMessages(db, room.id, { before, userId: req.user?.id }) });
  });

  r.post('/', requireUser, writeLimiter, (req, res) => {
    const d = roomSchema.parse(req.body);
    const check = screenText(`${d.name} ${d.description}`, { maxLinks: 1 });
    if (!check.ok) return res.status(400).json({ error: check.reason });
    const { n } = db.prepare('SELECT COUNT(*) AS n FROM rooms WHERE owner_id = ? AND created_at > ?').get(req.user.id, Date.now() - 864e5);
    if (n >= 3 && req.user.role === 'member') return res.status(429).json({ error: 'You can open up to 3 rooms a day.' });
    let slug = slugify(d.name);
    while (db.prepare('SELECT 1 FROM rooms WHERE slug = ?').get(slug)) slug = `${slugify(d.name).slice(0, 40)}-${Math.random().toString(36).slice(2, 6)}`;
    db.prepare('INSERT INTO rooms (slug,name,description,field,kind,schedule,owner_id,created_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(slug, d.name, d.description, d.field, d.kind, d.schedule, req.user.id, Date.now());
    audit(db, req.user.id, 'room.create', slug);
    res.status(201).json({ slug });
  });

  r.post('/:slug/messages', requireUser, writeLimiter, (req, res) => {
    const room = db.prepare('SELECT * FROM rooms WHERE slug = ?').get(String(req.params.slug));
    if (!room) return res.status(404).json({ error: 'Room not found.' });
    const d = messageSchema.parse(req.body);
    const out = postMessage(db, { room, user: req.user, ...d });
    if (out.error) return res.status(400).json({ error: out.error });
    broadcast(room.slug, 'message', out.message);
    res.status(201).json(out);
  });

  return r;
}
