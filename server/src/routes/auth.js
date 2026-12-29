import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { FIELDS, LIMITS } from '../../../shared/constants.js';
import {
  SESSION_COOKIE, cookieOptions, createSession, destroySession, hashPassword, verifyPassword,
  requireUser, isAcademicEmail, sha256
} from '../auth.js';
import { publicUser, audit } from '../util.js';
import { tx } from '../db.js';

// Express 4 does not catch errors thrown by async handlers on its own.
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const RESERVED = new Set(['admin', 'root', 'moderator', 'lyceum', 'support', 'system', 'api', 'staff', 'security']);

const registerSchema = z.object({
  handle: z.string().trim().min(LIMITS.handle.min).max(LIMITS.handle.max).regex(/^[a-zA-Z0-9_]+$/, 'Use letters, numbers and underscores only.'),
  name: z.string().trim().min(LIMITS.name.min).max(LIMITS.name.max),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(LIMITS.password.min, `Use at least ${LIMITS.password.min} characters.`).max(LIMITS.password.max),
  field: z.enum(FIELDS),
  institution: z.string().trim().max(120).default('')
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(LIMITS.password.max)
});

const newPassword = z.string().min(LIMITS.password.min, `Use at least ${LIMITS.password.min} characters.`).max(LIMITS.password.max);
const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email().max(200) });
const resetSchema = z.object({ token: z.string().min(10).max(100), password: newPassword });
const changeSchema = z.object({ current: z.string().min(1).max(LIMITS.password.max), password: newPassword });
const RESET_MINUTES = 60;

const isGuessable = (password, handle) => /(.)\1{3,}/.test(password) || password.toLowerCase().includes(handle.toLowerCase());

