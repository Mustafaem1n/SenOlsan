import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { nextStory, storyById, STORIES, type Story } from '@/data';

const KEY = 'senolsan.ilerleme.v1';

type Saved = {
  /** Karşılama tamamlandı mı */
  welcomed: boolean;
  /** Hikâye kimliği -> seçilen seçenek */
  done: Record<string, number>;
  /** En son bitirilen hikâye */
  last?: string;
  /** Karşılamada seçilen bölümün ilk hikâyesi */
  start?: string;
};

type Progress = Saved & {
  ready: boolean;
  next: Story | undefined;
  finish: (id: string, pick: number) => void;
  welcome: (start: string) => void;
  reset: () => void;
};

const EMPTY: Saved = { welcomed: false, done: {} };

const ProgressContext = createContext<Progress | null>(null);

function read(raw: string | null): Saved {
  if (!raw) return EMPTY;
  try {
    const data = JSON.parse(raw) as Partial<Saved>;
    return { ...EMPTY, ...data, done: data.done ?? {} };
  } catch {
    return EMPTY;
  }
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Saved>(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => setSaved(read(raw)))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
  }, [ready, saved]);

  const finish = useCallback((id: string, pick: number) => {
    setSaved((s) => ({ ...s, last: id, done: { ...s.done, [id]: pick } }));
  }, []);
  const welcome = useCallback((start: string) => {
    setSaved((s) => ({ ...s, welcomed: true, start }));
  }, []);
  const reset = useCallback(() => setSaved(EMPTY), []);

  const value = useMemo<Progress>(() => {
    const { done, last, start } = saved;
    const first = start ? storyById(start) : STORIES[0];
    const next = !last && first && done[first.id] === undefined ? first : nextStory(done, last);
    return { ...saved, ready, next, finish, welcome, reset };
  }, [saved, ready, finish, welcome, reset]);

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const value = useContext(ProgressContext);
  if (!value) throw new Error('useProgress, ProgressProvider içinde kullanılmalı');
  return value;
}
