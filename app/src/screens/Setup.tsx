import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useQueue } from '@/lib/queue';
import { useSession } from '@/lib/session';
import { HalfHearts } from '@/ui/Heart';
import { Button, ErrorText, Field, messageOf, T } from '@/ui/kit';
import { QueueList } from '@/ui/QueueList';
import { Screen } from '@/ui/Screen';

export function Setup() {
  const { me, call, refreshMe } = useSession();
  const { items, sentCount } = useQueue();
  const [message, setMessage] = useState(me?.surprise ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    refreshMe().catch(() => {});
  }, [sentCount, refreshMe]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await call('PUT', '/surprise', { message });
      await refreshMe();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  if (me?.surprise === null) {
    return (
      <Screen moon footer={<Button label="Mesajı kaydet" onPress={() => void save()} busy={busy} disabled={!message.trim()} />}>
        <View style={{ height: 60 }} />
        <T kind="title" accessibilityRole="header">Önce ona bir söz</T>
        <T>Uygulamayı ilk açtığında karşısına bu mesaj çıkacak. Acele etme, içinden geldiği gibi yaz.</T>
        <Field label="Mesajın" value={message} onChangeText={setMessage} multiline maxLength={1000}
          style={{ minHeight: 190, textAlignVertical: 'top' }} placeholder="İlk cümle en zoru…" />
        <ErrorText>{error}</ErrorText>
      </Screen>
    );
  }

  return (
    <Screen moon footer={items.length === 0 ? (
      <Button label="İlk kareyi çek" onPress={() => router.push({ pathname: '/kamera', params: { target: 'ilk' } })} />
    ) : undefined}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
        <HalfHearts size={96} left={items.length > 0} right={false} joined={false} />
        <T kind="title" accessibilityRole="header">Şimdi ilk karen</T>
        <T>Mesajının altında kilitli bekleyecek. O kendi karesini çekince ikisi birlikte açılacak.</T>
        <QueueList />
      </View>
    </Screen>
  );
}
