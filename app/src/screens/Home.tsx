import Constants from 'expo-constants';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState, Share, View } from 'react-native';
import { askNotify, notifyState, syncNotifications, type NotifyState } from '@/lib/notifications';
import { useQueue } from '@/lib/queue';
import { loadSeen, saveSeen } from '@/lib/seen';
import { useSession } from '@/lib/session';
import type { Meet, Slot, Today } from '@/lib/types';
import { HalfHearts } from '@/ui/Heart';
import { Button, ErrorText, IconButton, messageOf, Panel, T } from '@/ui/kit';
import { MeetCard } from '@/ui/MeetCard';
import { QueueList } from '@/ui/QueueList';
import { Screen } from '@/ui/Screen';
import { dayName } from '@/lib/format';

const POLL = 15_000;

export function Home() {
  const { me, call, refreshMe } = useSession();
  const { items, sentCount } = useQueue();
  const [today, setToday] = useState<Today | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [seen, setSeen] = useState(loadSeen);
  // Yeni açılan kart yerinden oynamasın, kareler dokunulan yerde görünsün.
  const [kept, setKept] = useState<number[]>([]);
  const [notify, setNotify] = useState<NotifyState>('acik');
  const [invite, setInvite] = useState<string | null>(null);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const turn = ++latest.current;
    try {
      const next = await call<Today>('GET', '/today');
      if (turn !== latest.current) return;
      setToday(next);
      setError(null);
    } catch (e) {
      if (turn === latest.current) setError(messageOf(e));
    }
  }, [call]);

  const syncAll = useCallback(async () => {
    setNotify(await notifyState());
    await refreshMe().catch(() => {});
    await call<Slot[]>('GET', '/schedule').then(syncNotifications).catch(() => {});
  }, [call, refreshMe]);

  useFocusEffect(useCallback(() => {
    void syncAll();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void syncAll();
    });
    return () => sub.remove();
  }, [syncAll]));

  useFocusEffect(useCallback(() => {
    void load();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void load();
    }, POLL);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void load();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [load]));

  // Kuyruktaki kare ulaşınca ekran hemen yenilensin.
  useFocusEffect(useCallback(() => {
    if (sentCount > 0) void load();
  }, [load, sentCount]));

  const reveal = (id: number) => {
    const next = new Set(seen).add(id);
    saveSeen(next);
    setSeen(next);
    setKept((old) => [id, ...old]);
  };

  const shareInvite = async () => {
    try {
      const code = invite ?? (await call<{ code: string }>('POST', '/codes', { kind: 'invite' })).code;
      setInvite(code);
      await Share.share({ message: code });
    } catch (e) {
      setError(messageOf(e));
    }
  };

  const allowNotify = async () => {
    setNotify(await askNotify());
    await syncAll();
  };

  const partner = me?.partner?.name ?? 'O';
  const meets = today?.meets ?? [];
  const dailyWaiting = !!today?.dailyStarted && !meets.some((m) => m.kind === 'gunluk') && !items.some((i) => i.target === 'gunluk');
  // Önce açılmayı bekleyen an, sonra sırası gelenler, en sonda günün geri kalanı.
  const isUnopened = (m: Meet) => m.state === 'acik' && !seen.has(m.id);
  const onTop = (m: Meet) => isUnopened(m) || kept.includes(m.id);
  const waiting = meets.filter((m) => m.state === 'sira-sende');
  const rest = meets.filter((m) => m.state !== 'sira-sende' && !onTop(m));

  const card = (m: Meet) => (
    <MeetCard key={m.id} meet={m} partner={partner} showDay={m.day !== today?.day}
      sealed={isUnopened(m)} onReveal={() => reveal(m.id)} onChanged={() => void load()} />
  );

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void Promise.all([load(), syncAll()]).finally(() => setRefreshing(false));
      }}
      footer={<Button quiet={dailyWaiting} label="Ekstra kare at" onPress={() => router.push({ pathname: '/kamera', params: { target: 'ekstra' } })} />}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: -10 }}>
        <View style={{ flex: 1 }}>
          <T kind="small">{today ? dayName(today.day) : ' '}</T>
          <T kind="title" accessibilityRole="header">{Constants.expoConfig?.name}</T>
        </View>
        <IconButton name="album" label="Albüm" onPress={() => router.push('/album')} />
        <IconButton name="settings" label="Ayarlar" onPress={() => router.push('/ayarlar')} />
      </View>

      <ErrorText>{error}</ErrorText>

      {meets.filter(onTop).map(card)}

      {me && !me.partner ? (
        <Panel>
          <T kind="heading">Onu davet et</T>
          <T style={{ color: 'rgba(246,237,227,0.8)' }}>Uygulamayı kurunca bu kodu yazacak. Kod yedi gün geçerli.</T>
          {invite ? <T kind="title" center selectable>{invite}</T> : null}
          <Button label={invite ? 'Kodu paylaş' : 'Davet kodu oluştur'} onPress={() => void shareInvite()} />
        </Panel>
      ) : null}

      <QueueList />

      {dailyWaiting ? (
        <Panel>
          <View style={{ alignItems: 'center', gap: 10, paddingVertical: 8 }}>
            <HalfHearts size={84} left={false} right={false} joined={false} />
            <T kind="heading" center>Günün anı geldi</T>
            <T center>Olduğun yerde, olduğun gibi bir kare çek. Gece yarısına kadar vaktin var.</T>
          </View>
          <Button label="Günün karesini çek" onPress={() => router.push({ pathname: '/kamera', params: { target: 'gunluk', day: today!.day } })} />
        </Panel>
      ) : null}

      {waiting.map(card)}

      {notify === 'sorulmadi' ? (
        <Panel>
          <T kind="heading">Aynı anda haberiniz olsun</T>
          <T>Günde bir kez, beklemediğiniz bir anda ikinize birden bildirim gelir.</T>
          <Button label="Bildirimlere izin ver" onPress={() => void allowNotify()} />
        </Panel>
      ) : null}

      {rest.map(card)}

      {today && !today.dailyStarted ? (
        <T center style={{ color: '#AEB3D0', paddingVertical: 14 }}>Bugünün anı henüz gelmedi. Ne zaman geleceğini kimse bilmiyor.</T>
      ) : null}
    </Screen>
  );
}
