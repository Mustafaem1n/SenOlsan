import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildApp } from './app.ts';
import { closeMonths } from './collage.ts';
import { openDb } from './db.ts';
import { ensureSchedule } from './time.ts';

const dataDir = resolve(process.env.DATA_DIR ?? 'data');
mkdirSync(dataDir, { recursive: true });
const db = openDb(join(dataDir, 'kare.db'));
const app = await buildApp({ db, dataDir, logger: true });

let running = false;
async function tick() {
  if (running) return;
  running = true;
  try {
    ensureSchedule(db, Date.now());
    await closeMonths(db, dataDir, Date.now());
  } catch (e) {
    app.log.error(e);
  } finally {
    running = false;
  }
}

await tick();
const timer = setInterval(tick, 10 * 60_000);
await app.listen({ host: process.env.HOST ?? '127.0.0.1', port: Number(process.env.PORT ?? 8787) });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    clearInterval(timer);
    await app.close();
    db.close();
  });
}
