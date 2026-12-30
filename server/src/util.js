import { HIDE_SCORE } from '../../shared/constants.js';

export function publicUser(u, self = false) {
  if (!u) return null;
  const out = {
    id: u.id,
    handle: u.handle,
    name: u.name,
    field: u.field,
    institution: u.institution,
    bio: u.bio,
    verified: !!u.verified_academic,
    reputation: u.reputation,
    joinedAt: u.created_at
  };
  if (self) out.role = u.role;
  return out;
}

export const AUTHOR_COLS = 'u.handle AS a_handle, u.name AS a_name, u.field AS a_field, u.verified_academic AS a_verified, u.reputation AS a_rep';

export function author(row) {
  return { handle: row.a_handle, name: row.a_name, field: row.a_field, verified: !!row.a_verified, reputation: row.a_rep };
}

export function shapeMessage(row, myVote = 0) {
  return {
    id: row.id,
    roomId: row.room_id,
    kind: row.kind,
    body: row.hidden ? '' : row.body,
    score: row.score,
    hidden: !!row.hidden,
    deleted: !!row.deleted,
    resolved: !!row.resolved,
    editedAt: row.edited_at,
    collapsed: row.score <= HIDE_SCORE,
    createdAt: row.created_at,
    author: author(row),
    myVote
  };
}

/** A LIKE pattern matching the text literally; use with ESCAPE '\\'. */
export const likePattern = (text) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

export function audit(db, actorId, action, detail) {
  db.prepare('INSERT INTO audit_log (actor_id, action, detail, created_at) VALUES (?,?,?,?)').run(actorId ?? null, action, String(detail).slice(0, 300), Date.now());
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Small in-memory token bucket used for live chat, where each socket event isn't an HTTP request. */
export function makeRateGate({ perMinute, burst }) {
  const buckets = new Map();
  return (key) => {
    const now = Date.now();
    const b = buckets.get(key) || { tokens: burst, at: now };
    b.tokens = Math.min(burst, b.tokens + ((now - b.at) / 60000) * perMinute);
    b.at = now;
    if (b.tokens < 1) {
      buckets.set(key, b);
      return false;
    }
    b.tokens -= 1;
    buckets.set(key, b);
    if (buckets.size > 50_000) buckets.clear();
    return true;
  };
}
