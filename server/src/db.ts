import { DatabaseSync } from 'node:sqlite';

export type Db = DatabaseSync;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS codes (
  code_hash TEXT PRIMARY KEY, kind TEXT NOT NULL, user_id INTEGER REFERENCES users(id),
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS schedule (day TEXT PRIMARY KEY, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS meets (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('ilk','gunluk','ekstra')),
  day TEXT NOT NULL, camera TEXT NOT NULL CHECK (camera IN ('front','back')),
  created_at INTEGER NOT NULL, opened_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS one_daily ON meets(day) WHERE kind = 'gunluk';
CREATE UNIQUE INDEX IF NOT EXISTS one_first ON meets(kind) WHERE kind = 'ilk';
CREATE INDEX IF NOT EXISTS meets_day ON meets(day);
CREATE TABLE IF NOT EXISTS frames (
  id INTEGER PRIMARY KEY, meet_id INTEGER NOT NULL REFERENCES meets(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id), note TEXT NOT NULL, file TEXT NOT NULL,
  client_id TEXT NOT NULL, created_at INTEGER NOT NULL, deleted_at INTEGER,
  UNIQUE (meet_id, user_id), UNIQUE (user_id, client_id)
);
CREATE TABLE IF NOT EXISTS reactions (
  frame_id INTEGER NOT NULL REFERENCES frames(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id), emoji TEXT NOT NULL,
  PRIMARY KEY (frame_id, user_id)
);
CREATE TABLE IF NOT EXISTS months (month TEXT PRIMARY KEY, collage TEXT);
`;

export function openDb(path: string): Db {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  return db;
}

export function tx<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export function getSetting(db: Db, key: string): string | null {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setSetting(db: Db, key: string, value: string): void {
  db.prepare('INSERT INTO settings VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}
