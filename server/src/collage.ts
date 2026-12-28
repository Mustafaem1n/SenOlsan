import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';
import type { Db } from './db.ts';
import { openMonth } from './meets.ts';
import { photoPath } from './photos.ts';
import { monthOf } from './time.ts';

const WIDTH = 1200;
const EDGE = 48;
const GAP = 24;
const PAIR_GAP = 6;
const MAX_MEETS = 24;
const HEART = 'M12 21s-7.5-4.9-10-9.3C.3 8.600 1.600 4.500 5.300 4.050 8 3.700 10.500 5.200 12 7.600c1.500-2.400 4-3.900 6.700-3.550 3.700.45 5 4.550 3.300 7.650C19.500 16.100 12 21 12 21z';

export const collagePath = (dataDir: string, file: string) => join(dataDir, 'collages', file);

/** Uzun aylarda buluşmaları aya eşit yayarak seçer. */
function pick<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  return Array.from({ length: max }, (_, i) => items[Math.floor((i * items.length) / max)]!);
}

async function draw(dataDir: string, pairs: string[][], out: string): Promise<void> {
  const perRow = pairs.length > 4 ? 2 : 1;
  const pairW = Math.floor((WIDTH - 2 * EDGE - (perRow - 1) * GAP) / perRow);
  const tileW = Math.floor((pairW - PAIR_GAP) / 2);
  const tileH = Math.floor((tileW * 4) / 3);
  const rows = Math.ceil(pairs.length / perRow);
  const height = 2 * EDGE + rows * tileH + (rows - 1) * GAP;
  const heart = Math.round(tileW / 6);
  const layers: OverlayOptions[] = [];

  for (const [i, files] of pairs.entries()) {
    // Son satırda tek kalan çift ortalanır.
    const alone = perRow === 2 && i === pairs.length - 1 && pairs.length % 2 === 1;
    const left = alone ? Math.floor((WIDTH - pairW) / 2) : EDGE + (i % perRow) * (pairW + GAP);
    const top = EDGE + Math.floor(i / perRow) * (tileH + GAP);
    for (const [j, file] of files.entries()) {
      const width = files.length === 1 ? pairW : tileW;
      const input = await sharp(photoPath(dataDir, file)).resize(width, tileH, { fit: 'cover' }).toBuffer();
      layers.push({ input, left: left + j * (tileW + PAIR_GAP), top });
    }
    if (files.length === 2) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${heart}" height="${heart}" viewBox="0 0 24 24"><path d="${HEART}" fill="#E8C27A" stroke="#141A33" stroke-width="1.500"/></svg>`;
      layers.push({
        input: Buffer.from(svg),
        left: left + tileW + Math.floor((PAIR_GAP - heart) / 2),
        top: top + tileH - Math.round(heart * 1.5),
      });
    }
  }
  await sharp({ create: { width: WIDTH, height, channels: 3, background: '#141A33' } })
    .composite(layers).jpeg({ quality: 88 }).toFile(out);
}

export async function buildCollage(db: Db, dataDir: string, month: string): Promise<string | null> {
  const rows = db.prepare(`SELECT m.id, f.file FROM meets m JOIN frames f ON f.meet_id = m.id
    WHERE substr(m.day, 1, 7) = ? AND m.opened_at IS NOT NULL AND f.deleted_at IS NULL
    ORDER BY m.created_at, m.id, f.created_at, f.id`).all(month) as { id: number; file: string }[];
  const groups = new Map<number, string[]>();
  for (const r of rows) groups.set(r.id, [...(groups.get(r.id) ?? []), r.file]);
  const old = db.prepare('SELECT collage FROM months WHERE month = ?').get(month) as { collage: string | null } | undefined;

  let file: string | null = null;
  if (groups.size > 0) {
    file = `${month}-${randomUUID()}.jpg`;
    await draw(dataDir, pick([...groups.values()], MAX_MEETS), collagePath(dataDir, file));
  }
  db.prepare('INSERT INTO months VALUES (?, ?) ON CONFLICT(month) DO UPDATE SET collage = excluded.collage').run(month, file);
  if (old?.collage) await rm(collagePath(dataDir, old.collage), { force: true });
  return file;
}

/** Biten ayları açar ve kolajı olmayanları üretir. Sunucu ayın 1'inde kapalıysa sonra tamamlar. */
export async function closeMonths(db: Db, dataDir: string, now: number): Promise<void> {
  const pending = db.prepare(`SELECT DISTINCT substr(day, 1, 7) AS month FROM meets
    WHERE substr(day, 1, 7) < ? AND substr(day, 1, 7) NOT IN (SELECT month FROM months)`)
    .all(monthOf(now)) as { month: string }[];
  for (const { month } of pending) {
    openMonth(db, month, now);
    await buildCollage(db, dataDir, month);
  }
}
