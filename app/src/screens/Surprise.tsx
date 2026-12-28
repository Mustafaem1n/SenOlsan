import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useQueue } from '@/lib/queue';
import { useSession } from '@/lib/session';
import type { Today } from '@/lib/types';
import { HalfHearts } from '@/ui/Heart';
import { Button, ErrorText, messageOf, T } from '@/ui/kit';
import { QueueList } from '@/ui/QueueList';
import { Screen } from '@/ui/Screen';

export function Surprise() {
  const { me, call, refreshMe } = useSession();
  const { items, sentCount } = useQueue();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sentCount > 0) refreshMe().catch((e) => setError(messageOf(e)));
  }, [sentCount, refreshMe]);

  const answer = async () => {
    setBusy(true);
    setError(null);
    try {
      const today = await call<Today>('GET', '/today');
      const first = today.meets.find((m) => m.kind === 'ilk' && m.state === 'sira-sende');
      if (first) router.push({ pathname: '/kamera', params: { target: String(first.id), kilit: first.camera } });
      else await refreshMe();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen moon footer={items.length === 0 ? <Button label="Karemi çek, birlikte açılsın" onPress={() => void answer()} busy={busy} /> : undefined}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 22, paddingVertical: 60 }}>
        <Animated.View entering={FadeIn.duration(1200)}>
          <T kind="title" accessibilityRole="header">{me?.user.name},</T>
        </Animated.View>
        <Animated.View entering={FadeIn.duration(1400).delay(900)}>
          <T style={{ fontSize: 19, lineHeight: 30 }}>{me?.surprise}</T>
        </Animated.View>
        <Animated.View entering={FadeIn.duration(1200).delay(2200)} style={{ gap: 14, alignItems: 'center', paddingTop: 16 }}>
          <HalfHearts size={96} left={false} right joined={false} />
          <T kind="small" center>{me?.partner?.name} ilk karesini bıraktı. Seninkiyle birlikte açılacak.</T>
        </Animated.View>
        <ErrorText>{error}</ErrorText>
        <QueueList />
      </View>
    </Screen>
  );
}
