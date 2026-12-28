import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { memo } from 'react';
import { SectionList, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { SceneThumb, SceneView } from '@/components/SceneView';
import { Button, Display, Icon, IconButton, Press } from '@/components/ui';
import { CHAPTERS, STORIES, type Camera, type Story } from '@/data';
import { SCENES } from '@/scenes';
import { useProgress } from '@/state/progress';
import { color, font } from '@/theme';

const ROW = 136;
const NODE = 96;
const EDGE = 20 + NODE / 2;
const HERO_CAM: Camera = [195, 262, 1];

/** Yol, düğümler arasında sağa sola kıvrılır. Her satır eğrinin kendi payını çizer. */
const StopRow = memo(function StopRow({ story, index, last, width, pick, isNext, tint, onOpen }: {
  story: Story; index: number; last: boolean; width: number; pick: number | undefined; isNext: boolean; tint: string; onOpen: (id: string) => void;
}) {
  const left = index % 2 === 0;
  const x = left ? EDGE : width - EDGE;
  const mid = width / 2;
  const isDone = pick !== undefined;
  const trail =
    (index > 0 ? `M${mid} 0Q${x} 0 ${x} ${ROW / 2}` : `M${x} ${ROW / 2}`) + (last ? '' : `M${x} ${ROW / 2}Q${x} ${ROW} ${mid} ${ROW}`);
  return (
    <View style={{ height: ROW }}>
      <Svg width={width} height={ROW} style={StyleSheet.absoluteFill}>
        <Path d={trail} fill="none" stroke={isDone ? tint : color.line} strokeWidth={5} strokeDasharray={isDone ? undefined : '2 12'} strokeLinecap="round" />
      </Svg>
      <Press
        onPress={() => onOpen(story.id)}
        label={`${story.title}, ${story.year}, ${story.place}. ${isDone ? `Tamamlandı, ${story.person}` : isNext ? 'Sıradaki hikâye' : ''}`}
        style={[styles.stop, { flexDirection: left ? 'row' : 'row-reverse' }]}
      >
        <View style={[styles.node, { borderColor: isDone || isNext ? tint : color.line }]}>
          <SceneThumb scene={SCENES[story.id]} size={NODE - 10} />
          {isDone ? (
            <Animated.View entering={ZoomIn.springify().mass(1).damping(15).stiffness(140)} style={[styles.badge, { backgroundColor: tint }]}>
              <Icon name="check" color="#17131D" size={18} />
            </Animated.View>
          ) : null}
        </View>
        <View style={[styles.stopText, { alignItems: left ? 'flex-start' : 'flex-end' }]}>
          <Text style={[styles.stopYear, { color: tint }]}>{story.year}</Text>
          <Text style={[styles.stopTitle, { textAlign: left ? 'left' : 'right' }]}>{story.title}</Text>
          {isDone || isNext ? <Text style={styles.stopNote}>{isDone ? story.person : 'Sıradaki'}</Text> : null}
        </View>
      </Press>
    </View>
  );
});

export default function Path30() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { done, next } = useProgress();
  const count = Object.keys(done).length;
  const open = (id: string) => router.push({ pathname: '/hikaye/[id]', params: { id } });
  const heroW = width - 32;

  const header = (
    <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, gap: 16 }}>
      <View style={styles.top}>
        <View>
          <Display size={46} color={color.paper}>Sen Olsan</Display>
          <Text style={styles.count}>{count === 0 ? '30 hikâye seni bekliyor' : `${count} / ${STORIES.length} karar verdin`}</Text>
        </View>
        <IconButton name="book" label="Defterim" onPress={() => router.push('/defter')} bg={color.nightSoft} ink={color.paper} />
      </View>
      {next ? (
        <Animated.View key={next.id} entering={FadeInDown.springify().mass(1).damping(15).stiffness(140)} style={[styles.hero, { backgroundColor: next.bg }]}>
          <SceneView scene={SCENES[next.id]} width={heroW} height={Math.min(heroW * 0.78, 340)} camera={HERO_CAM} rise />
          <View style={styles.heroText}>
            <Text style={[styles.heroMeta, { color: next.ink }]}>{next.year}, {next.place}</Text>
            <Display size={42} color={next.ink}>{next.title}</Display>
            <Text style={[styles.heroHook, { color: next.ink }]}>{next.hook}</Text>
            <Button title={count === 0 ? 'İlk hikâyene gir' : 'Sıradaki hikâyeye gir'} onPress={() => open(next.id)} bg={next.ink} ink={next.bg} style={{ marginTop: 6 }} />
          </View>
        </Animated.View>
      ) : (
        <View style={[styles.hero, styles.heroText, { backgroundColor: color.gold }]}>
          <Display size={42} color={color.night}>30 kararın hepsini verdin</Display>
          <Text style={[styles.heroHook, { color: color.night }]}>Aynı hikâyeye bir daha girip başka bir yol deneyebilirsin. Aldığın dersler defterinde.</Text>
          <Button title="Defterimi aç" onPress={() => router.push('/defter')} bg={color.night} ink={color.gold} />
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SectionList
        sections={CHAPTERS.map((c) => ({ ...c, data: c.stories }))}
        keyExtractor={(s) => s.id}
        extraData={done}
        stickySectionHeadersEnabled={false}
        initialNumToRender={6}
        windowSize={5}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        renderSectionHeader={({ section }) => {
          const n = section.stories.filter((s) => done[s.id] !== undefined).length;
          return (
            <View style={styles.section}>
              <View style={styles.sectionRow}>
                <Display size={36} color={section.color} style={{ flex: 1 }}>{section.name}</Display>
                <Text style={[styles.sectionCount, { color: section.color }]}>{n} / {section.stories.length}</Text>
              </View>
              <Text style={styles.sectionLine}>{section.line}</Text>
            </View>
          );
        }}
        renderItem={({ item, index, section }) => (
          <StopRow
            story={item} index={index} last={index === section.stories.length - 1} width={width} tint={section.color}
            pick={done[item.id]} isNext={next?.id === item.id} onOpen={open}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.night },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { fontFamily: font.semi, fontSize: 17, lineHeight: 22, color: color.muted },
  hero: { borderRadius: 18, overflow: 'hidden' },
  heroText: { padding: 18, gap: 6 },
  heroMeta: { fontFamily: font.bold, fontSize: 17, lineHeight: 22 },
  heroHook: { fontFamily: font.body, fontSize: 18, lineHeight: 25 },
  section: { paddingHorizontal: 20, paddingTop: 40, paddingBottom: 10, gap: 2 },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  sectionCount: { fontFamily: font.bold, fontSize: 18 },
  sectionLine: { fontFamily: font.body, fontSize: 17, lineHeight: 24, color: color.muted },
  stop: { flex: 1, alignItems: 'center', gap: 14, paddingHorizontal: 20 },
  node: { width: NODE, height: NODE, borderRadius: NODE / 2, borderWidth: 5, backgroundColor: color.night },
  badge: { position: 'absolute', right: -6, bottom: -6, width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: color.night, alignItems: 'center', justifyContent: 'center' },
  stopText: { flex: 1, backgroundColor: color.night, paddingVertical: 4 },
  stopYear: { fontFamily: font.display, fontSize: 26, lineHeight: 28 },
  stopTitle: { fontFamily: font.bold, fontSize: 19, lineHeight: 24, color: color.paper },
  stopNote: { fontFamily: font.body, fontSize: 16, lineHeight: 22, color: color.muted },
});
