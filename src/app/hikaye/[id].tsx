import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing, FadeInDown, FadeInUp, LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Curtain } from '@/components/Curtain';
import { SceneView } from '@/components/SceneView';
import { TimeTravel } from '@/components/TimeTravel';
import { Button, Display, IconButton, Press, StepBar, thud, tick } from '@/components/ui';
import { nextStory, storyById, type Camera, type Story } from '@/data';
import { SCENES } from '@/scenes';
import { useProgress } from '@/state/progress';
import { font } from '@/theme';

/** kapak: karar öncesi davet. Sonra hep aynı beş adım: rol, olay, karar, gerçek, ders. */
type Phase = 'kapak' | 'rol' | 'olay' | 'karar' | 'gercek' | 'ders';

const STEP: Record<Phase, number> = { kapak: -1, rol: 0, olay: 1, karar: 2, gercek: 3, ders: 4 };
/** Panelin üst kenarı, ekran yüksekliğine oranla. Yukarıda sahne görünür. */
const SHEET_TOP: Record<Phase, number> = { kapak: 0.56, rol: 0.4, olay: 0.56, karar: 0.2, gercek: 0.26, ders: 0.2 };
/** Karar kartlarının kaydırmadan sığdığı yükseklik. Kalan yer sahnenin. */
const CHOICES_H = 530;
const sheetTop = (phase: Phase, height: number) =>
  phase === 'karar' ? Math.max(height * SHEET_TOP.karar, Math.min(height * 0.4, height - CHOICES_H)) : height * SHEET_TOP[phase];
/** Kapalı perdede kararını okuma süresi */
const HOLD_MS = 1300;

export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = storyById(id);
  if (!story) return <Redirect href="/" />;
  // Başka bir hikâyeye geçince ekran baştan kurulsun.
  return <Player key={story.id} story={story} />;
}

