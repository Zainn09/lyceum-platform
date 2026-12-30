import { Router } from 'express';
import { z } from 'zod';
import { AUTO_HIDE_REPORTS } from '../../../shared/constants.js';
import { requireUser, requireRole } from '../auth.js';
import { publicUser, audit, AUTHOR_COLS, author } from '../util.js';
import { tx } from '../db.js';

const TABLE = { message: 'messages', paper: 'papers', response: 'responses' };

const voteSchema = z.object({ type: z.enum(['message', 'paper', 'response']), id: z.number().int().positive(), value: z.union([z.literal(-1), z.literal(0), z.literal(1)]) });
const reportSchema = z.object({ type: z.enum(['message', 'paper', 'response']), id: z.number().int().positive(), reason: z.string().trim().min(3).max(300) });
const hideSchema = z.object({ type: z.enum(['message', 'paper', 'response']), id: z.number().int().positive(), hidden: z.boolean() });

export function socialRoutes({ db, writeLimiter, broadcast }) {
  const r = Router();

  r.post('/vote', requireUser, writeLimiter, (req, res) => {
    const { type, id, value } = voteSchema.parse(req.body);
    const table = TABLE[type];
    const target = db.prepare(`SELECT id, user_id, hidden FROM ${table} WHERE id = ?`).get(id);
    if (!target || target.hidden) return res.status(404).json({ error: 'Not found.' });
    if (target.user_id === req.user.id) return res.status(400).json({ error: 'You can\u2019t vote on your own post.' });
    const score = tx(db, () => {
      const prev = db.prepare('SELECT value FROM votes WHERE user_id = ? AND target_type = ? AND target_id = ?').get(req.user.id, type, id)?.value || 0;
      if (value === 0) db.prepare('DELETE FROM votes WHERE user_id = ? AND target_type = ? AND target_id = ?').run(req.user.id, type, id);
      else db.prepare('INSERT INTO votes (user_id,target_type,target_id,value) VALUES (?,?,?,?) ON CONFLICT(user_id,target_type,target_id) DO UPDATE SET value = excluded.value').run(req.user.id, type, id, value);
      const delta = value - prev;
      db.prepare(`UPDATE ${table} SET score = score + ? WHERE id = ?`).run(delta, id);
      db.prepare('UPDATE users SET reputation = MAX(0, reputation + ?) WHERE id = ?').run(delta, target.user_id);
      return db.prepare(`SELECT score FROM ${table} WHERE id = ?`).get(id).score;
    });
    if (type === 'message') {
      const room = db.prepare('SELECT r.slug FROM messages m JOIN rooms r ON r.id = m.room_id WHERE m.id = ?').get(id);
      if (room) broadcast(room.slug, 'score', { id, score });
    }
    res.json({ score, myVote: value });
  });

  r.post('/report', requireUser, writeLimiter, (req, res) => {
    const { type, id, reason } = reportSchema.parse(req.body);
    const table = TABLE[type];
    if (!db.prepare(`SELECT 1 FROM ${table} WHERE id = ? AND deleted = 0`).get(id)) return res.status(404).json({ error: 'Not found.' });
    db.prepare('INSERT OR IGNORE INTO reports (user_id,target_type,target_id,reason,created_at) VALUES (?,?,?,?,?)').run(req.user.id, type, id, reason, Date.now());
    const { n } = db.prepare('SELECT COUNT(DISTINCT user_id) AS n FROM reports WHERE target_type = ? AND target_id = ? AND resolved = 0').get(type, id);
    if (n >= AUTO_HIDE_REPORTS) {
      db.prepare(`UPDATE ${table} SET hidden = 1 WHERE id = ?`).run(id);
      audit(db, null, 'auto-hide', `${type}:${id}`);
    }
    res.json({ ok: true, message: 'Thanks. A moderator will take a look.' });
  });

  r.get('/users/:handle', (req, res) => {
    const u = db.prepare('SELECT * FROM users WHERE handle = ?').get(String(req.params.handle));
    if (!u || u.banned) return res.status(404).json({ error: 'No one by that handle.' });
    const papers = db.prepare('SELECT id, title, field, stage, score, created_at FROM papers WHERE user_id = ? AND hidden = 0 ORDER BY created_at DESC LIMIT 20').all(u.id)
      .map((p) => ({ id: p.id, title: p.title, field: p.field, stage: p.stage, score: p.score, createdAt: p.created_at }));
    const counts = db.prepare(`SELECT (SELECT COUNT(*) FROM responses WHERE user_id = ? AND deleted = 0) AS responses, (SELECT COUNT(*) FROM messages WHERE user_id = ? AND deleted = 0) AS messages, (SELECT COUNT(*) FROM rooms WHERE owner_id = ?) AS rooms`).get(u.id, u.id, u.id);
    res.json({ user: publicUser(u), papers, counts });
  });

  r.get('/stats', (_req, res) => {
    const s = db.prepare(`SELECT (SELECT COUNT(*) FROM users) AS members, (SELECT COUNT(*) FROM rooms) AS rooms,
      (SELECT COUNT(*) FROM papers WHERE hidden = 0) AS papers, (SELECT COUNT(*) FROM responses) + (SELECT COUNT(*) FROM messages) AS contributions`).get();
    res.json(s);
  });

  r.get('/activity', (_req, res) => {
    const rows = db.prepare(`SELECT 'response' AS t, x.id AS id, x.kind AS kind, x.body AS body, x.created_at AS created_at, p.id AS ref_id, p.title AS ref_title, ${AUTHOR_COLS}
        FROM responses x JOIN papers p ON p.id = x.paper_id JOIN users u ON u.id = x.user_id WHERE x.hidden = 0 AND p.hidden = 0
      UNION ALL
      SELECT 'message', m.id, m.kind, m.body, m.created_at, r.slug, r.name, ${AUTHOR_COLS}
        FROM messages m JOIN rooms r ON r.id = m.room_id JOIN users u ON u.id = m.user_id WHERE m.hidden = 0
      ORDER BY created_at DESC LIMIT 12`).all();
    res.json({ items: rows.map((x) => ({ type: x.t, id: x.id, kind: x.kind, body: x.body.slice(0, 220), createdAt: x.created_at, ref: { id: x.ref_id, title: x.ref_title }, author: author(x) })) });
  });

  // Moderation queue for moderators and admins.
  r.get('/mod/reports', requireRole('moderator', 'admin'), (_req, res) => {
    const rows = db.prepare(`SELECT target_type, target_id, COUNT(*) AS n, GROUP_CONCAT(reason, ' | ') AS reasons, MAX(created_at) AS last
      FROM reports WHERE resolved = 0 GROUP BY target_type, target_id ORDER BY n DESC, last DESC LIMIT 100`).all();
    const items = rows.map((x) => {
      const t = db.prepare(`SELECT t.*, u.role AS u_role, u.banned AS u_banned, ${AUTHOR_COLS} FROM ${TABLE[x.target_type]} t JOIN users u ON u.id = t.user_id WHERE t.id = ?`).get(x.target_id);
      const room = x.target_type === 'message' && db.prepare('SELECT slug FROM rooms WHERE id = ?').get(t.room_id).slug;
      return {
        type: x.target_type, id: x.target_id, reports: x.n, reasons: x.reasons, hidden: !!t.hidden, preview: (t.body || t.title || '').slice(0, 600),
        author: author(t), authorRole: t.u_role, authorBanned: !!t.u_banned, link: room ? `/rooms/${room}` : `/workshop/${t.paper_id || t.id}`
      };
    });
    res.json({ items });
  });

  r.post('/mod/hide', requireRole('moderator', 'admin'), (req, res) => {
    const { type, id, hidden } = hideSchema.parse(req.body);
    const done = db.prepare(`UPDATE ${TABLE[type]} SET hidden = ? WHERE id = ? AND deleted = 0`).run(hidden ? 1 : 0, id);
    if (!done.changes) return res.status(404).json({ error: 'That post no longer exists.' });
    db.prepare('UPDATE reports SET resolved = 1 WHERE target_type = ? AND target_id = ?').run(type, id);
    audit(db, req.user.id, hidden ? 'mod.hide' : 'mod.restore', `${type}:${id}`);
    res.json({ ok: true });
  });

  r.get('/mod/team', requireRole('admin'), (_req, res) => {
    res.json({
      team: db.prepare("SELECT handle, name, role FROM users WHERE role <> 'member' ORDER BY role, name").all(),
      banned: db.prepare('SELECT handle, name FROM users WHERE banned = 1 ORDER BY name').all()
    });
  });

  r.post('/mod/role', requireRole('admin'), (req, res) => {
    const { handle, role } = z.object({ handle: z.string().trim().max(40), role: z.enum(['member', 'moderator']) }).parse(req.body);
    const u = db.prepare('SELECT id, role, banned FROM users WHERE handle = ?').get(handle);
    if (!u) return res.status(404).json({ error: 'No one by that handle.' });
    if (u.role === 'admin' || u.banned) return res.status(400).json({ error: 'Can\u2019t change that account.' });
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, u.id);
    audit(db, req.user.id, 'mod.role', `${handle}:${role}`);
    res.json({ ok: true });
  });

  r.post('/mod/ban', requireRole('admin'), (req, res) => {
    const { handle, banned } = z.object({ handle: z.string().max(40), banned: z.boolean() }).parse(req.body);
    const u = db.prepare('SELECT id, role FROM users WHERE handle = ?').get(handle);
    if (!u || u.role === 'admin') return res.status(400).json({ error: 'Can\u2019t change that account.' });
    db.prepare('UPDATE users SET banned = ? WHERE id = ?').run(banned ? 1 : 0, u.id);
    if (banned) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(u.id);
    audit(db, req.user.id, banned ? 'mod.ban' : 'mod.unban', handle);
    res.json({ ok: true });
  });

  return r;
}
