import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { color } from './theme';

// Rastgele değil: gökyüzü her açılışta aynı kalsın.
const STARS = [
  [0.08, 0.05, 1.2], [0.2, 0.13, 0.8], [0.33, 0.04, 1], [0.47, 0.1, 0.7], [0.6, 0.03, 1.1], [0.92, 0.17, 0.9],
  [0.05, 0.24, 0.8], [0.7, 0.21, 0.7], [0.28, 0.27, 0.6], [0.95, 0.36, 1], [0.03, 0.46, 0.7], [0.97, 0.58, 0.7],
  [0.06, 0.71, 0.9], [0.94, 0.8, 0.8], [0.15, 0.9, 0.7], [0.55, 0.96, 0.8],
] as const;

/** Üst üste iki kareden oluşan sekiz köşeli yıldız. */
function EightStar({ x, y, r, opacity }: { x: number; y: number; r: number; opacity: number }) {
  const s = r * Math.SQRT1_2;
  const square = `M${-s} ${-s}H${s}V${s}H${-s}Z`;
  return (
    <G transform={`translate(${x} ${y})`} stroke={color.gold} strokeWidth={1} fill="none" opacity={opacity}>
      <Path d={square} />
      <Path d={square} transform="rotate(45)" />
      <Circle r={r * 0.42} />
    </G>
  );
}

export function NightSky({ moon = false }: { moon?: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id="gece" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color.deep} />
            <Stop offset="0.55" stopColor={color.night} />
            <Stop offset="1" stopColor="#2A2447" />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill="url(#gece)" />
        {STARS.map(([x, y, r]) => <Circle key={`${x}-${y}`} cx={x * w} cy={y * h} r={r} fill={color.cream} opacity={0.55} />)}
        <EightStar x={w * 0.98} y={h * 0.93} r={92} opacity={0.12} />
        <EightStar x={0} y={h * 0.62} r={58} opacity={0.09} />
        {moon ? (
          <Path transform={`translate(${w * 0.76} ${h * 0.1})`} fill={color.gold} d="M22 0A26 26 0 1 0 44 38A21 21 0 1 1 22 0Z" />
        ) : null}
      </Svg>
    </View>
  );
}
