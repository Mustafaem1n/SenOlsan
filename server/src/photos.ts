import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { RuleError } from './errors.ts';

export const photoPath = (dataDir: string, file: string) => join(dataDir, 'photos', file);

export function prepareDirs(dataDir: string): void {
  for (const d of ['photos', 'collages']) mkdirSync(join(dataDir, d), { recursive: true });
}

/** Yönü düzeltir, küçültür; sharp meta veriyi kopyalamadığı için konum ve EXIF de gider. */
export async function savePhoto(dataDir: string, input: Buffer): Promise<string> {
  let jpeg: Buffer;
  try {
    jpeg = await sharp(input, { limitInputPixels: 60_000_000 })
      .rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 84 }).toBuffer();
  } catch {
    throw new RuleError('gecersiz', 'Bu dosya bir fotoğraf değil.');
  }
  const file = `${randomUUID()}.jpg`;
  await writeFile(photoPath(dataDir, file), jpeg);
  return file;
}

export const removePhoto = (dataDir: string, file: string) => rm(photoPath(dataDir, file), { force: true });
