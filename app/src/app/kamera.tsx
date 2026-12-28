import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Image as RNImage, KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueue } from '@/lib/queue';
import { useSession } from '@/lib/session';
import type { Camera } from '@/lib/types';
import { Button, ErrorText, Field, IconButton, messageOf, T } from '@/ui/kit';
import { color, space } from '@/ui/theme';

// Simülatörde kamera yok. Yalnız geliştirme derlemesinde ve açıkça istenirse örnek görsel kullanılır.
const FAKE = __DEV__ && process.env.EXPO_PUBLIC_FAKE_CAMERA === '1';

export default function CameraScreen() {
  const { target, day = '', kilit } = useLocalSearchParams<{ target: string; day?: string; kilit?: string }>();
  const lock: Camera | null = kilit === 'front' || kilit === 'back' ? kilit : null;
  const inset = useSafeAreaInsets();
  const { me } = useSession();
  const { add } = useQueue();
  const [permission, ask] = useCameraPermissions();
  const [facing, setFacing] = useState<Camera>(lock ?? 'front');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<{ uri: string; camera: Camera } | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const camera = useRef<CameraView>(null);

  const shoot = async () => {
    setBusy(true);
    setError(null);
    try {
      const raw = FAKE
        ? RNImage.resolveAssetSource(require('../../assets/icon.png'))?.uri
        : (await camera.current?.takePictureAsync({ quality: 0.9 }))?.uri;
      if (!raw) throw new Error('Kare çekilemedi, yeniden dene.');
      const image = await ImageManipulator.manipulate(raw).renderAsync();
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
      const small = scale < 1
        ? await ImageManipulator.manipulate(image).resize({ width: Math.round(image.width * scale) }).renderAsync()
        : image;
      const saved = await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
      setPhoto({ uri: saved.uri, camera: facing });
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (!photo) return;
    setBusy(true);
    try {
      await add({ uri: photo.uri, target, day, camera: photo.camera, note });
      router.back();
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };

  const close = <IconButton name="close" label="Kapat" onPress={() => router.back()} />;
  const frame = { flex: 1, backgroundColor: color.deep, paddingTop: inset.top + 4, paddingBottom: inset.bottom + 16, paddingHorizontal: space };

  if (!FAKE && !permission) return <View style={frame} />;
  if (!FAKE && !permission?.granted) {
    return (
      <View style={frame}>
        <View style={{ alignItems: 'flex-end' }}>{close}</View>
        <View style={{ flex: 1, justifyContent: 'center', gap: 16 }}>
          <T kind="title">Kamera izni gerekiyor</T>
          <T>Kareler yalnız o an kamerayla çekiliyor, galeriden seçilemiyor.</T>
          {permission?.canAskAgain
            ? <Button label="İzin ver" onPress={() => void ask()} />
            : <Button label="Ayarları aç" onPress={() => void Linking.openSettings()} />}
        </View>
      </View>
    );
  }

  if (photo) {
    return (
      // Kaçınma kendi alt boşluğunu yazdığı için kenar boşlukları içteki kutuda durur.
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.deep }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={frame}>
        <View style={{ alignItems: 'flex-end' }}>{close}</View>
        <Image source={{ uri: photo.uri }} style={styles.view} contentFit="cover" accessibilityLabel="Çektiğin kare" />
        <View style={{ gap: 12, paddingTop: 14 }}>
          <Field label="Kısa not (istersen)" value={note} onChangeText={setNote} maxLength={140} returnKeyType="done" />
          <ErrorText>{error}</ErrorText>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}><Button quiet label="Yeniden çek" onPress={() => { setReady(false); setPhoto(null); }} disabled={busy} /></View>
            <View style={{ flex: 1 }}><Button label="Gönder" onPress={() => void send()} busy={busy} /></View>
          </View>
        </View>
        </View>
      </KeyboardAvoidingView>
    );
  }

  const canShoot = (ready || FAKE) && !busy;
  return (
    <View style={frame}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <T kind="strong" style={{ flex: 1 }}>
          {lock ? `${me?.partner?.name ?? 'O'} ${lock === 'front' ? 'ön' : 'arka'} kamerayla çekti, sıra sende` : 'Şu anı çek'}
        </T>
        {close}
      </View>
      <View style={[styles.view, { overflow: 'hidden', backgroundColor: color.surface }]}>
        {FAKE ? null : (
          <CameraView ref={camera} style={{ flex: 1 }} facing={facing} mirror={facing === 'front'}
            onCameraReady={() => setReady(true)}
            onMountError={() => setError('Kamera açılamadı. Başka bir uygulama kullanıyor olabilir.')} />
        )}
      </View>
      <ErrorText>{error}</ErrorText>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingTop: 18 }}>
        <View style={{ width: 70 }} />
        <Pressable testID="Kareyi çek" accessibilityRole="button" accessibilityLabel="Kareyi çek" disabled={!canShoot} onPress={() => void shoot()}
          style={({ pressed }) => [styles.shutter, { opacity: !canShoot ? 0.4 : pressed ? 0.7 : 1 }]}>
          <View style={styles.shutterIn} />
        </Pressable>
        <View style={{ width: 70, alignItems: 'flex-end' }}>
          {lock ? null : (
            <IconButton name="flip" label={facing === 'front' ? 'Arka kameraya geç' : 'Ön kameraya geç'}
              onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))} />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  view: { flex: 1, borderRadius: 24 },
  shutter: { width: 78, height: 78, borderRadius: 39, borderWidth: 3, borderColor: color.gold, padding: 6 },
  shutterIn: { flex: 1, borderRadius: 33, backgroundColor: color.cream },
});
