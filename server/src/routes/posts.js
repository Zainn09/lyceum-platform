import { Router } from 'express';
import { z } from 'zod';
import { LIMITS } from '../../../shared/constants.js';
import { screenText } from '../../../shared/moderation.js';
import { requireUser } from '../auth.js';
import { AUTHOR_COLS, author, audit, shapeMessage, likePattern } from '../util.js';
import { tx } from '../db.js';

const TABLE = { message: 'messages', paper: 'papers', response: 'responses' };
const target = { id: z.coerce.number().int().positive() };
const editSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('message'), ...target, body: z.string().trim().min(1).max(LIMITS.message) }),
  z.object({ type: z.literal('response'), ...target, body: z.string().trim().min(20, 'Say a little more, so the author can act on it.').max(LIMITS.response) })
]);
const removeSchema = z.object({ type: z.enum(['message', 'paper', 'response']), ...target });

/** What members can do with their own posts, plus search, notifications and the reading list. */
export function postRoutes({ db, writeLimiter, broadcast }) {
  const r = Router();

  const broadcastMessage = (id) => {
    const row = db.prepare(`SELECT m.*, r.slug, ${AUTHOR_COLS} FROM messages m JOIN rooms r ON r.id = m.room_id JOIN users u ON u.id = m.user_id WHERE m.id = ?`).get(id);
    // myVote belongs to each viewer, so it is left out of what everyone receives.
    const { myVote, ...message } = shapeMessage(row);
    broadcast(row.slug, 'updated', message);
    return message;
  };

  /** The caller's own, still visible post; otherwise answers the request and returns null. */
  const ownPost = (req, res, type, id) => {
    const row = db.prepare(`SELECT * FROM ${TABLE[type]} WHERE id = ?`).get(id);
    if (!row || row.deleted) { res.status(404).json({ error: 'Not found.' }); return null; }
    if (row.user_id !== req.user.id) { res.status(403).json({ error: 'You can only change your own posts.' }); return null; }
    if (row.hidden) { res.status(409).json({ error: 'This post is under review, so it can\u2019t be changed right now.' }); return null; }
    return row;
  };

  r.patch('/posts/:type/:id', requireUser, writeLimiter, (req, res) => {
    const d = editSchema.parse({ ...req.body, type: req.params.type, id: req.params.id });
    if (!ownPost(req, res, d.type, d.id)) return;
    const check = screenText(d.body);
    if (!check.ok) return res.status(400).json({ error: check.reason });
    db.prepare(`UPDATE ${TABLE[d.type]} SET body = ?, edited_at = ? WHERE id = ?`).run(d.body, Date.now(), d.id);
    res.json({ ok: true, ...(d.type === 'message' && { message: broadcastMessage(d.id) }) });
  });

  r.delete('/posts/:type/:id', requireUser, writeLimiter, (req, res) => {
    const { type, id } = removeSchema.parse(req.params);
    const row = ownPost(req, res, type, id);
    if (!row) return;
    tx(db, () => {
      // Marked hidden as well, so every public list already leaves it out. Replies by others stay.
      db.prepare(`UPDATE ${TABLE[type]} SET deleted = 1, hidden = 1 WHERE id = ?`).run(id);
      db.prepare(type === 'paper' ? "UPDATE papers SET title = '', abstract = '', asks = '', link = '' WHERE id = ?" : `UPDATE ${TABLE[type]} SET body = '' WHERE id = ?`).run(id);
      db.prepare('UPDATE reports SET resolved = 1 WHERE target_type = ? AND target_id = ?').run(type, id);
      // Responding to others earns 2 points; removing the response gives them back.
      if (type === 'response' && db.prepare('SELECT user_id FROM papers WHERE id = ?').get(row.paper_id).user_id !== row.user_id) {
        db.prepare('UPDATE users SET reputation = MAX(0, reputation - 2) WHERE id = ?').run(row.user_id);
      }
      audit(db, req.user.id, 'post.delete', `${type}:${id}`);
    });
    if (type === 'message') broadcastMessage(id);
    res.json({ ok: true });
  });

  // A question can be closed by whoever asked it, the room's host or a moderator.
  r.post('/messages/:id/resolve', requireUser, writeLimiter, (req, res) => {
    const { id, resolved } = z.object({ ...target, resolved: z.boolean() }).parse({ id: req.params.id, resolved: req.body?.resolved });
    const m = db.prepare('SELECT m.user_id, m.kind, m.hidden, r.owner_id FROM messages m JOIN rooms r ON r.id = m.room_id WHERE m.id = ?').get(id);
    if (!m || m.hidden || m.kind !== 'question') return res.status(404).json({ error: 'Not found.' });
    if (![m.user_id, m.owner_id].includes(req.user.id) && req.user.role === 'member') return res.status(403).json({ error: 'Only the person who asked or the host can do that.' });
    db.prepare('UPDATE messages SET resolved = ? WHERE id = ?').run(resolved ? 1 : 0, id);
    res.json({ message: broadcastMessage(id) });
  });

  r.get('/notifications', requireUser, (req, res) => {
    const rows = db.prepare(`SELECT n.*, ${AUTHOR_COLS},
        COALESCE(x.body, m.body) AS body, COALESCE(x.hidden, m.hidden) AS gone,
        p.id AS paper_id, p.title AS paper_title, p.hidden AS paper_gone, rm.slug, rm.name AS room_name
      FROM notifications n JOIN users u ON u.id = n.actor_id
      LEFT JOIN responses x ON n.source_type = 'response' AND x.id = n.source_id
      LEFT JOIN papers p ON p.id = x.paper_id
      LEFT JOIN messages m ON n.source_type = 'message' AND m.id = n.source_id
      LEFT JOIN rooms rm ON rm.id = m.room_id
      WHERE n.user_id = ? ORDER BY n.id DESC LIMIT 60`).all(req.user.id);
    res.json({
      items: rows.filter((x) => !x.gone && !x.paper_gone).map((x) => ({
        id: x.id, kind: x.kind, read: !!x.read, createdAt: x.created_at, author: author(x), body: x.body.slice(0, 220),
        ref: x.source_type === 'message' ? { type: 'room', id: x.slug, title: x.room_name } : { type: 'paper', id: x.paper_id, title: x.paper_title }
      }))
    });
  });

  r.get('/notifications/count', requireUser, (req, res) => {
    const { n } = db.prepare(`SELECT COUNT(*) AS n FROM notifications n
      LEFT JOIN responses x ON n.source_type = 'response' AND x.id = n.source_id LEFT JOIN papers p ON p.id = x.paper_id
      LEFT JOIN messages m ON n.source_type = 'message' AND m.id = n.source_id
      WHERE n.user_id = ? AND n.read = 0 AND COALESCE(x.hidden, m.hidden) = 0 AND COALESCE(p.hidden, 0) = 0`).get(req.user.id);
    res.json({ unread: n });
  });

  r.post('/notifications/read', requireUser, (req, res) => {
    // Only up to what the reader has seen, so one that arrives meanwhile stays unread.
    const { upTo } = z.object({ upTo: z.number().int().nonnegative() }).parse(req.body);
    db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ? AND id <= ?').run(req.user.id, upTo);
    res.json({ ok: true });
  });

  r.get('/search', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    if (q.length < 2) return res.json({ papers: [], rooms: [], people: [] });
    const like = likePattern(q);
    res.json({
      papers: db.prepare(`SELECT id, title, field, stage FROM papers WHERE hidden = 0 AND (title LIKE @q ESCAPE '\\' OR abstract LIKE @q ESCAPE '\\')
        ORDER BY title LIKE @q ESCAPE '\\' DESC, score DESC LIMIT 12`).all({ q: like }),
      rooms: db.prepare(`SELECT slug, name, field, description FROM rooms WHERE name LIKE @q ESCAPE '\\' OR description LIKE @q ESCAPE '\\'
        ORDER BY name LIKE @q ESCAPE '\\' DESC LIMIT 12`).all({ q: like }),
      people: db.prepare(`SELECT handle, name, field, institution FROM users WHERE banned = 0 AND (name LIKE @q ESCAPE '\\' OR handle LIKE @q ESCAPE '\\')
        ORDER BY reputation DESC LIMIT 12`).all({ q: like })
    });
  });

  return r;
}
