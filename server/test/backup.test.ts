import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { backup } from '../src/backup.ts';
import { openDb, setSetting, getSetting } from '../src/db.ts';

test('yedek açılabilir; silinen kare 30 gün durur; canlı klasör boşsa yedek silinmez', () => {
  const root = mkdtempSync(join(tmpdir(), 'yedek-'));
  const [data, out] = [join(root, 'data'), join(root, 'out')];
  const T = Date.parse('2026-12-28T00:00:00Z');
  const day = 86_400_000;
  try {
    mkdirSync(join(data, 'photos'), { recursive: true });
    const db = openDb(join(data, 'kare.db'));
    setSetting(db, 'surprise', 'merhaba');
    for (const f of ['a.jpg', 'b.jpg']) writeFileSync(join(data, 'photos', f), f);
    backup(data, out, T);
    const copy = openDb(join(out, 'db', 'kare-2026-12-28.db'));
    assert.equal(getSetting(copy, 'surprise'), 'merhaba');
    copy.close();

    rmSync(join(data, 'photos', 'b.jpg'));
    backup(data, out, T + 29 * day);
    assert.deepEqual(readdirSync(join(out, 'photos')), ['a.jpg', 'b.jpg']);
    backup(data, out, T + 31 * day);
    assert.deepEqual(readdirSync(join(out, 'photos')), ['a.jpg']);
    assert.ok(!readdirSync(join(out, 'db')).includes('kare-2026-12-28.db'));

    rmSync(join(data, 'photos', 'a.jpg'));
    backup(data, out, T + 90 * day);
    assert.deepEqual(readdirSync(join(out, 'photos')), ['a.jpg']);
    db.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
