import { tx, type Db } from './db.ts';
import { RuleError } from './errors.ts';
import { dayOf, dayStart, monthOf } from './time.ts';

export type Kind = 'ilk' | 'gunluk' | 'ekstra';
export type Camera = 'front' | 'back';
export type MeetState = 'bekliyor' | 'sira-sende' | 'ay-sonu' | 'acik';

export type SubmitInput = {
  userId: number;
  target: Kind | number;
  /** Günlük kare için çekildiği gün; kuyrukta bekleyen kare ertesi güne yazılmasın diye. */
  day?: string;
  camera: Camera;
  note: string;
  file: string;
  clientId: string;
  now: number;
};

export type FrameView = {
  id: number | null; mine: boolean; createdAt: number; locked: boolean;
  deleted: boolean; note: string | null; reaction: string | null;
};
export type MeetView = {
  id: number; kind: Kind; day: string; camera: Camera; createdAt: number;
  openedAt: number | null; state: MeetState; frames: FrameView[];
};

type MeetRow = { id: number; kind: Kind; day: string; camera: Camera; created_at: number; opened_at: number | null };
type FrameRow = {
  id: number; meet_id: number; user_id: number; note: string; file: string;
  created_at: number; deleted_at: number | null; emoji: string | null;
};

const MAX_NOTE = 140;

const getMeet = (db: Db, id: number) =>
  db.prepare('SELECT * FROM meets WHERE id = ?').get(id) as MeetRow | undefined;

const getFrames = (db: Db, meetId: number) =>
  db.prepare(`SELECT f.*, r.emoji FROM frames f LEFT JOIN reactions r ON r.frame_id = f.id
    WHERE f.meet_id = ? ORDER BY f.created_at, f.id`).all(meetId) as FrameRow[];

function findTarget(db: Db, input: SubmitInput): MeetRow | undefined {
  const { target, now } = input;
  const today = dayOf(now);
  if (typeof target === 'number') {
    const meet = getMeet(db, target);
    if (!meet) throw new RuleError('bulunamadi', 'Bu buluşma artık yok.');
    return meet;
  }
  if (target === 'ilk') {
    return db.prepare("SELECT * FROM meets WHERE kind = 'ilk'").get() as MeetRow | undefined;
  }
  if (target === 'gunluk') {
    if (input.day !== today) throw new RuleError('sure-doldu', 'O gün bitti.');
    const slot = db.prepare('SELECT at FROM schedule WHERE day = ?').get(today) as { at: number } | undefined;
    if (!slot || now < slot.at) throw new RuleError('henuz-degil', 'Günün saati henüz gelmedi.');
    return db.prepare("SELECT * FROM meets WHERE kind = 'gunluk' AND day = ?").get(today) as MeetRow | undefined;
  }
  return undefined;
}

