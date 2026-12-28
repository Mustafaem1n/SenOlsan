import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.ts';
import { addDays, dayOf, dayStart, ensureSchedule } from '../src/time.ts';

const at = (iso: string) => Date.parse(iso);

test('gün İstanbul gece yarısında döner', () => {
  assert.equal(dayOf(at('2026-12-28T20:59:59Z')), '2026-12-28');
  assert.equal(dayOf(at('2026-12-28T21:00:00Z')), '2026-12-29');
  assert.equal(dayStart('2026-12-29'), at('2026-12-28T21:00:00Z'));
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('30 günlük program 10:00-22:00 içinde ve kalıcı', () => {
  const db = openDb(':memory:');
  const now = at('2026-12-28T09:00:00Z');
  const first = ensureSchedule(db, now);
  assert.equal(first.length, 30);
  assert.equal(first[0]!.day, '2026-12-28');
  for (const { day, at: t } of first) {
    const hour = (t - dayStart(day)) / 3_600_000;
    assert.ok(hour >= 10 && hour < 22, `${day} ${hour}`);
  }
  assert.deepEqual(ensureSchedule(db, now), first);
  const next = ensureSchedule(db, now + 86_400_000);
  assert.deepEqual(next.slice(0, 29), first.slice(1));
  assert.ok(new Set(first.map((s) => s.at - dayStart(s.day))).size > 20);
});
