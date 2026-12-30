const MENTION = /(^|[^\w@])@([a-zA-Z0-9_]{3,24})\b/g;
const MAX_MENTIONS = 5;

/** Handles mentioned in a post, without duplicates and capped so one post can't ping everyone. */
export function mentionedHandles(text) {
  return [...new Set([...String(text).matchAll(MENTION)].map((m) => m[2].toLowerCase()))].slice(0, MAX_MENTIONS);
}

/**
 * Tells each person at most once about a post. `direct` lists the people the
 * post answers, as [userId, kind]; anyone else mentioned gets 'mention'.
 * The post's text isn't copied: previews are read live, so edits and removals apply.
 */
export function notifyAbout(db, { actorId, type, id, body, direct = [] }) {
  const recipients = new Map();
  for (const [userId, kind] of direct) if (!recipients.has(userId)) recipients.set(userId, kind);
  const find = db.prepare('SELECT id FROM users WHERE handle = ? AND banned = 0');
  for (const h of mentionedHandles(body)) {
    const u = find.get(h);
    if (u && !recipients.has(u.id)) recipients.set(u.id, 'mention');
  }
  recipients.delete(actorId);
  const ins = db.prepare('INSERT INTO notifications (user_id,actor_id,kind,source_type,source_id,created_at) VALUES (?,?,?,?,?,?)');
  for (const [userId, kind] of recipients) ins.run(userId, actorId, kind, type, id, Date.now());
}