export function submitFrame(db: Db, input: SubmitInput): { meetId: number; frameId: number; duplicate: boolean } {
  const { userId, camera, clientId, file, now } = input;
  const note = input.note.trim();
  if ([...note].length > MAX_NOTE) throw new RuleError('gecersiz', `Not en fazla ${MAX_NOTE} karakter olabilir.`);

  return tx(db, () => {
    const same = db.prepare('SELECT id, meet_id FROM frames WHERE user_id = ? AND client_id = ?')
      .get(userId, clientId) as { id: number; meet_id: number } | undefined;
    if (same) return { meetId: same.meet_id, frameId: same.id, duplicate: true };

    let meet = findTarget(db, input);
    if (meet) {
      const mine = db.prepare('SELECT 1 FROM frames WHERE meet_id = ? AND user_id = ?').get(meet.id, userId);
      if (mine || meet.opened_at !== null) throw new RuleError('zaten-attin', 'Bu buluşma için kare atılmış.');
      if (meet.kind !== 'ilk' && meet.day !== dayOf(now)) throw new RuleError('sure-doldu', 'O gün bitti.');
      if (meet.camera !== camera) {
        throw new RuleError('kamera-kilitli', meet.camera === 'front'
          ? 'O ön kamerayla çekti, sen de ön kamerayla çekmelisin.'
          : 'O arka kamerayla çekti, sen de arka kamerayla çekmelisin.');
      }
    } else {
      const id = db.prepare('INSERT INTO meets (kind, day, camera, created_at) VALUES (?, ?, ?, ?)')
        .run(input.target, dayOf(now), camera, now).lastInsertRowid;
      meet = getMeet(db, Number(id))!;
    }

    const frameId = Number(db.prepare(
      'INSERT INTO frames (meet_id, user_id, note, file, client_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(meet.id, userId, note, file, clientId, now).lastInsertRowid);
    db.prepare('UPDATE meets SET opened_at = ? WHERE id = ? AND (SELECT count(*) FROM frames WHERE meet_id = ?) = 2')
      .run(now, meet.id, meet.id);
    return { meetId: meet.id, frameId, duplicate: false };
  });
}

function toView(db: Db, meet: MeetRow, viewerId: number, now: number): MeetView {
  const rows = getFrames(db, meet.id);
  const open = meet.opened_at !== null;
  const expired = meet.kind !== 'ilk' && meet.day < dayOf(now);
  const state: MeetState = open ? 'acik'
    : expired ? 'ay-sonu'
    : rows.some((f) => f.user_id === viewerId) ? 'bekliyor' : 'sira-sende';
  return {
    id: meet.id, kind: meet.kind, day: meet.day, camera: meet.camera,
    createdAt: meet.created_at, openedAt: meet.opened_at, state,
    frames: rows.map((f) => {
      const mine = f.user_id === viewerId;
      const locked = !open && !mine;
      const deleted = f.deleted_at !== null;
      const hidden = locked || deleted;
      return {
        id: locked ? null : f.id, mine, createdAt: f.created_at, locked, deleted,
        note: hidden ? null : f.note, reaction: hidden ? null : f.emoji,
      };
    }),
  };
}

export function viewMeet(db: Db, meetId: number, viewerId: number, now: number): MeetView {
  const meet = getMeet(db, meetId);
  if (!meet) throw new RuleError('bulunamadi', 'Bu buluşma artık yok.');
  return toView(db, meet, viewerId, now);
}

export function today(db: Db, viewerId: number, now: number) {
  const day = dayOf(now);
  const slot = db.prepare('SELECT at FROM schedule WHERE day = ?').get(day) as { at: number } | undefined;
  const rows = db.prepare(`SELECT * FROM meets WHERE day = ?
    OR (kind = 'ilk' AND (opened_at IS NULL OR opened_at >= ?))
    ORDER BY created_at DESC, id DESC`).all(day, dayStart(day)) as MeetRow[];
  return { now, day, dailyStarted: !!slot && now >= slot.at, meets: rows.map((m) => toView(db, m, viewerId, now)) };
}

export function album(db: Db, viewerId: number, month: string, now: number): MeetView[] {
  const rows = db.prepare(`SELECT * FROM meets WHERE substr(day, 1, 7) = ? AND opened_at IS NOT NULL
    ORDER BY created_at DESC, id DESC`).all(month) as MeetRow[];
  return rows.map((m) => toView(db, m, viewerId, now));
}

export function months(db: Db): { month: string; count: number; sealed: number; collage: boolean }[] {
  return db.prepare(`SELECT substr(m.day, 1, 7) AS month, sum(m.opened_at IS NOT NULL) AS count,
      sum(m.opened_at IS NULL) AS sealed, max(c.collage IS NOT NULL) AS collage
    FROM meets m LEFT JOIN months c ON c.month = substr(m.day, 1, 7)
    GROUP BY substr(m.day, 1, 7) ORDER BY 1 DESC`).all()
    .map((r) => ({ month: r.month as string, count: r.count as number, sealed: r.sealed as number, collage: !!r.collage }));
}

export function canSeePhoto(db: Db, viewerId: number, frameId: number): boolean {
  return !!db.prepare(`SELECT 1 FROM frames f JOIN meets m ON m.id = f.meet_id
    WHERE f.id = ? AND f.deleted_at IS NULL AND (f.user_id = ? OR m.opened_at IS NOT NULL)`).get(frameId, viewerId);
}

export function deleteFrame(db: Db, userId: number, frameId: number): string | null {
  return tx(db, () => {
    const frame = db.prepare('SELECT * FROM frames WHERE id = ? AND user_id = ?').get(frameId, userId) as FrameRow | undefined;
    if (!frame) throw new RuleError('bulunamadi', 'Bu kare artık yok.');
    if (frame.deleted_at !== null) return null;
    db.prepare("UPDATE frames SET deleted_at = ?, note = '' WHERE id = ?").run(Date.now(), frameId);
    db.prepare('DELETE FROM reactions WHERE frame_id = ?').run(frameId);
    db.prepare(`DELETE FROM meets WHERE id = ? AND NOT EXISTS
      (SELECT 1 FROM frames WHERE meet_id = ? AND deleted_at IS NULL)`).run(frame.meet_id, frame.meet_id);
    return frame.file;
  });
}

export function react(db: Db, userId: number, frameId: number, emoji: string | null): void {
  const frame = db.prepare(`SELECT f.user_id, m.opened_at FROM frames f JOIN meets m ON m.id = f.meet_id
    WHERE f.id = ? AND f.deleted_at IS NULL`).get(frameId) as { user_id: number; opened_at: number | null } | undefined;
  if (!frame) throw new RuleError('bulunamadi', 'Bu kare artık yok.');
  if (frame.user_id === userId) throw new RuleError('gecersiz', 'Kendi karene tepki veremezsin.');
  if (frame.opened_at === null) throw new RuleError('kilitli', 'Bu kare henüz açılmadı.');
  if (emoji === null) {
    db.prepare('DELETE FROM reactions WHERE frame_id = ? AND user_id = ?').run(frameId, userId);
    return;
  }
  if (!/^\p{RGI_Emoji}$/v.test(emoji)) throw new RuleError('gecersiz', 'Tek bir emoji seç.');
  db.prepare('INSERT INTO reactions VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET emoji = excluded.emoji')
    .run(frameId, userId, emoji);
}

export function openMonth(db: Db, month: string, now: number): number {
  if (month >= monthOf(now)) throw new RuleError('henuz-degil', 'Bu ay henüz bitmedi.');
  return Number(db.prepare(`UPDATE meets SET opened_at = ?
    WHERE opened_at IS NULL AND kind != 'ilk' AND substr(day, 1, 7) = ?`).run(now, month).changes);
}
