import { createHash, randomBytes, randomInt } from 'node:crypto';
import { tx, type Db } from './db.ts';
import { RuleError } from './errors.ts';

export type User = { id: number; name: string };
export type CodeKind = 'owner' | 'invite' | 'login';

// Karıştırılan karakterler (0/O, 1/I) yok.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LIFE = 7 * 86_400_000;

const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const normalize = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
const userCount = (db: Db) => (db.prepare('SELECT count(*) AS n FROM users').get() as { n: number }).n;

export function createCode(db: Db, kind: CodeKind, userId: number | null, now: number): string {
  const users = userCount(db);
  if (kind === 'owner' && users !== 0) throw new RuleError('gecersiz', 'İlk hesap zaten açılmış.');
  if (kind === 'invite' && users !== 1) throw new RuleError('gecersiz', 'Burası iki kişilik, yer kalmadı.');
  if (kind === 'login' && userId === null) throw new RuleError('gecersiz', 'Kişi belirtilmedi.');
  const raw = Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  tx(db, () => {
    db.prepare('DELETE FROM codes WHERE expires_at <= ? OR (kind = ? AND user_id IS ?)').run(now, kind, userId);
    db.prepare('INSERT INTO codes VALUES (?, ?, ?, ?)').run(hash(raw), kind, userId, now + CODE_LIFE);
  });
  return `${raw.slice(0, 5)}-${raw.slice(5)}`;
}

export function claimCode(db: Db, code: string, name: string, now: number): { token: string; user: User } {
  return tx(db, () => {
    const codeHash = hash(normalize(code));
    const row = db.prepare('SELECT kind, user_id FROM codes WHERE code_hash = ? AND expires_at > ?')
      .get(codeHash, now) as { kind: CodeKind; user_id: number | null } | undefined;
    if (!row) throw new RuleError('kod-gecersiz', 'Bu kod geçersiz ya da süresi dolmuş.');

    let userId: number;
    if (row.kind === 'login') {
      userId = row.user_id!;
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
    } else {
      const clean = name.trim();
      if (!clean || clean.length > 30) throw new RuleError('gecersiz', 'İsim 1-30 karakter olmalı.');
      if (userCount(db) >= 2) throw new RuleError('gecersiz', 'Burası iki kişilik, yer kalmadı.');
      userId = Number(db.prepare('INSERT INTO users (name, created_at) VALUES (?, ?)').run(clean, now).lastInsertRowid);
    }
    db.prepare('DELETE FROM codes WHERE code_hash = ?').run(codeHash);
    const token = randomBytes(32).toString('base64url');
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hash(token), userId, now);
    const user = db.prepare('SELECT id, name FROM users WHERE id = ?').get(userId) as User;
    return { token, user: { ...user } };
  });
}

export function userForToken(db: Db, token: string): User | null {
  const row = db.prepare('SELECT u.id, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?')
    .get(hash(token)) as User | undefined;
  return row ? { ...row } : null;
}
