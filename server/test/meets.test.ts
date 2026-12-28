import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.ts';
import { claimCode, createCode } from '../src/auth.ts';
import { ensureSchedule } from '../src/time.ts';
import {
  album, canSeePhoto, deleteFrame, openMonth, react, submitFrame, today, viewMeet, type SubmitInput,
} from '../src/meets.ts';

const T = Date.parse('2026-12-28T06:00:00Z'); // 09:00 İstanbul, günlük saat henüz gelmedi
const H = 3_600_000;
const NIGHT = T + 14 * H; // 23:00

function setup() {
  const db = openDb(':memory:');
  const a = claimCode(db, createCode(db, 'owner', null, T), 'Ali', T).user.id;
  const b = claimCode(db, createCode(db, 'invite', a, T), 'Ayşe', T).user.id;
  ensureSchedule(db, T);
  let n = 0;
  const send = (userId: number, o: Partial<SubmitInput> = {}) => submitFrame(db, {
    userId, target: 'ekstra', camera: 'front', note: 'gizli not', file: `f${++n}.jpg`, clientId: `c${n}`, now: T, ...o,
  });
  return { db, a, b, send };
}

test('karşılık gelene kadar fotoğraf ve not kilitli, gelince ikisi de açılır', () => {
  const { db, a, b, send } = setup();
  const first = send(a);
  const seen = viewMeet(db, first.meetId, b, T);
  assert.equal(seen.state, 'sira-sende');
  assert.equal(seen.camera, 'front');
  assert.deepEqual(seen.frames, [{ id: null, mine: false, createdAt: T, locked: true, deleted: false, note: null, reaction: null }]);
  assert.ok(!JSON.stringify(seen).includes('gizli'));
  assert.equal(viewMeet(db, first.meetId, a, T).state, 'bekliyor');
  assert.equal(canSeePhoto(db, b, first.frameId), false);
  assert.equal(canSeePhoto(db, a, first.frameId), true);

  const second = send(b, { target: first.meetId });
  assert.equal(second.meetId, first.meetId);
  const open = viewMeet(db, first.meetId, b, T);
  assert.equal(open.state, 'acik');
  assert.deepEqual(open.frames.map((f) => f.note), ['gizli not', 'gizli not']);
  assert.ok(canSeePhoto(db, b, first.frameId) && canSeePhoto(db, a, second.frameId));
});

test('ikinci kare ilk karenin kamerasını kullanmak zorunda', () => {
  const { db, a, b, send } = setup();
  const m = send(a, { camera: 'back' }).meetId;
  assert.throws(() => send(b, { target: m, camera: 'front' }), { code: 'kamera-kilitli' });
  assert.equal(viewMeet(db, m, b, T).state, 'sira-sende');
  send(b, { target: m, camera: 'back' });
});

test('günlük kare saati gelmeden atılamaz, ikisi tek buluşmada birleşir', () => {
  const { db, a, b, send } = setup();
  const daily = { target: 'gunluk', day: '2026-12-28' } as const;
  assert.throws(() => send(a, daily), { code: 'henuz-degil' });
  assert.equal(today(db, a, T).dailyStarted, false);
  const x = send(a, { ...daily, now: NIGHT });
  assert.throws(() => send(b, { ...daily, camera: 'back', now: NIGHT }), { code: 'kamera-kilitli' });
  assert.throws(() => send(a, { ...daily, now: NIGHT }), { code: 'zaten-attin' });
  assert.equal(send(b, { ...daily, now: NIGHT }).meetId, x.meetId);
  assert.equal(today(db, a, NIGHT).dailyStarted, true);
});

test('ekstralar sınırsız ve ayrı ayrı açılır', () => {
  const { db, a, b, send } = setup();
  const m1 = send(a).meetId;
  const m2 = send(a, { camera: 'back' }).meetId;
  assert.notEqual(m1, m2);
  send(b, { target: m2, camera: 'back' });
  assert.equal(viewMeet(db, m1, b, T).state, 'sira-sende');
  assert.equal(viewMeet(db, m2, b, T).state, 'acik');
  assert.throws(() => send(a, { target: m1 }), { code: 'zaten-attin' });
  assert.throws(() => send(b, { target: 999 }), { code: 'bulunamadi' });
});