function Player({ story }: { story: Story }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const calm = useReducedMotion();
  const { finish, done } = useProgress();
  const [phase, setPhase] = useState<Phase>('kapak');
  const [beat, setBeat] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [travelling, setTravelling] = useState(false);
  const [closed, setClosed] = useState(false);
  const { bg, ink, accent } = story;

  const top = useSharedValue(sheetTop('kapak', height));
  useEffect(() => {
    top.value = withTiming(sheetTop(phase, height), { duration: calm ? 0 : 650, easing: Easing.bezier(0.3, 0, 0.1, 1) });
  }, [calm, height, phase, top]);
  const sheet = useAnimatedStyle(() => ({ top: top.value }));

  const arrive = useCallback(() => {
    setPhase('rol');
    setTravelling(false);
  }, []);

  // Sahne, perde tam kapanınca arkada değişir. Sonra perde açılır.
  const [covered, setCovered] = useState(false);
  const cover = useCallback(() => {
    setPhase('gercek');
    setCovered(true);
  }, []);
  useEffect(() => {
    if (!covered) return;
    const t = setTimeout(() => {
      setCovered(false);
      setClosed(false);
      thud();
    }, HOLD_MS);
    return () => clearTimeout(t);
  }, [covered]);

  const decide = () => {
    if (pick === null || closed) return;
    thud();
    setClosed(true);
    finish(story.id, pick);
  };

  const forward = () => {
    if (phase === 'kapak') setTravelling(true);
    else if (phase === 'rol') setPhase('olay');
    else if (phase === 'olay' && beat < 2) setBeat(beat + 1);
    else if (phase === 'olay') setPhase('karar');
    else if (phase === 'karar') decide();
    else if (phase === 'gercek') setPhase('ders');
    else {
      const next = nextStory(done, story.id);
      if (next) router.replace({ pathname: '/hikaye/[id]', params: { id: next.id } });
      else router.back();
    }
  };

  const backward = () => {
    if (phase === 'rol') setPhase('kapak');
    else if (phase === 'olay' && beat > 0) setBeat(beat - 1);
    else if (phase === 'olay') setPhase('rol');
    else if (phase === 'karar') setPhase('olay');
    else if (phase === 'ders') setPhase('gercek');
  };

  const camera: Camera = phase === 'olay' ? story.beats[beat].c : phase === 'karar' || phase === 'gercek' ? story.beats[2].c : phase === 'ders' ? story.beats[0].c : phase === 'rol' ? [195, 250, 1.15] : [195, 230, 1];
  const more = nextStory(done, story.id);
  const label =
    phase === 'kapak' ? `${story.year} yılına git`
      : phase === 'rol' ? 'Hazırım'
        : phase === 'olay' ? (beat < 2 ? 'Devam' : 'Karar anı')
          : phase === 'karar' ? (pick === null ? 'Bir yol seç' : 'Kararım bu')
            : phase === 'gercek' ? 'Bundan ne öğreniriz?'
              : more ? 'Sıradaki hikâye' : 'Yola dön';
  const showBack = phase !== 'kapak' && phase !== 'gercek';

  return (
    <View style={[styles.root, { backgroundColor: bg }]}>
      <StatusBar style="light" />
      <SceneView scene={SCENES[story.id]} width={width} height={Math.round(height * 0.6)} visible={sheetTop(phase, height) + 20} camera={camera} rise />

      <View style={[styles.bar, { top: insets.top + 10 }]}>
        <IconButton name="close" label="Hikâyeden çık" onPress={() => router.back()} bg={ink} ink={bg} />
        {STEP[phase] >= 0 ? <StepBar step={STEP[phase]} bg={bg} ink={ink} /> : null}
      </View>

      <Animated.View style={[styles.sheet, { backgroundColor: bg }, sheet]}>
        <ScrollView key={`${phase}${beat}`} style={{ flex: 1 }} contentContainerStyle={styles.pad}>
          {phase === 'kapak' ? <Cover story={story} /> : null}
          {phase === 'rol' && !travelling ? <Role story={story} /> : null}
          {phase === 'olay' ? (
            <>
              <Animated.View entering={FadeInUp.duration(420)}><Display size={46} color={ink}>{story.beats[beat].h}</Display></Animated.View>
              <Animated.Text entering={FadeInUp.delay(140).duration(480)} style={[styles.beat, { color: ink }]}>{story.beats[beat].t}</Animated.Text>
            </>
          ) : null}
          {phase === 'karar' ? (
            <View accessibilityRole="radiogroup" style={{ gap: 12 }}>
              <Animated.View entering={FadeInUp.duration(420)}><Display size={50} color={ink} style={{ marginBottom: 6 }}>{story.q}</Display></Animated.View>
              {story.options.map((o, i) => {
                const on = pick === i;
                return (
                  <Animated.View key={o.t} entering={FadeInDown.delay(180 + i * 120).springify().mass(1).damping(15).stiffness(140)} layout={LinearTransition}>
                    <Press
                      role="radio" selected={on} onPress={() => setPick(i)}
                      style={[styles.option, { borderColor: ink, backgroundColor: on ? ink : 'transparent', opacity: pick === null || on ? 1 : 0.8 }]}
                    >
                      <Text style={[styles.optionTitle, { color: on ? bg : ink }]}>{o.t}</Text>
                      <Text style={[styles.optionWhy, { color: on ? bg : ink }]}>{o.w}</Text>
                    </Press>
                  </Animated.View>
                );
              })}
            </View>
          ) : null}
          {phase === 'gercek' ? <Truth story={story} pick={pick ?? 0} open={!closed} /> : null}
          {phase === 'ders' ? <Lesson story={story} /> : null}
        </ScrollView>

        {phase === 'olay' ? (
          <View style={styles.beatDots} accessible accessibilityLabel={`Sahne ${beat + 1} / 3`}>
            {[0, 1, 2].map((i) => (
              <Animated.View key={i} layout={LinearTransition} style={[styles.beatDot, { width: i === beat ? 34 : 10, backgroundColor: ink, opacity: i <= beat ? 1 : 0.3 }]} />
            ))}
          </View>
        ) : null}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
          {showBack ? <IconButton name="back" label="Bir adım geri" onPress={backward} bg={bg} ink={ink} /> : null}
          <Button title={label} onPress={forward} disabled={(phase === 'karar' && pick === null) || travelling || closed} bg={ink} ink={bg} style={{ flex: 1 }} />
        </View>
      </Animated.View>

      {travelling ? <TimeTravel year={story.year} place={story.place} bg={accent} ink={onColor(accent)} onArrive={arrive} /> : null}
      <Curtain closed={closed} onClosed={cover}>{pick === null ? '' : story.options[pick].t}</Curtain>
    </View>
  );
}

/** Vurgu renginin üstünde okunacak yazı rengi. */
function onColor(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.22 ? '#17131D' : '#FFFFFF';
}

function Cover({ story }: { story: Story }) {
  return (
    <>
      <Animated.Text entering={FadeInUp.delay(350).duration(400)} style={[styles.meta, { color: story.ink }]}>{story.year}, {story.place}</Animated.Text>
      <Animated.View entering={FadeInUp.delay(470).duration(450)}><Display size={58} color={story.ink}>{story.title}</Display></Animated.View>
      <Animated.Text entering={FadeInUp.delay(620).duration(450)} style={[styles.beat, { color: story.ink }]}>{story.hook}</Animated.Text>
    </>
  );
}

