import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { ApiError, uploadFrame } from './api';
import { useSession } from './session';
import type { Camera } from './types';

export type QueueItem = {
  clientId: string; userId: number;
  target: string; day: string; camera: Camera; note: string; createdAt: number;
  /** Sunucu kareyi reddettiyse nedeni; doluysa kişi karar verene kadar gönderilmez. */
  problem: { code: string; message: string } | null;
};
type NewItem = Pick<QueueItem, 'target' | 'day' | 'camera' | 'note'> & { uri: string };
type Queue = {
  items: QueueItem[];
  sending: boolean;
  /** Her başarılı gönderimde artar; ekranlar bununla yenilenir. */
  sentCount: number;
  add: (item: NewItem) => Promise<void>;
  flush: () => Promise<void>;
  resendAsExtra: (clientId: string) => Promise<void>;
  discard: (clientId: string) => void;
};

const Context = createContext<Queue | null>(null);

export function useQueue(): Queue {
  const value = use(Context);
  if (!value) throw new Error('QueueProvider eksik');
  return value;
}

const dir = () => {
  const d = new Directory(Paths.document, 'kuyruk');
  if (!d.exists) d.create({ intermediates: true });
  return d;
};
const photoOf = (id: string) => new File(dir(), `${id}.jpg`);
const infoOf = (id: string) => new File(dir(), `${id}.json`);

function writeInfo(item: QueueItem) {
  const file = infoOf(item.clientId);
  if (!file.exists) file.create();
  file.writeSync(JSON.stringify(item));
}

function removeFiles(id: string) {
  for (const f of [infoOf(id), photoOf(id)]) if (f.exists) f.delete();
}

function readAll(): QueueItem[] {
  const items: QueueItem[] = [];
  for (const entry of dir().list()) {
    if (!(entry instanceof File) || !entry.name.endsWith('.json')) continue;
    try {
      const item = JSON.parse(entry.textSync()) as QueueItem;
      if (photoOf(item.clientId).exists) items.push(item);
    } catch {
      // Yarım yazılmış kayıt.
    }
  }
  return items.sort((a, b) => a.createdAt - b.createdAt);
}

export function QueueProvider({ children }: { children: ReactNode }) {
  const { token, me } = useSession();
  const userId = me?.user.id ?? null;
  const [all, setAll] = useState<QueueItem[]>(readAll);
  const [sending, setSending] = useState(false);
  const [sentCount, setSentCount] = useState(0);
  const running = useRef<Promise<void> | null>(null);

  const reload = useCallback(() => setAll(readAll()), []);

  const flush = useCallback(async () => {
    if (!token || userId === null) return;
    // Önceki tur bitmeden eklenen kareyi de kapsasın.
    if (running.current) await running.current;
    if (running.current) return running.current;
    const run = async () => {
      const waiting = readAll().filter((i) => i.userId === userId && !i.problem);
      if (waiting.length === 0) return;
      setSending(true);
      for (const item of waiting) {
        const { clientId, target, day, camera, note } = item;
        try {
          await uploadFrame(token, photoOf(clientId), { target, day, camera, note, clientId });
          removeFiles(clientId);
          setSentCount((n) => n + 1);
        } catch (e) {
          const err = e instanceof ApiError ? e : new ApiError('baglanti', String(e));
          if (['baglanti', 'oturum-yok', 'cok-deneme', 'sunucu'].includes(err.code)) break;
          writeInfo({ ...item, problem: { code: err.code, message: err.message } });
        }
        reload();
      }
    };
    running.current = run().finally(() => {
      running.current = null;
      setSending(false);
      reload();
    });
    return running.current;
  }, [token, userId, reload]);

  useEffect(() => {
    void flush();
    const timer = setInterval(() => void flush(), 30_000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void flush();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [flush]);

  const add = useCallback(async ({ uri, ...rest }: NewItem) => {
    if (userId === null) throw new Error('Oturum yok');
    const clientId = randomUUID();
    await new File(uri).copy(photoOf(clientId));
    writeInfo({ ...rest, clientId, userId, createdAt: Date.now(), problem: null });
    reload();
    void flush();
  }, [userId, reload, flush]);

  const discard = useCallback((id: string) => {
    removeFiles(id);
    reload();
  }, [reload]);

  const resendAsExtra = useCallback(async (id: string) => {
    const item = readAll().find((i) => i.clientId === id);
    if (!item) return;
    writeInfo({ ...item, target: 'ekstra', problem: null });
    reload();
    await flush();
  }, [reload, flush]);

  const items = useMemo(() => all.filter((i) => i.userId === userId), [all, userId]);
  const value = useMemo<Queue>(
    () => ({ items, sending, sentCount, add, flush, resendAsExtra, discard }),
    [items, sending, sentCount, add, flush, resendAsExtra, discard],
  );
  return <Context value={value}>{children}</Context>;
}

export const queuedPhotoUri = (id: string) => photoOf(id).uri;
