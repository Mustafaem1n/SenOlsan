import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking } from 'react-native';
import { askNotify, cancelNotifications, notifyState, syncNotifications, type NotifyState } from '@/lib/notifications';
import { useQueue } from '@/lib/queue';
import { useSession } from '@/lib/session';
import type { Slot } from '@/lib/types';
import { Button, ErrorText, messageOf, Panel, T } from '@/ui/kit';
import { Screen } from '@/ui/Screen';

export default function Settings() {
  const { me, call, signOut } = useSession();
  const { items } = useQueue();
  const [notify, setNotify] = useState<NotifyState | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const check = useCallback(() => {
    notifyState().then(setNotify).catch(() => {});
  }, []);

  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => sub.remove();
  }, [check]);

  const allow = async () => {
    try {
      const state = await askNotify();
      setNotify(state);
      if (state === 'acik') await syncNotifications(await call<Slot[]>('GET', '/schedule'));
    } catch (e) {
      setError(messageOf(e));
    }
  };

  const createCode = async () => {
    setError(null);
    try {
      setCode((await call<{ code: string }>('POST', '/codes', { kind: 'login' })).code);
    } catch (e) {
      setError(messageOf(e));
    }
  };

  const leave = () => Alert.alert('Çıkış yapılsın mı?',
    `Yeniden girmek için telefon koduna ihtiyacın olacak, önce onu al.${items.length ? ' Gönderilmemiş karelerin bu telefonda bekleyecek.' : ''}`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Çıkış yap', style: 'destructive', onPress: () => {
          void cancelNotifications().catch(() => {});
          void signOut();
        },
      },
    ]);

  return (
    <Screen title="Ayarlar">
      <ErrorText>{error}</ErrorText>
      <Panel>
        <T kind="heading">{me?.partner ? `${me.user.name} ve ${me.partner.name}` : me?.user.name}</T>
        <T>Kareleri yalnız ikiniz görebilirsiniz. Hepsi kendi sunucunuzda duruyor.</T>
      </Panel>
      <Panel>
        <T kind="heading">Bildirim</T>
        <T>{notify === 'acik' ? 'Açık. Günde bir kez, ikinize aynı anda gelir. 30 gün uygulamaya girmezsen durur.'
          : 'Kapalı. Açmazsan günün anını ancak uygulamaya girince görürsün.'}</T>
        {notify === 'sorulmadi' ? <Button label="Bildirimlere izin ver" onPress={() => void allow()} /> : null}
        {notify === 'kapali' ? <Button label="Telefon ayarlarını aç" onPress={() => void Linking.openSettings()} /> : null}
      </Panel>
      <Panel>
        <T kind="heading">Telefon değiştirme</T>
        <T>Yeni telefonda bu kodu yaz. Girince bu telefondaki oturum kapanır, kareler olduğu gibi kalır.</T>
        {code ? <T kind="title" center selectable>{code}</T> : null}
        <Button quiet label={code ? 'Yeni kod oluştur' : 'Telefon kodu oluştur'} onPress={() => void createCode()} />
      </Panel>
      <Button quiet label="Çıkış yap" onPress={leave} />
    </Screen>
  );
}
