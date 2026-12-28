import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { cameraName, clock, dayName, kindName } from '@/lib/format';
import type { Frame, Meet } from '@/lib/types';
import { HalfHearts } from './Heart';
import { Button, Icon, Panel, T } from './kit';
import { PhotoViewer, useSource } from './PhotoViewer';
import { color } from './theme';

function Tile({ frame, name, open, onOpen }: { frame: Frame | undefined; name: string; open: boolean; onOpen: (f: Frame) => void }) {
  const source = useSource();
  const visible = frame && !frame.locked && !frame.deleted && frame.id !== null;
  return (
    <View style={{ flex: 1, gap: 8 }}>
      {visible ? (
        <Pressable testID={`foto-${name}`} accessibilityRole="imagebutton" accessibilityLabel={`${name}, kareyi büyüt`} onPress={() => onOpen(frame)}>
          <Image source={source(`/photos/${frame.id}`)} style={styles.photo} contentFit="cover" transition={250} />
          {frame.reaction ? <View style={styles.reaction}><T>{frame.reaction}</T></View> : null}
        </Pressable>
      ) : (
        <View style={[styles.photo, styles.empty]}>
          {frame?.deleted ? <T kind="small" center>Bu kare silindi</T>
            : open ? <T kind="small" center>O gün kare atılmadı</T> : <Icon name="lock" size={30} tint={color.muted} />}
        </View>
      )}
      <T kind="small">{name}{frame ? ` · ${clock(frame.createdAt)}` : ''}</T>
      {visible && frame.note ? <T>{frame.note}</T> : null}
    </View>
  );
}

export function MeetCard({ meet, partner, sealed = false, showDay = false, onReveal, onChanged }: {
  meet: Meet; partner: string;
  /** Açıldı ama bu telefonda henüz görülmedi. */
  sealed?: boolean;
  showDay?: boolean; onReveal?: () => void; onChanged: () => void;
}) {
  const [joining, setJoining] = useState(false);
  const [viewing, setViewing] = useState<Frame | null>(null);
  const mine = meet.frames.find((f) => f.mine);
  const theirs = meet.frames.find((f) => !f.mine);
  const label = `${kindName[meet.kind]}${showDay ? ` · ${dayName(meet.day)}` : ''}`;

  if (meet.state === 'sira-sende') {
    return (
      <Panel>
        <T kind="small">{label}</T>
        <View style={{ alignItems: 'center', gap: 10, paddingVertical: 8 }}>
          <HalfHearts size={84} left={false} right joined={false} />
          <T kind="heading" center>Sıra sende</T>
          <T center style={{ color: color.muted }}>
            {partner} {clock(meet.createdAt)} sularında {meet.camera === 'front' ? 'ön' : 'arka'} kamerayla çekti. Sen de çekince açılacak.
          </T>
        </View>
        <Button label={`${cameraName(meet.camera)}yla karşılık ver`} onPress={() =>
          router.push({ pathname: '/kamera', params: { target: String(meet.id), kilit: meet.camera } })} />
      </Panel>
    );
  }

  if (meet.state === 'acik' && sealed) {
    return (
      <Pressable testID="ac" accessibilityRole="button" accessibilityLabel="Kalpleri buluştur ve kareleri aç" disabled={joining}
        onPress={() => {
          setJoining(true);
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        }}>
        <Panel>
          <T kind="small">{label}</T>
          <View style={{ alignItems: 'center', gap: 12, paddingVertical: 26 }}>
            <HalfHearts size={110} left right joined={joining} animate onJoined={() => {
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              onReveal?.();
            }} />
            <T kind="heading" center>{joining ? 'Kalpler buluştu' : 'İki kare de hazır'}</T>
            <T center style={{ color: color.muted }}>{joining ? ' ' : 'Açmak için dokun'}</T>
          </View>
        </Panel>
      </Pressable>
    );
  }

  return (
    <Panel>
      <T kind="small">{label}</T>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Tile frame={mine} name="Sen" open={meet.state === 'acik'} onOpen={setViewing} />
        <Tile frame={theirs} name={partner} open={meet.state === 'acik'} onOpen={setViewing} />
      </View>
      {meet.state === 'bekliyor' ? <T kind="small" center>Nasipse az sonra. {partner} karşılık verince ikisi birden açılacak.</T> : null}
      {viewing ? <PhotoViewer frame={viewing} name={viewing.mine ? 'Sen' : partner} onClose={() => setViewing(null)} onChanged={onChanged} /> : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: 14, backgroundColor: color.night },
  empty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: color.line, padding: 10 },
  reaction: { position: 'absolute', right: 8, bottom: 8, minWidth: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: color.night },
});
