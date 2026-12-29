// Lightweight first-pass moderation. It runs on the server for every post,
// and in the browser to warn the writer before they send.

const BLOCKED = [
  // Abuse and slurs are matched as whole words. The list is kept short and
  // obvious on purpose; extend it per community in deployment.
  'idiot', 'moron', 'retard', 'kill yourself', 'kys', 'stupid fuck'
];

const SPAM = [/\b(buy|cheap|discount)\b.{0,30}\b(followers|essays?|thesis writing|dissertation writing)\b/i, /\bcasino\b/i, /\bcrypto (giveaway|airdrop)\b/i, /\bwhatsapp me\b/i];

const URL_RE = /https?:\/\/[^\s)]+/gi;

export function countLinks(text) {
  return (String(text).match(URL_RE) || []).length;
}

/**
 * Returns { ok: true } or { ok: false, reason }.
 * Kept deliberately simple: the community's votes and reports do the rest.
 */
export function screenText(text, { maxLinks = 3 } = {}) {
  const t = String(text || '').trim();
  if (!t) return { ok: false, reason: 'Write something first.' };
  const lower = t.toLowerCase();
  for (const word of BLOCKED) {
    const re = new RegExp(`(^|[^a-z])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i');
    if (re.test(lower)) return { ok: false, reason: 'Please argue with the idea, not the person.' };
  }
  for (const re of SPAM) if (re.test(t)) return { ok: false, reason: 'This looks like promotion, which isn\u2019t allowed here.' };
  if (countLinks(t) > maxLinks) return { ok: false, reason: `Please keep it to ${maxLinks} links or fewer.` };
  if (/(.)\1{14,}/.test(t)) return { ok: false, reason: 'That looks like repeated characters.' };
  const letters = t.replace(/[^A-Za-z]/g, '');
  if (letters.length > 24 && letters === letters.toUpperCase()) return { ok: false, reason: 'Please don\u2019t write in all caps.' };
  return { ok: true };
}
