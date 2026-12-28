import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { openDb } from '../src/db.ts';
import { createCode } from '../src/auth.ts';
import { buildApp } from '../src/app.ts';
import { closeMonths } from '../src/collage.ts';

const T = Date.parse('2026-12-28T06:00:00Z');
const dirs: string[] = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const photo = (color = '#aa3355') =>
  sharp({ create: { width: 2400, height: 3200, channels: 3, background: color } })
    .withExif({ IFD0: { Make: 'GizliTelefon' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 0/1 0/1' } })
    .jpeg().toBuffer();

async function setup() {
  const dataDir = mkdtempSync(join(tmpdir(), 'kare-'));
  dirs.push(dataDir);
  const db = openDb(':memory:');
  const clock = { now: T };
  const app = await buildApp({ db, dataDir, now: () => clock.now });
  const claim = async (code: string, name: string) =>
    (await app.inject({ method: 'POST', url: '/auth/claim', payload: { code, name } })).json().token as string;
  const a = await claim(createCode(db, 'owner', null, T), 'Ali');
  const invite = (await app.inject({ method: 'POST', url: '/codes', headers: { authorization: `Bearer ${a}` }, payload: { kind: 'invite' } })).json().code;
  const b = await claim(invite, 'Ayşe');
  const call = (token: string, method: 'GET' | 'PUT' | 'POST' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  let n = 0;
  const send = async (token: string, fields: Record<string, string> = {}, file?: Buffer) => {
    const form = new FormData();
    for (const [k, v] of Object.entries({ target: 'ekstra', camera: 'front', note: 'selam', clientId: `c${++n}`, ...fields })) form.append(k, v);
    form.append('photo', new Blob([new Uint8Array(file ?? await photo())], { type: 'image/jpeg' }), 'x.jpg');
    const r = new Response(form);
    return app.inject({
      method: 'POST', url: '/frames', payload: Buffer.from(await r.arrayBuffer()),
      headers: { authorization: `Bearer ${token}`, 'content-type': r.headers.get('content-type')! },
    });
  };
  const files = () => readdirSync(join(dataDir, 'photos'));
  return { db, dataDir, clock, app, a, b, call, send, files };
}

test('oturumsuz istek reddedilir', async () => {
  const { app } = await setup();
  for (const url of ['/me', '/today', '/schedule', '/months', '/album/2026-12', '/photos/1', '/collages/2026-12']) {
    assert.equal((await app.inject({ url })).statusCode, 401, url);
  }
  assert.equal((await app.inject({ url: '/health' })).statusCode, 200);
});

test('kilitli fotoğraf 403, karşılık gelince 200; konum ve EXIF silinir', async () => {
  const { a, b, call, send } = await setup();
  const sent = await send(a);
  assert.equal(sent.statusCode, 200, sent.body);
  const { frameId, meetId } = sent.json();
  assert.equal((await call(b, 'GET', `/photos/${frameId}`)).statusCode, 403);
  const t = await call(b, 'GET', '/today');
  assert.ok(!t.body.includes('selam'));
  assert.equal((await send(b, { target: String(meetId) })).statusCode, 200);
  const res = await call(b, 'GET', `/photos/${frameId}`);
  assert.equal(res.statusCode, 200);
  const meta = await sharp(res.rawPayload).metadata();
  assert.equal(meta.exif, undefined);
  assert.ok(!res.rawPayload.includes('GizliTelefon'));
  assert.deepEqual([meta.width, meta.height], [1200, 1600]);
});

test('reddedilen ve tekrarlanan yükleme diskte dosya bırakmaz', async () => {
  const { a, b, send, files } = await setup();
  const { meetId, frameId } = (await send(a, { clientId: 'tek' })).json();
  assert.equal(files().length, 1);
  const again = await send(a, { clientId: 'tek' });
  assert.deepEqual([again.statusCode, again.json().frameId], [200, frameId]);
  const wrong = await send(b, { target: String(meetId), camera: 'back' });
  assert.deepEqual([wrong.statusCode, wrong.json().error], [409, 'kamera-kilitli']);
  assert.equal((await send(b, {}, Buffer.from('ben resim değilim'))).statusCode, 400);
  assert.equal((await send(b, {}, Buffer.alloc(13 * 1024 * 1024))).statusCode, 413);
  assert.equal((await send(b, { camera: 'yan' })).statusCode, 400);
  assert.equal((await send(b, { target: 'abc' })).statusCode, 400);
  assert.equal(files().length, 1);
});

test('silinen kare diskten de silinir', async () => {
  const { a, call, send, files } = await setup();
  const { frameId } = (await send(a)).json();
  assert.equal((await call(a, 'DELETE', `/frames/${frameId}`)).statusCode, 200);
  assert.equal(files().length, 0);
});

test('sürprizi yalnız ilk kişi yazar, ikisi de okur', async () => {
  const { a, b, call } = await setup();
  assert.equal((await call(b, 'PUT', '/surprise', { message: 'x' })).statusCode, 403);
  assert.equal((await call(a, 'PUT', '/surprise', { message: 'İyi ki varsın' })).statusCode, 200);
  const me = (await call(b, 'GET', '/me')).json();
  assert.deepEqual(me, { user: { id: 2, name: 'Ayşe' }, partner: { id: 1, name: 'Ali' }, owner: false, surprise: 'İyi ki varsın', first: 'yok' });
});

test('kod denemesi sınırlanır', async () => {
  const { app } = await setup();
  const codes: number[] = [];
  for (let i = 0; i < 14; i++) {
    codes.push((await app.inject({ method: 'POST', url: '/auth/claim', payload: { code: 'AAAAA-AAAAA', name: 'x' } })).statusCode);
  }
  assert.equal(codes[0], 401);
  assert.equal(codes.at(-1), 429);
});

test('ay bitince eksik kolaj üretilir, kare silinince yenilenir', async () => {
  const { db, dataDir, clock, a, b, call, send } = await setup();
  const one = (await send(a)).json();
  await send(b, { target: String(one.meetId) });
  const lone = (await send(a)).json();
  await closeMonths(db, dataDir, clock.now);
  assert.equal((await call(b, 'GET', '/collages/2026-12')).statusCode, 404);
  clock.now = Date.parse('2027-02-10T09:00:00Z');
  await closeMonths(db, dataDir, clock.now);
  const res = await call(b, 'GET', '/collages/2026-12');
  assert.equal(res.statusCode, 200);
  assert.equal((await sharp(res.rawPayload).metadata()).format, 'jpeg');
  assert.equal((await call(b, 'GET', `/photos/${lone.frameId}`)).statusCode, 200);
  assert.equal((await call(b, 'GET', '/months')).json()[0].collage, true);
  await call(a, 'DELETE', `/frames/${one.frameId}`);
  const fresh = await call(b, 'GET', '/collages/2026-12');
  assert.equal(fresh.statusCode, 200);
  assert.notDeepEqual(fresh.rawPayload, res.rawPayload);
  assert.equal(readdirSync(join(dataDir, 'collages')).length, 1);
});