export function authRoutes({ db, config, authLimiter }) {
  const r = Router();

  const startSession = (res, userId) => {
    const { token, csrf } = createSession(db, userId);
    res.cookie(SESSION_COOKIE, token, cookieOptions(config.secureCookies));
    return csrf;
  };

  r.get('/me', (req, res) => {
    res.json({ user: req.user ? publicUser(req.user, true) : null, csrf: req.csrf });
  });

  r.post('/register', authLimiter, ah(async (req, res) => {
    const data = registerSchema.parse(req.body);
    if (RESERVED.has(data.handle.toLowerCase())) return res.status(400).json({ error: 'That handle is reserved.' });
    if (isGuessable(data.password, data.handle)) {
      return res.status(400).json({ error: 'Pick a less guessable password.' });
    }
    const taken = db.prepare('SELECT handle, email FROM users WHERE handle = ? OR email = ?').get(data.handle, data.email);
    if (taken) {
      // Same message for both, so the form can't be used to probe for emails.
      return res.status(409).json({ error: 'That handle or email is already in use.' });
    }
    const hash = await hashPassword(data.password);
    const info = db.prepare(`INSERT INTO users (handle,name,email,pass_hash,field,institution,created_at)
      VALUES (?,?,?,?,?,?,?)`).run(data.handle, data.name, data.email, hash, data.field, data.institution, Date.now());
    const userId = Number(info.lastInsertRowid);
    // First account on a fresh install becomes the admin.
    const { n } = db.prepare("SELECT COUNT(*) AS n FROM users WHERE email NOT LIKE '%@sample.invalid'").get();
    if (n === 1) db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(userId);

    let verifyHint = null;
    if (isAcademicEmail(data.email)) {
      const token = randomBytes(24).toString('base64url');
      db.prepare('INSERT INTO email_tokens (token_hash,user_id,purpose,expires_at) VALUES (?,?,?,?)')
        .run(sha256(token), userId, 'academic', Date.now() + 2 * 864e5);
      // The account already exists here, so a mail problem must not fail the sign-up.
      try {
        await config.mailer.send(data.email, 'Confirm your academic email on Lyceum',
          `Open this link to add the verified academic badge to your profile:\n${config.publicUrl}/api/auth/verify?token=${token}`);
        verifyHint = 'We sent a confirmation link to your university email for the academic badge.';
      } catch (err) {
        console.error('Could not send the academic confirmation email:', err.message);
        verifyHint = 'Your account is ready, but we couldn\u2019t send the academic confirmation email.';
      }
    }
    audit(db, userId, 'register', data.handle);
    const csrf = startSession(res, userId);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    res.status(201).json({ user: publicUser(user, true), csrf, notice: verifyHint });
  }));

  r.post('/login', authLimiter, ah(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    const ok = await verifyPassword(password, user?.pass_hash);
    if (!user || !ok || user.banned) return res.status(401).json({ error: 'That email and password don\u2019t match.' });
    audit(db, user.id, 'login', '');
    const csrf = startSession(res, user.id);
    res.json({ user: publicUser(user, true), csrf });
  }));

  r.post('/logout', (req, res) => {
    destroySession(db, req.cookies?.[SESSION_COOKIE]);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  r.post('/logout-everywhere', requireUser, (req, res) => {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.user.id);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  // Always the same answer, sent before the mail goes out, so this can't reveal who has an account.
  r.post('/forgot', authLimiter, (req, res) => {
    const { email } = forgotSchema.parse(req.body);
    res.json({ ok: true, message: 'If that email has an account, a reset link is on its way.' });
    const user = db.prepare('SELECT id, handle, banned FROM users WHERE email = ?').get(email);
    if (!user || user.banned || email.endsWith('@sample.invalid')) return;
    const token = randomBytes(32).toString('base64url');
    db.prepare("DELETE FROM email_tokens WHERE user_id = ? AND purpose = 'reset'").run(user.id);
    db.prepare('INSERT INTO email_tokens (token_hash,user_id,purpose,expires_at) VALUES (?,?,?,?)')
      .run(sha256(token), user.id, 'reset', Date.now() + RESET_MINUTES * 60_000);
    audit(db, user.id, 'password.forgot', user.handle);
    // The token sits after the #, so browsers never send it to servers or in referrers.
    Promise.resolve(config.mailer.send(email, 'Reset your Lyceum password',
      `Open this link within ${RESET_MINUTES} minutes to choose a new password:\n${config.publicUrl}/reset#${token}\n\nIf you didn't ask for this, you can ignore this email.`))
      .catch((err) => console.error('Could not send the reset email:', err.message));
  });

  r.post('/reset', authLimiter, ah(async (req, res) => {
    const { token, password } = resetSchema.parse(req.body);
    const find = () => db.prepare(`SELECT t.token_hash, t.expires_at, u.id, u.handle, u.banned FROM email_tokens t JOIN users u ON u.id = t.user_id
      WHERE t.token_hash = ? AND t.purpose = 'reset'`).get(sha256(token));
    const invalid = (row) => !row || row.banned || row.expires_at < Date.now();
    const row = find();
    if (invalid(row)) return res.status(400).json({ error: 'This reset link has expired or was already used.' });
    if (isGuessable(password, row.handle)) return res.status(400).json({ error: 'Pick a less guessable password.' });
    const hash = await hashPassword(password);
    // Hashing takes a moment; make sure the link wasn't used meanwhile.
    if (invalid(find())) return res.status(400).json({ error: 'This reset link has expired or was already used.' });
    tx(db, () => {
      db.prepare("DELETE FROM email_tokens WHERE user_id = ? AND purpose = 'reset'").run(row.id);
      db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(hash, row.id);
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.id);
    });
    audit(db, row.id, 'password.reset', row.handle);
    res.json({ ok: true });
  }));

  r.post('/password', requireUser, authLimiter, ah(async (req, res) => {
    const { current, password } = changeSchema.parse(req.body);
    const { pass_hash } = db.prepare('SELECT pass_hash FROM users WHERE id = ?').get(req.user.id);
    if (!(await verifyPassword(current, pass_hash))) return res.status(400).json({ error: 'Your current password isn\u2019t right.' });
    if (isGuessable(password, req.user.handle)) return res.status(400).json({ error: 'Pick a less guessable password.' });
    const hash = await hashPassword(password);
    tx(db, () => {
      db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(hash, req.user.id);
      // Keep this browser signed in and end every other session.
      db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?').run(req.user.id, sha256(req.cookies[SESSION_COOKIE]));
      db.prepare("DELETE FROM email_tokens WHERE user_id = ? AND purpose = 'reset'").run(req.user.id);
    });
    audit(db, req.user.id, 'password.change', req.user.handle);
    res.json({ ok: true });
  }));

  r.get('/verify', (req, res) => {
    const token = String(req.query.token || '');
    const row = token && db.prepare("SELECT * FROM email_tokens WHERE token_hash = ? AND purpose = 'academic'").get(sha256(token));
    if (!row || row.expires_at < Date.now()) return res.status(400).send('This link has expired or was already used.');
    db.prepare('UPDATE users SET verified_academic = 1 WHERE id = ?').run(row.user_id);
    db.prepare('DELETE FROM email_tokens WHERE token_hash = ?').run(row.token_hash);
    res.redirect('/?verified=1');
  });

  const profileSchema = z.object({
    name: z.string().trim().min(LIMITS.name.min).max(LIMITS.name.max),
    field: z.enum(FIELDS),
    institution: z.string().trim().max(120),
    bio: z.string().trim().max(LIMITS.bio)
  });

  r.patch('/me', requireUser, (req, res) => {
    const d = profileSchema.parse(req.body);
    db.prepare('UPDATE users SET name=?, field=?, institution=?, bio=? WHERE id=?').run(d.name, d.field, d.institution, d.bio, req.user.id);
    res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id), true) });
  });

  return r;
}
