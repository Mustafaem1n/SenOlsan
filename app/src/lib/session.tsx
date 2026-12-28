import * as SecureStore from 'expo-secure-store';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError, request } from './api';
import type { Me, User } from './types';

type Stored = { token: string; me: Me };
type Session = {
  ready: boolean;
  token: string | null;
  me: Me | null;
  signIn: (code: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<void>;
  call: <T>(method: string, path: string, body?: object) => Promise<T>;
};

const KEY = 'oturum';
const Context = createContext<Session | null>(null);

export function useSession(): Session {
  const value = use(Context);
  if (!value) throw new Error('SessionProvider eksik');
  return value;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [stored, setStored] = useState<Stored | null>(null);
  const token = stored?.token ?? null;
  const current = useRef<string | null>(null);

  const save = useCallback(async (next: Stored | null) => {
    current.current = next?.token ?? null;
    setStored(next);
    if (next) await SecureStore.setItemAsync(KEY, JSON.stringify(next));
    else await SecureStore.deleteItemAsync(KEY);
  }, []);

  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then((raw) => {
        if (!raw) return;
        const value = JSON.parse(raw) as Stored;
        current.current = value.token;
        setStored(value);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const signOut = useCallback(() => save(null), [save]);

  const call = useCallback(async <T,>(method: string, path: string, body?: object): Promise<T> => {
    try {
      return await request<T>(token, method, path, body);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'oturum-yok' && current.current === token) await signOut();
      throw e;
    }
  }, [token, signOut]);

  const refreshMe = useCallback(async () => {
    if (!token) return;
    const me = await call<Me>('GET', '/me');
    if (current.current === token) await save({ token, me });
  }, [token, call, save]);

  const signIn = useCallback(async (code: string, name: string) => {
    const res = await request<{ token: string; user: User }>(null, 'POST', '/auth/claim', { code, name });
    // Kod tek kullanımlık: /me başarısız olsa bile anahtar kaybolmasın.
    const fallback: Me = { user: res.user, partner: null, owner: false, surprise: null, first: 'yok' };
    const me = await request<Me>(res.token, 'GET', '/me').catch(() => fallback);
    await save({ token: res.token, me });
  }, [save]);

  const value = useMemo<Session>(
    () => ({ ready, token, me: stored?.me ?? null, signIn, signOut, refreshMe, call }),
    [ready, token, stored, signIn, signOut, refreshMe, call],
  );
  return <Context value={value}>{children}</Context>;
}
