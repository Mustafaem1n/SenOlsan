import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { color } from './theme';

const LEFT = 'M12 21C12 21 2 14.5 2 8.2C2 5.2 4.3 3 7 3C9.2 3 11 4.2 12 6.2Z';
const RIGHT = 'M12 21C12 21 22 14.5 22 8.2C22 5.2 19.7 3 17 3C14.8 3 13 4.2 12 6.2Z';

function Half({ side, size, filled }: { side: 'left' | 'right'; size: number; filled: boolean }) {
  const tint = side === 'left' ? color.rose : color.gold;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={side === 'left' ? LEFT : RIGHT} fill={filled ? tint : 'none'} stroke={tint} strokeWidth={filled ? 0 : 0.7} />
    </Svg>
  );
}

/** Sol yarı sen, sağ yarı o. `joined` olunca iki yarım birleşir. */
export function HalfHearts({ size, left, right, joined, animate = false, onJoined }: {
  size: number; left: boolean; right: boolean; joined: boolean; animate?: boolean; onJoined?: () => void;
}) {
  const gap = useSharedValue(joined ? 0 : 1);
  const beat = useSharedValue(1);

  useEffect(() => {
    if (!joined) {
      gap.value = 1;
      return;
    }
    if (!animate) {
      gap.value = 0;
      return;
    }
    gap.value = withTiming(0, { duration: 900, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.System });
    const pulse = setTimeout(() => {
      beat.value = withSequence(
        withTiming(1.18, { duration: 160, reduceMotion: ReduceMotion.System }),
        withSpring(1, { damping: 9, reduceMotion: ReduceMotion.System }),
      );
    }, 880);
    const done = setTimeout(() => onJoined?.(), 1500);
    return () => {
      clearTimeout(pulse);
      clearTimeout(done);
    };
    // onJoined her çizimde yenilenebilir; animasyonu baştan başlatmamalı.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joined, animate]);

  const box = useAnimatedStyle(() => ({ transform: [{ scale: beat.value }] }));
  const l = useAnimatedStyle(() => ({ transform: [{ translateX: -gap.value * size * 0.09 }, { rotate: `${-gap.value * 5}deg` }] }));
  const r = useAnimatedStyle(() => ({ transform: [{ translateX: gap.value * size * 0.09 }, { rotate: `${gap.value * 5}deg` }] }));

  return (
    <Animated.View style={[{ width: size * 1.4, height: size, alignItems: 'center' }, box]} accessible={false}>
      <View style={{ width: size, height: size }}>
        <Animated.View style={[StyleSheet.absoluteFill, l]}><Half side="left" size={size} filled={left} /></Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, r]}><Half side="right" size={size} filled={right} /></Animated.View>
      </View>
    </Animated.View>
  );
}
