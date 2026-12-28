import { randomInt } from 'node:crypto';
import type { Db } from './db.ts';

// Türkiye 2016'dan beri yaz saati uygulamıyor: Europe/Istanbul sabit UTC+3.
const OFFSET = 3 * 3_600_000;
const DAY_MS = 86_400_000;
const FIRST_HOUR = 10;
const LAST_HOUR = 22;
export const SCHEDULE_DAYS = 30;

export const dayOf = (ms: number): string => new Date(ms + OFFSET).toISOString().slice(0, 10);
export const dayStart = (day: string): number => Date.parse(`${day}T00:00:00Z`) - OFFSET;
export const addDays = (day: string, n: number): string => dayOf(dayStart(day) + n * DAY_MS);
export const monthOf = (ms: number): string => dayOf(ms).slice(0, 7);

export function ensureSchedule(db: Db, now: number): { day: string; at: number }[] {
  const today = dayOf(now);
  const insert = db.prepare('INSERT OR IGNORE INTO schedule VALUES (?, ?)');
  for (let i = 0; i < SCHEDULE_DAYS; i++) {
    const day = addDays(today, i);
    const minute = randomInt(FIRST_HOUR * 60, LAST_HOUR * 60);
    insert.run(day, dayStart(day) + minute * 60_000);
  }
  return db.prepare('SELECT day, at FROM schedule WHERE day >= ? ORDER BY day LIMIT ?')
    .all(today, SCHEDULE_DAYS).map((r) => ({ day: r.day as string, at: r.at as number }));
}
