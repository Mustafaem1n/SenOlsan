import { Image } from 'expo-image';
import { useState } from 'react';
import { Alert, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API_URL } from '@/lib/api';
import { clock } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Frame } from '@/lib/types';
import { Button, IconButton, messageOf, T } from './kit';
import { color, space } from './theme';

const EMOJIS = ['❤️', '😍', '😂', '🥹', '🔥', '🤲'];

export function useSource() {
  const { token } = useSession();
  return (path: string) => ({ uri: API_URL + path, headers: { Authorization: `Bearer ${token}` } });
}

export function PhotoViewer({ frame, name, onClose, onChanged }: {
  frame: Frame; name: string; onClose: () => void; onChanged: () => void;
}) {
  const inset = useSafeAreaInsets();
  const source = useSource();
  const { call } = useSession();
  const [reaction, setReaction] = useState(frame.reaction);
  const [busy, setBusy] = useState(false);

  const react = async (emoji: string) => {
    const before = reaction;
    const next = before === emoji ? null : emoji;
    setReaction(next);
    try {
      await call('PUT', `/frames/${frame.id}/reaction`, { emoji: next });
      onChanged();
    } catch (e) {
      setReaction(before);
      Alert.alert('Tepki gönderilemedi', messageOf(e));
    }
  };

  const remove = () => Alert.alert('Kare silinsin mi?', 'İkinizin albümünden de silinir ve geri getirilemez.', [
    { text: 'Vazgeç', style: 'cancel' },
    {
      text: 'Kareyi sil', style: 'destructive', onPress: async () => {
        setBusy(true);
        try {
          await call('DELETE', `/frames/${frame.id}`);
          onChanged();
          onClose();
        } catch (e) {
          setBusy(false);
          Alert.alert('Silinemedi', messageOf(e));
        }
      },
    },
  ]);

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: color.deep, paddingTop: inset.top, paddingBottom: inset.bottom + 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: space, paddingRight: 8 }}>
          <T kind="strong" style={{ flex: 1 }}>{name} · {clock(frame.createdAt)}</T>
          <IconButton name="close" label="Kapat" onPress={onClose} />
        </View>
        <Image source={source(`/photos/${frame.id}`)} style={{ flex: 1 }} contentFit="contain" transition={150} accessibilityLabel={`${name} karesi`} />
        <View style={{ paddingHorizontal: space, paddingTop: 14, gap: 14 }}>
          {frame.note ? <T center>{frame.note}</T> : null}
          {frame.mine ? (
            <>
              {reaction ? <T center kind="heading">{reaction}</T> : null}
              <Button quiet label="Kareyi sil" onPress={remove} busy={busy} />
            </>
          ) : (
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 4 }}>
              {EMOJIS.map((e) => (
                <Pressable key={e} testID={`tepki-${e}`} onPress={() => void react(e)} accessibilityRole="button" accessibilityLabel={`${e} tepkisi`}
                  accessibilityState={{ selected: reaction === e }}
                  style={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: reaction === e ? color.line : 'transparent' }}>
                  <T style={{ fontSize: 27, lineHeight: 34 }}>{e}</T>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
