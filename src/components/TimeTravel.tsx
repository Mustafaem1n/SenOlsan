import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { font } from '@/theme';

const DIGIT_H = 132;
const DIGIT_W = 68;
const TRAVEL_MS = 2600;
/** Yıl okunabilsin diye varıştan sonraki bekleme */
const HOLD_MS = 650;

/** Kilometre sayacı gibi, bugünden geçmişe doğru dönen tek hane. */
function Reel({ from, to, turns, delay, ink, calm, onStop }: {
  from: number; to: number; turns: number; delay: number; ink: string; calm: boolean; onStop?: () => void;
}) {
  const steps = turns * 10 + ((from - to + 10) % 10);
  const y = useSharedValue(calm ? steps : 0);

  useEffect(() => {
    const spin = { duration: calm ? 0 : 1700, easing: Easing.bezier(0.35, 0, 0.1, 1) };
    y.value = withDelay(calm ? 0 : delay, withTiming(steps, spin, (finished) => {
      if (finished && onStop) scheduleOnRN(onStop);
    }));
  }, [calm, delay, onStop, steps, y]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -y.value * DIGIT_H }] }));
  return (
    <View style={styles.reel}>
      <Animated.View style={style}>
        {Array.from({ length: steps + 1 }, (_, i) => (
          <Text key={i} allowFontScaling={false} style={[styles.digit, { color: ink }]}>{(((from - i) % 10) + 10) % 10}</Text>
        ))}
      </Animated.View>
    </View>
  );
}

function Ring({ i, time, ink }: { i: number; time: SharedValue<number>; ink: string }) {
  const style = useAnimatedStyle(() => {
    const f = (time.value * 2.4 + i / 6) % 1;
    return { opacity: Math.sin(f * Math.PI) * 0.35, transform: [{ scale: 0.15 + f * f * 3.4 }] };
  });
  return <Animated.View style={[styles.ring, { borderColor: ink }, style]} />;
}

/** Kapaktan sahneye geçiş: yıl sayacı geri sararken halkaların içinden geçilir. */
export function TimeTravel({ year, place, bg, ink, onArrive }: { year: number; place: string; bg: string; ink: string; onArrive: () => void }) {
  const calm = useReducedMotion();
  const time = useSharedValue(0);
  const now = String(new Date().getFullYear());
  const target = String(year);
  const [stopped, setStopped] = useState(false);
  const stop = useCallback(() => setStopped(true), []);

  useEffect(() => {
    if (!stopped) return;
    const t = setTimeout(onArrive, HOLD_MS);
    return () => clearTimeout(t);
  }, [onArrive, stopped]);

  useEffect(() => {
    if (!calm) time.value = withTiming(1, { duration: TRAVEL_MS, easing: Easing.inOut(Easing.quad) });
  }, [calm, time]);

  return (
    <Animated.View entering={FadeIn.duration(260)} exiting={FadeOut.duration(420)} style={[StyleSheet.absoluteFill, styles.fill, { backgroundColor: bg }]}>
      {calm ? null : Array.from({ length: 6 }, (_, i) => <Ring key={i} i={i} time={time} ink={ink} />)}
      <View style={styles.reels} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${year}, ${place}`}>
        {target.split('').map((digit, i) => (
          <Reel key={i} from={Number(now[i])} to={Number(digit)} turns={i} delay={120 + i * 90} ink={ink} calm={calm} onStop={i === target.length - 1 ? stop : undefined} />
        ))}
      </View>
      <Animated.Text entering={FadeIn.delay(calm ? 0 : 1500).duration(400)} style={[styles.place, { color: ink }]}>{place}</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', zIndex: 15 },
  reels: { flexDirection: 'row' },
  reel: { width: DIGIT_W, height: DIGIT_H, overflow: 'hidden' },
  digit: { height: DIGIT_H, lineHeight: DIGIT_H, fontSize: 140, fontFamily: font.display, textAlign: 'center' },
  place: { fontFamily: font.bold, fontSize: 24, marginTop: 6 },
  ring: { position: 'absolute', width: 260, height: 260, borderRadius: 130, borderWidth: 6 },
});