test('gece yarısından sonra karşılık verilemez, geç kalan günlük kare yeni güne yazılmaz', () => {
  const { db, a, b, send } = setup();
  const m = send(a).meetId;
  const midnight = T + 15 * H;
  send(b, { target: send(a).meetId, now: midnight - 1 });
  assert.throws(() => send(b, { target: m, now: midnight }), { code: 'sure-doldu' });
  assert.throws(() => send(b, { target: 'gunluk', day: '2026-12-28', now: midnight + 23 * H }), { code: 'sure-doldu' });
  assert.equal(viewMeet(db, m, b, midnight).state, 'ay-sonu');
});

test('tek kalan kare ay sonunda açılır, ilk kare açılmaz ve süresi dolmaz', () => {
  const { db, a, b, send } = setup();
  const lone = send(a);
  const first = send(a, { target: 'ilk' });
  assert.throws(() => openMonth(db, '2026-12', NIGHT), { code: 'henuz-degil' });
  const jan = Date.parse('2027-01-01T00:00:00Z');
  assert.equal(openMonth(db, '2026-12', jan), 1);
  assert.equal(viewMeet(db, lone.meetId, b, jan).state, 'acik');
  assert.ok(canSeePhoto(db, b, lone.frameId));
  assert.equal(viewMeet(db, first.meetId, b, jan).state, 'sira-sende');
  assert.ok(today(db, b, jan).meets.some((m) => m.id === first.meetId));
  send(b, { target: first.meetId, now: jan });
  // Günler sonra açılsa da o gün ekranda görünür, ertesi gün yalnız albümde kalır.
  assert.ok(today(db, b, jan).meets.some((m) => m.id === first.meetId && m.state === 'acik'));
  assert.ok(!today(db, b, jan + 24 * H).meets.some((m) => m.id === first.meetId));
  assert.throws(() => send(a, { target: 'ilk', now: jan }), { code: 'zaten-attin' });
});

test('cevabı kaybolan gönderim tekrarlanınca ikinci kare oluşmaz', () => {
  const { db, a, send } = setup();
  const one = send(a, { clientId: 'aynı' });
  const two = send(a, { clientId: 'aynı' });
  assert.deepEqual([two.frameId, two.duplicate, one.duplicate], [one.frameId, true, false]);
  assert.equal(today(db, a, T).meets.length, 1);
});

test('silme: karşılıksız kare buluşmayı kaldırır, açık buluşma açık kalır', () => {
  const { db, a, b, send } = setup();
  const lone = send(a);
  assert.throws(() => deleteFrame(db, b, lone.frameId), { code: 'bulunamadi' });
  assert.equal(deleteFrame(db, a, lone.frameId), 'f1.jpg');
  assert.throws(() => viewMeet(db, lone.meetId, a, T), { code: 'bulunamadi' });

  const x = send(a);
  const y = send(b, { target: x.meetId });
  deleteFrame(db, a, x.frameId);
  const v = viewMeet(db, x.meetId, b, T);
  assert.equal(v.state, 'acik');
  assert.deepEqual([v.frames[0]!.deleted, v.frames[0]!.note], [true, null]);
  assert.equal(canSeePhoto(db, b, x.frameId), false);
  assert.equal(canSeePhoto(db, a, y.frameId), true);
  deleteFrame(db, b, y.frameId);
  assert.throws(() => viewMeet(db, x.meetId, a, T), { code: 'bulunamadi' });
});

test('tepki yalnız açılmış ve karşı tarafa ait kareye verilir', () => {
  const { db, a, b, send } = setup();
  const x = send(a);
  assert.throws(() => react(db, b, x.frameId, '❤️'), { code: 'kilitli' });
  send(b, { target: x.meetId });
  react(db, b, x.frameId, '❤️');
  react(db, b, x.frameId, '😂');
  assert.equal(viewMeet(db, x.meetId, a, T).frames[0]!.reaction, '😂');
  assert.throws(() => react(db, a, x.frameId, '❤️'), { code: 'gecersiz' });
  assert.throws(() => react(db, b, x.frameId, 'merhaba'), { code: 'gecersiz' });
  react(db, b, x.frameId, null);
  assert.equal(viewMeet(db, x.meetId, a, T).frames[0]!.reaction, null);
});

test('not 140 karakteri geçemez, albüm yalnız açılanları gösterir', () => {
  const { db, a, b, send } = setup();
  assert.throws(() => send(a, { note: 'x'.repeat(141) }), { code: 'gecersiz' });
  const x = send(a, { note: '💛'.repeat(140) });
  send(a);
  send(b, { target: x.meetId });
  assert.deepEqual(album(db, b, '2026-12', T).map((m) => m.id), [x.meetId]);
});
