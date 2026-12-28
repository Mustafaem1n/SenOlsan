import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.ts';
import { claimCode, createCode, userForToken } from '../src/auth.ts';

const T = Date.parse('2026-12-28T12:00:00Z');
const DAY = 86_400_000;

test('iki hesap açılır, üçüncü açılamaz', () => {
  const db = openDb(':memory:');
  const a = claimCode(db, createCode(db, 'owner', null, T), ' Ali ', T);
  assert.equal(a.user.name, 'Ali');
  assert.throws(() => createCode(db, 'owner', null, T), { code: 'gecersiz' });
  const c1 = createCode(db, 'invite', a.user.id, T);
  const b = claimCode(db, c1, 'Ayşe', T);
  assert.notEqual(a.user.id, b.user.id);
  assert.throws(() => createCode(db, 'invite', a.user.id, T), { code: 'gecersiz' });
  assert.equal(userForToken(db, b.token)!.name, 'Ayşe');
  assert.equal(userForToken(db, 'yok'), null);
});

test('yeni davet eskisini geçersiz kılar', () => {
  const db = openDb(':memory:');
  const a = claimCode(db, createCode(db, 'owner', null, T), 'Ali', T);
  const old = createCode(db, 'invite', a.user.id, T);
  const fresh = createCode(db, 'invite', a.user.id, T);
  assert.throws(() => claimCode(db, old, 'X', T), { code: 'kod-gecersiz' });
  claimCode(db, fresh, 'Ayşe', T);
});

test('kod bir kez kullanılır, süresi dolar, yazım farkını hoş görür', () => {
  const db = openDb(':memory:');
  const code = createCode(db, 'owner', null, T);
  assert.match(code, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  assert.throws(() => claimCode(db, code, '', T), { code: 'gecersiz' });
  const a = claimCode(db, code.toLowerCase().replace('-', ' '), 'Ali', T);
  assert.throws(() => claimCode(db, code, 'Ali', T), { code: 'kod-gecersiz' });
  const login = createCode(db, 'login', a.user.id, T);
  assert.throws(() => claimCode(db, login, '', T + 8 * DAY), { code: 'kod-gecersiz' });
});

test('telefon kodu aynı kişiye oturum açar, eski oturumu kapatır', () => {
  const db = openDb(':memory:');
  const a = claimCode(db, createCode(db, 'owner', null, T), 'Ali', T);
  const again = claimCode(db, createCode(db, 'login', a.user.id, T), '', T);
  assert.equal(again.user.id, a.user.id);
  assert.equal(again.user.name, 'Ali');
  assert.equal(userForToken(db, a.token), null);
  assert.ok(userForToken(db, again.token));
});

test('kod ve anahtar veritabanında açık durmaz', () => {
  const db = openDb(':memory:');
  const code = createCode(db, 'owner', null, T);
  const { token } = claimCode(db, code, 'Ali', T);
  const dump = JSON.stringify([db.prepare('SELECT * FROM codes').all(), db.prepare('SELECT * FROM sessions').all()]);
  assert.ok(!dump.includes(token) && !dump.includes(code) && !dump.includes(code.replace('-', '')));
});
