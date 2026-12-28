export type Camera = 'front' | 'back';
export type Kind = 'ilk' | 'gunluk' | 'ekstra';
export type User = { id: number; name: string };
export type Me = {
  user: User; partner: User | null; owner: boolean;
  surprise: string | null; first: 'yok' | 'kilitli' | 'acik';
};
export type Frame = {
  id: number | null; mine: boolean; createdAt: number; locked: boolean;
  deleted: boolean; note: string | null; reaction: string | null;
};
export type Meet = {
  id: number; kind: Kind; day: string; camera: Camera; createdAt: number;
  openedAt: number | null; state: 'bekliyor' | 'sira-sende' | 'ay-sonu' | 'acik'; frames: Frame[];
};
export type Today = { now: number; day: string; dailyStarted: boolean; meets: Meet[] };
export type Month = { month: string; count: number; sealed: number; collage: boolean };
export type Slot = { day: string; at: number };
