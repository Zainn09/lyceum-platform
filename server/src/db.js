import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import bcrypt from 'bcryptjs';
import { SEED_USERS, SEED_ROOMS, SEED_MESSAGES, SEED_PAPERS } from '../../shared/seed.js';

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  handle TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pass_hash TEXT NOT NULL,
  field TEXT NOT NULL DEFAULT '',
  institution TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member','moderator','admin')),
  verified_academic INTEGER NOT NULL DEFAULT 0,
  reputation INTEGER NOT NULL DEFAULT 0,
  banned INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  field TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'open' CHECK (kind IN ('open','seminar','reading')),
  schedule TEXT NOT NULL DEFAULT '',
  owner_id INTEGER NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL DEFAULT 'note',
  body TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_room ON messages(room_id, id);

CREATE TABLE IF NOT EXISTS papers (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  abstract TEXT NOT NULL,
  field TEXT NOT NULL,
  stage TEXT NOT NULL,
  asks TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  score INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS responses (
  id INTEGER PRIMARY KEY,
  paper_id INTEGER NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  parent_id INTEGER REFERENCES responses(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  body TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS responses_paper ON responses(paper_id);

CREATE TABLE IF NOT EXISTS votes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('message','paper','response')),
  target_id INTEGER NOT NULL,
  value INTEGER NOT NULL CHECK (value IN (-1, 1)),
  PRIMARY KEY (user_id, target_type, target_id)
);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  target_type TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  reason TEXT NOT NULL,
  resolved INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  UNIQUE (user_id, target_type, target_id)
);

CREATE TABLE IF NOT EXISTS email_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS bookmarks (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  paper_id INTEGER NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, paper_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('response','reply','mention')),
  source_type TEXT NOT NULL CHECK (source_type IN ('message','response')),
  source_id INTEGER NOT NULL,
  read INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS notifications_user ON notifications(user_id, id);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY,
  actor_id INTEGER,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
`;

// Columns added after the first release, so databases created earlier keep working.
const ADDED_COLUMNS = [
  ['messages', 'edited_at', 'INTEGER'],
  ['messages', 'deleted', 'INTEGER NOT NULL DEFAULT 0'],
  ['messages', 'resolved', 'INTEGER NOT NULL DEFAULT 0'],
  ['responses', 'edited_at', 'INTEGER'],
  ['responses', 'deleted', 'INTEGER NOT NULL DEFAULT 0'],
  ['papers', 'edited_at', 'INTEGER'],
  ['papers', 'deleted', 'INTEGER NOT NULL DEFAULT 0']
];

function addMissingColumns(db) {
  for (const [table, column, type] of ADDED_COLUMNS) {
    const has = db.prepare(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = ?`).get(column);
    if (!has) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
}

export function openDb(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);
  addMissingColumns(db);
  return db;
}

export function tx(db, fn) {
  db.exec('BEGIN');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function seedIfEmpty(db) {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM users').get();
  if (n > 0) return false;
  const now = Date.now();
  const min = 60_000;
  // Sample accounts get a random password nobody knows: they exist to make
  // the first visit feel alive, not to be signed in to.
  const pass = bcrypt.hashSync(crypto.randomUUID() + crypto.randomUUID(), 10);
  tx(db, () => {
    const ids = {};
    const insUser = db.prepare(`INSERT INTO users (handle,name,email,pass_hash,field,institution,bio,verified_academic,reputation,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?)`);
    for (const u of SEED_USERS) {
      const r = insUser.run(u.handle, u.name, `${u.handle}@sample.invalid`, pass, u.field, u.institution, u.bio, u.verified, u.reputation, now - 90 * 24 * 60 * min);
      ids[u.handle] = Number(r.lastInsertRowid);
    }
    const insRoom = db.prepare('INSERT INTO rooms (slug,name,description,field,kind,schedule,owner_id,created_at) VALUES (?,?,?,?,?,?,?,?)');
    const roomIds = {};
    for (const r of SEED_ROOMS) {
      const res = insRoom.run(r.slug, r.name, r.description, r.field, r.kind, r.schedule || '', ids[r.owner], now - 30 * 24 * 60 * min);
      roomIds[r.slug] = Number(res.lastInsertRowid);
    }
    const insMsg = db.prepare('INSERT INTO messages (room_id,user_id,kind,body,created_at) VALUES (?,?,?,?,?)');
    for (const [slug, h, kind, body, ago] of SEED_MESSAGES) insMsg.run(roomIds[slug], ids[h], kind, body, now - ago * min);
    const insPaper = db.prepare('INSERT INTO papers (user_id,title,abstract,field,stage,asks,link,score,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
    const insResp = db.prepare('INSERT INTO responses (paper_id,user_id,kind,body,score,created_at) VALUES (?,?,?,?,?,?)');
    for (const p of SEED_PAPERS) {
      const res = insPaper.run(ids[p.author], p.title, p.abstract, p.field, p.stage, p.asks, p.link, 4 + p.responses.length * 3, now - p.minutesAgo * min);
      const pid = Number(res.lastInsertRowid);
      for (const [h, kind, body, ago, score] of p.responses) insResp.run(pid, ids[h], kind, body, score, now - ago * min);
    }
  });
  return true;
}
