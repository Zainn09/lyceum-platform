import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';

export const SESSION_COOKIE = 'lyc_sid';
const SESSION_DAYS = 14;
const BCRYPT_COST = 12;
// Used when the email is unknown, so a failed login takes as long either way.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-' + randomBytes(8).toString('hex'), BCRYPT_COST);

export const sha256 = (s) => createHash('sha256').update(s).digest('hex');

export function hashPassword(pw) {
  return bcrypt.hash(pw, BCRYPT_COST);
}

export async function verifyPassword(pw, hash) {
  return bcrypt.compare(pw, hash || DUMMY_HASH);
}

export function createSession(db, userId) {
  const token = randomBytes(32).toString('base64url');
  const csrf = randomBytes(24).toString('base64url');
  const now = Date.now();
  db.prepare('INSERT INTO sessions (token_hash,user_id,csrf,expires_at,created_at) VALUES (?,?,?,?,?)')
    .run(sha256(token), userId, csrf, now + SESSION_DAYS * 864e5, now);
  // Housekeeping: drop expired sessions now and then.
  if (Math.random() < 0.05) db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
  return { token, csrf };
}

export function cookieOptions(secure) {
  return { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: SESSION_DAYS * 864e5 };
}

export function sessionFromToken(db, token) {
  if (!token || typeof token !== 'string' || token.length > 100) return null;
  const row = db.prepare(`SELECT s.csrf, s.expires_at, u.id, u.handle, u.name, u.field, u.institution, u.bio, u.role,
      u.verified_academic, u.reputation, u.banned, u.created_at
    FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`).get(sha256(token));
  if (!row || row.expires_at < Date.now() || row.banned) return null;
  const { csrf, expires_at, banned, ...user } = row;
  return { user, csrf };
}

export function destroySession(db, token) {
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
}

/** Attaches req.user and req.csrf when a valid session cookie is present. */
export function loadSession(db) {
  return (req, _res, next) => {
    const s = sessionFromToken(db, req.cookies?.[SESSION_COOKIE]);
    req.user = s?.user || null;
    req.csrf = s?.csrf || null;
    next();
  };
}

export function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to take part.' });
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: 'Not allowed.' });
    next();
  };
}

/**
 * CSRF protection for cookie sessions: every state-changing request from a
 * signed-in browser must echo the per-session token in a header that a
 * cross-site form cannot set. SameSite=Lax cookies are the second layer.
 */
export function csrfGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || !req.user) return next();
  const sent = String(req.get('x-csrf-token') || '');
  const a = Buffer.from(sent);
  const b = Buffer.from(req.csrf || '');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return res.status(403).json({ error: 'Your session expired. Please refresh the page.' });
  next();
}

// Domains that indicate a university email; used for the optional academic badge.
export function isAcademicEmail(email) {
  const domain = String(email).split('@')[1]?.toLowerCase() || '';
  return /\.(edu|ac\.[a-z]{2}|edu\.[a-z]{2})$/.test(domain) || /(^|\.)uni-[a-z-]+\.de$/.test(domain);
}
