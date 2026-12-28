import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from 'react-native';
import { API_URL } from '@/lib/api';
import { monthName } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Meet, Month } from '@/lib/types';
import { Button, ErrorText, messageOf, Panel, T } from '@/ui/kit';
import { MeetCard } from '@/ui/MeetCard';
import { useSource } from '@/ui/PhotoViewer';
import { Screen } from '@/ui/Screen';
import { color } from '@/ui/theme';

function Collage({ month, version }: { month: string; version: number }) {
  const { token } = useSession();
  const source = useSource();
  const [busy, setBusy] = useState(false);
  const [ratio, setRatio] = useState(3 / 4);

  const save = async () => {
    setBusy(true);
    try {
      const { granted } = await requestPermissionsAsync(true);
      if (!granted) throw new Error('Fotoğraflara kaydetme izni verilmedi. Telefon ayarlarından açabilirsin.');
      const file = new File(Paths.cache, `kolaj-${month}.jpg`);
      if (file.exists) file.delete();
      await File.downloadFileAsync(`${API_URL}/collages/${month}`, file, { headers: { Authorization: `Bearer ${token}` } });
      await Asset.create(file.uri);
      Alert.alert('Kaydedildi', 'Kolaj fotoğraflarında.');
    } catch (e) {
      Alert.alert('Kaydedilemedi', messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel>
      <T kind="heading">Ayın kolajı</T>
      <Image source={source(`/collages/${month}?v=${version}`)} cachePolicy="none" contentFit="contain" transition={250}
        onLoad={(e) => setRatio(e.source.width / e.source.height)} accessibilityLabel={`${monthName(month)} kolajı`}
        style={{ width: '100%', aspectRatio: ratio, borderRadius: 12 }} />
      <Button quiet label="Fotoğraflara kaydet" onPress={() => void save()} busy={busy} />
    </Panel>
  );
}

export default function Album() {
  const { me, call } = useSession();
  const [months, setMonths] = useState<Month[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [album, setAlbum] = useState<{ month: string; meets: Meet[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const month = picked ?? months?.[0]?.month ?? null;
  const info = months?.find((m) => m.month === month);

  const load = useCallback(async () => {
    try {
      setMonths(await call<Month[]>('GET', '/months'));
      setError(null);
    } catch (e) {
      setError(messageOf(e));
    }
  }, [call]);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  useEffect(() => {
    if (!month) return;
    let live = true;
    call<Meet[]>('GET', `/album/${month}`)
      .then((meets) => live && setAlbum({ month, meets }))
      .catch((e) => live && setError(messageOf(e)));
    return () => {
      live = false;
    };
  }, [month, version, call]);

  const changed = () => {
    setVersion((v) => v + 1);
    void load();
  };

  return (
    <Screen title="Albüm">
      <ErrorText>{error}</ErrorText>
      {error ? <Button quiet label="Yeniden dene" onPress={changed} /> : null}
      {!months && !error ? <ActivityIndicator color={color.gold} style={{ marginTop: 60 }} /> : null}
      {months?.length === 0 ? (
        <T center style={{ paddingTop: 80, color: color.muted }}>İlk buluşmanız açılınca burada birikmeye başlayacak.</T>
      ) : null}
      {months && months.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
          {months.map((m) => {
            const on = m.month === month;
            return (
              <Pressable key={m.month} testID={m.month} onPress={() => setPicked(m.month)} accessibilityRole="button" accessibilityState={{ selected: on }}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22, backgroundColor: on ? color.gold : color.surface }}>
                <T kind="strong" style={{ color: on ? color.night : color.cream }}>{monthName(m.month)}</T>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
      {info ? (
        <View style={{ gap: 4 }}>
          {months!.length === 1 ? <T kind="title">{monthName(info.month)}</T> : null}
          <T style={{ color: color.muted }}>
            {info.count} buluşma{info.sealed > 0 ? `, ${info.sealed} kare karşılığını bekliyor` : ''}
          </T>
        </View>
      ) : null}
      {info?.collage ? <Collage key={info.month} month={info.month} version={version} /> : null}
      {album && album.month === month
        ? album.meets.map((m) => <MeetCard key={m.id} meet={m} partner={me?.partner?.name ?? 'O'} showDay onChanged={changed} />)
        : month && !error ? <ActivityIndicator color={color.gold} /> : null}
    </Screen>
  );
}
