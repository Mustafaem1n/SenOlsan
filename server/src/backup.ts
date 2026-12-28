// Kullanım: BACKUP_DIR=... DATA_DIR=... node src/backup.ts
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, utimesSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { openDb } from './db.ts';

const KEEP_DAYS = 30;
const DAY_MS = 86_400_000;

/** Veritabanının anlık kopyasını ve yeni fotoğrafları yedekler. Silinen kare yedekte 30 gün daha durur. */
export function backup(dataDir: string, backupDir: string, now: number): { photos: number } {
  const source = join(dataDir, 'photos');
  const target = join(backupDir, 'photos');
  const dbDir = join(backupDir, 'db');
  mkdirSync(target, { recursive: true });
  mkdirSync(dbDir, { recursive: true });

  const snapshot = join(dbDir, `kare-${new Date(now).toISOString().slice(0, 10)}.db`);
  rmSync(snapshot, { force: true });
  const db = openDb(join(dataDir, 'kare.db'));
  db.prepare('VACUUM INTO ?').run(snapshot);
  db.close();

  const live = readdirSync(source);
  const stamp = new Date(now);
  for (const file of live) {
    const copy = join(target, file);
    if (!existsSync(copy)) copyFileSync(join(source, file), copy);
    utimesSync(copy, stamp, stamp); // "en son şu gün canlıydı"
  }
  // Canlı klasör boşsa bir terslik olabilir; o durumda yedekten hiçbir şey silinmez.
  if (live.length > 0) {
    for (const dir of [target, dbDir]) {
      for (const file of readdirSync(dir)) {
        const path = join(dir, file);
        const age = dir === dbDir ? now - Date.parse(file.slice(5, 15)) : now - statSync(path).mtimeMs;
        if (age > KEEP_DAYS * DAY_MS) rmSync(path);
      }
    }
  }
  return { photos: live.length };
}

if (import.meta.main) {
  if (!process.env.BACKUP_DIR) throw new Error('BACKUP_DIR belirtilmeli');
  const { photos } = backup(resolve(process.env.DATA_DIR ?? 'data'), resolve(process.env.BACKUP_DIR), Date.now());
  console.log(`Yedek tamam: ${photos} fotoğraf`);
}