function Role({ story }: { story: Story }) {
  const rows = [['Amacın', story.goal], ['Bilmen gereken', story.know]];
  return (
    <>
      <Animated.View entering={FadeInUp.duration(450)}><Display size={42} color={story.ink}>{story.role}</Display></Animated.View>
      {rows.map(([name, text], i) => (
        <Animated.View key={name} entering={FadeInDown.delay(260 + i * 200).duration(450)} style={[styles.fact, { borderColor: story.ink }]}>
          <Text style={[styles.factName, { color: story.ink }]}>{name}</Text>
          <Text style={[styles.body, { color: story.ink }]}>{text}</Text>
        </Animated.View>
      ))}
    </>
  );
}

function Truth({ story, pick, open }: { story: Story; pick: number; open: boolean }) {
  const { bg, ink } = story;
  // Perde kapalıyken yazılar hazır bekler, açılınca sırayla gelir.
  if (!open) return null;
  const same = pick === story.real;
  return (
    <>
      <Animated.Text entering={FadeInUp.delay(250).duration(350)} style={[styles.meta, { color: ink }]}>{story.you}</Animated.Text>
      <Animated.View entering={FadeInUp.delay(400).springify().mass(1).damping(15).stiffness(140)}><Display size={64} color={ink}>{story.person}</Display></Animated.View>
      <Animated.View entering={FadeInDown.delay(650).duration(450)} style={[styles.card, { backgroundColor: ink }]}>
        <Text style={[styles.cardSmall, { color: bg }]}>Senin kararın: {story.options[pick].t}</Text>
        {same ? null : <Text style={[styles.cardSmall, { color: bg }]}>Gerçekteki karar: {story.options[story.real].t}</Text>}
        <Text style={[styles.cardBig, { color: bg }]}>{story.options[pick].e}</Text>
      </Animated.View>
      <Animated.Text entering={FadeInDown.delay(850).duration(450)} style={[styles.body, { color: ink }]}>{story.happened}</Animated.Text>
      {story.after.map(([when, what], i) => (
        <Animated.View key={when} entering={FadeInDown.delay(1000 + i * 160).duration(450)} style={[styles.after, { borderColor: ink }]}>
          <Text style={[styles.when, { color: ink }]}>{when}</Text>
          <Text style={[styles.body, { color: ink, flex: 1 }]}>{what}</Text>
        </Animated.View>
      ))}
    </>
  );
}

function Lesson({ story }: { story: Story }) {
  const { bg, ink } = story;
  return (
    <>
      <Animated.View entering={FadeInUp.duration(450)}><Display size={52} color={ink}>{story.lesson}</Display></Animated.View>
      <Animated.Text entering={FadeInUp.delay(160).duration(450)} style={[styles.body, { color: ink }]}>{story.lessonText}</Animated.Text>
      <Animated.View entering={FadeInDown.delay(340).springify().mass(1).damping(15).stiffness(140)} style={[styles.card, { backgroundColor: ink }]}>
        <Text style={[styles.cardBig, { color: bg }]}>{story.ask}</Text>
      </Animated.View>
      <View style={[styles.fact, { borderColor: ink }]}>
        <Text style={[styles.factName, { color: ink }]}>Ne kadar eminiz?</Text>
        <Text style={[styles.body, { color: ink }]}>{story.sure}</Text>
        {story.sources.map(([name, url]) => (
          <Text
            key={url} accessibilityRole="link" style={[styles.link, { color: ink }]}
            onPress={() => { tick(); Linking.openURL(url).catch(() => {}); }}
          >
            {name}
          </Text>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  bar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 5 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  pad: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 16, gap: 14 },
  footer: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingTop: 8, alignItems: 'center' },
  meta: { fontFamily: font.bold, fontSize: 18, lineHeight: 24 },
  beat: { fontFamily: font.body, fontSize: 20, lineHeight: 29 },
  body: { fontFamily: font.body, fontSize: 18, lineHeight: 26 },
  fact: { borderTopWidth: 2, paddingTop: 12, gap: 4 },
  factName: { fontFamily: font.bold, fontSize: 18, lineHeight: 24 },
  option: { borderWidth: 2.5, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, gap: 3 },
  optionTitle: { fontFamily: font.bold, fontSize: 21, lineHeight: 26 },
  optionWhy: { fontFamily: font.body, fontSize: 17, lineHeight: 23 },
  card: { borderRadius: 12, padding: 18, gap: 4 },
  cardSmall: { fontFamily: font.semi, fontSize: 16, lineHeight: 22 },
  cardBig: { fontFamily: font.bold, fontSize: 20, lineHeight: 27 },
  after: { flexDirection: 'row', gap: 14, borderTopWidth: 2, paddingTop: 10, alignItems: 'baseline' },
  when: { width: 92, fontFamily: font.display, fontSize: 26, lineHeight: 28 },
  link: { fontFamily: font.semi, fontSize: 17, lineHeight: 24, paddingVertical: 10, textDecorationLine: 'underline' },
  beatDots: { flexDirection: 'row', gap: 6, justifyContent: 'center', paddingVertical: 8 },
  beatDot: { height: 10, borderRadius: 5 },
});
