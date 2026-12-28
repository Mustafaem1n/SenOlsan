import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { Fx } from '@/scenes';

const COUNT: Record<Fx, number> = { snow: 26, stars: 22, rain: 26, dust: 14, sparks: 14, birds: 7, smoke: 6 };
/** Ortak saatin bir turu. Her parça bu turda tam sayıda döngü yapar, böylece dikiş görünmez. */
const LOOP = 24000;

/** Aynı parça her açılışta aynı yerde başlasın diye sabit sözde rastgelelik. */
const rnd = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

type PieceProps = { i: number; fx: Fx; color: string; w: number; h: number; clock: SharedValue<number> };

function Piece({ i, fx, color, w, h, clock }: PieceProps) {
  const a = rnd(i, 1);
  const b = rnd(i, 2);
  const c = rnd(i, 3);

  const style = useAnimatedStyle(() => {
    const t = clock.value;
    const wave = Math.sin((t * (2 + Math.round(c * 3)) + a) * Math.PI * 2);
    if (fx === 'stars') {
      return { opacity: 0.35 + 0.65 * Math.abs(wave), transform: [{ translateX: a * w }, { translateY: b * h * 0.6 }] };
    }
    if (fx === 'birds') {
      const f = (t * 2 + a * 0.35) % 1;
      return {
        opacity: 1,
        transform: [{ translateX: w * 1.1 - f * w * 1.4 }, { translateY: h * (0.16 + b * 0.16) + wave * 8 }, { scaleY: 0.6 + 0.4 * Math.sin((t * 60 + a) * Math.PI * 2) }],
      };
    }
    if (fx === 'smoke') {
      const f = (t + a) % 1;
      return { opacity: 0.3 * Math.sin(f * Math.PI), transform: [{ translateX: -w * 0.4 + f * w * 1.5 }, { translateY: h * (0.1 + b * 0.55) }] };
    }
    if (fx === 'rain') {
      const f = (t * (18 + Math.round(c * 6)) + b) % 1;
      return { opacity: 0.55, transform: [{ translateX: a * w * 1.2 - f * 40 }, { translateY: f * (h + 40) - 20 }, { rotate: '12deg' }] };
    }
    if (fx === 'snow') {
      const f = (t * (2 + Math.round(c * 3)) + b) % 1;
      return { opacity: 0.9, transform: [{ translateX: a * w + wave * 14 }, { translateY: f * (h + 20) - 10 }] };
    }
    const speed = fx === 'sparks' ? 4 + Math.round(c * 3) : 1 + Math.round(c);
    const f = (t * speed + b) % 1;
    return {
      opacity: (fx === 'sparks' ? 0.95 : 0.6) * Math.sin(f * Math.PI),
      transform: [{ translateX: a * w + wave * 12 }, { translateY: h * 0.95 - f * h * 0.8 }],
    };
  });

  if (fx === 'birds') {
    return (
      <Animated.View style={[styles.piece, style]}>
        <Svg width={22 + c * 10} height={12} viewBox="0 0 30 12">
          <Path d="M1 9Q8 0 15 8Q22 0 29 9" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    );
  }
  const size = fx === 'smoke' ? 120 + c * 90 : fx === 'rain' ? 2 : fx === 'stars' ? 2 + c * 2 : 3 + c * 4;
  return (
    <Animated.View
      style={[styles.piece, { width: size, height: fx === 'rain' ? 18 : fx === 'smoke' ? size * 0.5 : size, borderRadius: size, backgroundColor: color }, style]}
    />
  );
}

export const Particles = memo(function Particles({ fx, color, width, height }: { fx: Fx; color: string; width: number; height: number }) {
  const clock = useSharedValue(0);
  const calm = useReducedMotion();

  useEffect(() => {
    if (calm) return;
    clock.value = withRepeat(withTiming(1, { duration: LOOP, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(clock);
  }, [calm, clock]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: COUNT[fx] }, (_, i) => (
        <Piece key={i} i={i} fx={fx} color={color} w={width} h={height} clock={clock} />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({ piece: { position: 'absolute', left: 0, top: 0 } });
