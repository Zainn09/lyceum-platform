import { Router } from 'express';
import { z } from 'zod';
import { FIELDS, LIMITS, PAPER_STAGES, RESPONSE_KINDS, HIDE_SCORE } from '../../../shared/constants.js';
import { screenText } from '../../../shared/moderation.js';
import { requireUser } from '../auth.js';
import { AUTHOR_COLS, author, audit } from '../util.js';

const safeLink = z.string().trim().max(300).refine((v) => v === '' || /^https:\/\/[^\s<>"']+$/i.test(v), 'Links must start with https://').default('');

const paperSchema = z.object({
  title: z.string().trim().min(8).max(LIMITS.paperTitle),
  abstract: z.string().trim().min(80, 'Give readers at least a few sentences.').max(LIMITS.abstract),
  field: z.enum(FIELDS),
  stage: z.enum(PAPER_STAGES),
  asks: z.string().trim().max(LIMITS.asks).default(''),
  link: safeLink
});

const responseSchema = z.object({
  kind: z.enum(RESPONSE_KINDS),
  body: z.string().trim().min(20, 'Say a little more, so the author can act on it.').max(LIMITS.response),
  parentId: z.number().int().positive().nullable().default(null)
});

function shapePaper(p, extra = {}) {
  return {
    id: p.id, title: p.title, abstract: p.abstract, field: p.field, stage: p.stage, asks: p.asks, link: p.link,
    score: p.score, hidden: !!p.hidden, createdAt: p.created_at, author: author(p),
    responseCount: p.response_count ?? 0, ...extra
  };
}

export function paperRoutes({ db, writeLimiter }) {
  const r = Router();
  const BASE = `SELECT p.*, ${AUTHOR_COLS}, (SELECT COUNT(*) FROM responses x WHERE x.paper_id = p.id AND x.hidden = 0) AS response_count
    FROM papers p JOIN users u ON u.id = p.user_id`;

  r.get('/', (req, res) => {
    const where = ['p.hidden = 0'];
    const args = [];
    if (typeof req.query.field === 'string' && FIELDS.includes(req.query.field)) { where.push('p.field = ?'); args.push(req.query.field); }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const q = `%${req.query.q.trim().slice(0, 80).replace(/[%_]/g, '')}%`;
      where.push('(p.title LIKE ? OR p.abstract LIKE ?)'); args.push(q, q);
    }
    const order = { new: 'p.created_at DESC', top: 'p.score DESC, p.created_at DESC', 'needs-readers': 'response_count ASC, p.created_at DESC' }[req.query.sort] || 'p.created_at DESC';
    const rows = db.prepare(`${BASE} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 100`).all(...args);
    res.json({ papers: rows.map((p) => shapePaper(p)) });
  });

  r.get('/:id', (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const p = Number.isFinite(id) && db.prepare(`${BASE} WHERE p.id = ?`).get(id);
    if (!p || p.hidden) return res.status(404).json({ error: 'This work isn\u2019t available.' });
    const myVotes = req.user
      ? new Map(db.prepare('SELECT target_type || target_id AS k, value FROM votes WHERE user_id = ?').all(req.user.id).map((v) => [v.k, v.value]))
      : new Map();
    const responses = db.prepare(`SELECT x.*, ${AUTHOR_COLS} FROM responses x JOIN users u ON u.id = x.user_id WHERE x.paper_id = ? ORDER BY x.created_at ASC`).all(id)
      .map((x) => ({
        id: x.id, parentId: x.parent_id, kind: x.kind, body: x.hidden ? '' : x.body, score: x.score, hidden: !!x.hidden,
        collapsed: x.score <= HIDE_SCORE, createdAt: x.created_at, author: author(x), myVote: myVotes.get('response' + x.id) || 0
      }));
    res.json({ paper: shapePaper(p, { myVote: myVotes.get('paper' + p.id) || 0 }), responses });
  });

  r.post('/', requireUser, writeLimiter, (req, res) => {
    const d = paperSchema.parse(req.body);
    const check = screenText(`${d.title}\n${d.abstract}\n${d.asks}`, { maxLinks: 2 });
    if (!check.ok) return res.status(400).json({ error: check.reason });
    const { n } = db.prepare('SELECT COUNT(*) AS n FROM papers WHERE user_id = ? AND created_at > ?').get(req.user.id, Date.now() - 864e5);
    if (n >= 5) return res.status(429).json({ error: 'You can share up to 5 pieces of work a day.' });
    const info = db.prepare('INSERT INTO papers (user_id,title,abstract,field,stage,asks,link,created_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(req.user.id, d.title, d.abstract, d.field, d.stage, d.asks, d.link, Date.now());
    audit(db, req.user.id, 'paper.create', info.lastInsertRowid);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  r.post('/:id/responses', requireUser, writeLimiter, (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const p = Number.isFinite(id) && db.prepare('SELECT id, user_id, hidden FROM papers WHERE id = ?').get(id);
    if (!p || p.hidden) return res.status(404).json({ error: 'This work isn\u2019t available.' });
    const d = responseSchema.parse(req.body);
    if (d.parentId && !db.prepare('SELECT 1 FROM responses WHERE id = ? AND paper_id = ?').get(d.parentId, id)) {
      return res.status(400).json({ error: 'That reply no longer exists.' });
    }
    if (d.kind === 'praise' && p.user_id === req.user.id) return res.status(400).json({ error: 'Praise is for other people\u2019s work.' });
    const check = screenText(d.body);
    if (!check.ok) return res.status(400).json({ error: check.reason });
    const info = db.prepare('INSERT INTO responses (paper_id,user_id,parent_id,kind,body,created_at) VALUES (?,?,?,?,?,?)')
      .run(id, req.user.id, d.parentId, d.kind, d.body, Date.now());
    // Reading someone's work closely is the behaviour we reward most.
    if (p.user_id !== req.user.id) db.prepare('UPDATE users SET reputation = reputation + 2 WHERE id = ?').run(req.user.id);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  return r;
}
