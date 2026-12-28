import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Alert, View } from 'react-native';
import { queuedPhotoUri, useQueue, type QueueItem } from '@/lib/queue';
import { Button, Panel, T } from './kit';

function Item({ item }: { item: QueueItem }) {
  const { sending, flush, discard, resendAsExtra } = useQueue();
  const { problem, clientId } = item;
  const wrongCamera = problem?.code === 'kamera-kilitli';
  const canBeExtra = problem && ['sure-doldu', 'zaten-attin', 'bulunamadi'].includes(problem.code) && item.target !== 'ilk';

  const remove = () => Alert.alert('Bu kareden vazgeçilsin mi?', 'Henüz gönderilmedi, telefondan silinecek.', [
    { text: 'Kalsın', style: 'cancel' },
    { text: 'Vazgeç ve sil', style: 'destructive', onPress: () => discard(clientId) },
  ]);

  return (
    <Panel>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <Image source={{ uri: queuedPhotoUri(clientId) }} style={{ width: 60, height: 80, borderRadius: 10 }} contentFit="cover" />
        <View style={{ flex: 1, gap: 4 }}>
          <T kind="strong">{problem ? 'Kare gönderilemedi' : sending ? 'Kare gönderiliyor' : 'Kare bağlantı bekliyor'}</T>
          <T kind="small">{problem ? problem.message : sending ? 'Birazdan yerine ulaşır.' : 'Telefonunda duruyor, bağlantı gelince kendiliğinden gider.'}</T>
        </View>
      </View>
      {wrongCamera ? (
        <Button label="Yeniden çek" onPress={() => {
          discard(clientId);
          router.push({ pathname: '/kamera', params: { target: item.target, day: item.day, kilit: item.camera === 'front' ? 'back' : 'front' } });
        }} />
      ) : null}
      {canBeExtra ? <Button label="Ekstra kare olarak gönder" onPress={() => void resendAsExtra(clientId)} /> : null}
      {problem ? <Button quiet label="Vazgeç" onPress={remove} />
        : !sending ? <Button quiet label="Şimdi dene" onPress={() => void flush()} /> : null}
    </Panel>
  );
}

export function QueueList() {
  const { items } = useQueue();
  return items.map((i) => <Item key={i.clientId} item={i} />);
}
