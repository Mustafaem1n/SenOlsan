import { useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { color, font } from '@/theme';

const FOLDS = 5;
const CURTAIN_MS = 750;

function Panel({ side, open, width, height }: { side: 'left' | 'right'; open: SharedValue<number>; width: number; height: number }) {
  const half = Math.ceil(width / 2) + 14;
  const sign = side === 'left' ? -1 : 1;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: sign * open.value * (half + 30) },
      // Kumaş açılırken büzülür.
      { scaleX: 1 - open.value * 0.35 },
      { skewY: `${sign * Math.sin(open.value * Math.PI) * -3}deg` },
    ],
  }));
  const w = half / FOLDS;
  const hem = Array.from({ length: FOLDS }, (_, i) => `Q${w * (i + 0.5)} ${height + 16} ${w * (i + 1)} ${height}`).join(' ');
  return (
    <Animated.View style={[styles.panel, side === 'left' ? { left: 0 } : { right: 0 }, style]}>
      <Svg width={half} height={height + 20}>
        <Defs>
          <LinearGradient id={`kat-${side}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={color.curtainDeep} />
            <Stop offset="0.35" stopColor={color.curtain} />
            <Stop offset="0.6" stopColor={color.curtain} />
            <Stop offset="1" stopColor={color.curtainDark} />
          </LinearGradient>
        </Defs>
        <Path d={`M0 0H${half}V${height}H0Z M0 ${height} ${hem} Z`} fill={color.curtainDark} />
        {Array.from({ length: FOLDS }, (_, i) => (
          <Rect key={i} x={w * i} y={0} width={w + 1} height={height} fill={`url(#kat-${side})`} />
        ))}
        <Rect x={0} y={height - 26} width={half} height={8} fill={color.gold} />
      </Svg>
    </Animated.View>
  );
}

/** Tüm ekranı kaplayan perde. closed değişince kapanır ya da açılır. */
export function Curtain({ closed, startClosed = false, onClosed, children }: {
  closed: boolean; startClosed?: boolean; onClosed?: () => void; children?: string;
}) {
  const { width, height } = useWindowDimensions();
  const calm = useReducedMotion();
  const open = useSharedValue(startClosed ? 0 : 1);

  useEffect(() => {
    open.value = withTiming(closed ? 0 : 1, { duration: calm ? 0 : CURTAIN_MS, easing: Easing.inOut(Easing.cubic) }, (finished) => {
      if (finished && closed && onClosed) scheduleOnRN(onClosed);
    });
  }, [calm, closed, onClosed, open]);

  return (
    <View pointerEvents={closed ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, styles.clip]}>
      <Panel side="left" open={open} width={width} height={height} />
      <Panel side="right" open={open} width={width} height={height} />
      {closed && children ? (
        <Animated.View entering={FadeIn.delay(420).duration(300)} exiting={FadeOut.duration(150)} style={styles.center}>
          <Text accessibilityLiveRegion="polite" style={styles.text}>{children}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', zIndex: 20 },
  panel: { position: 'absolute', top: 0 },
  center: { ...StyleSheet.absoluteFill as object, alignItems: 'center', justifyContent: 'center', padding: 36 },
  text: { fontFamily: font.display, fontSize: 48, lineHeight: 50, color: '#FFF3DC', textAlign: 'center' },
});
