import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';

import type { Camera } from '@/data';
import { BLEED, STAGE_H, STAGE_W, type Layer, type Scene } from '@/scenes';

import { Particles } from './Particles';

const FULL_W = STAGE_W + BLEED * 2;
const FULL_H = STAGE_H + BLEED * 2;
const CX = STAGE_W / 2;
const CY = STAGE_H / 2;
/** Kameranın taşma payından kullanabileceği kısım. Kalanı katman kaymasına ayrılır. */
const SAFE_BLEED = 36;
const HOME: Camera = [CX, CY, 1];

const wrap = (body: string, bleed: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-bleed} ${-bleed} ${STAGE_W + bleed * 2} ${STAGE_H + bleed * 2}">${body}</svg>`;

type Cam = { x: SharedValue<number>; y: SharedValue<number>; z: SharedValue<number> };

const LayerView = memo(function LayerView({ layer, index, scale, cam, rise, still }: {
  layer: Layer; index: number; scale: number; cam: Cam; rise: boolean; still: boolean;
}) {
  const phase = useSharedValue(0);
  const enter = useSharedValue(rise && !still ? 1 : 0);
  const { d, m } = layer;
  const kind = m?.k;
  const amount = m?.a ?? 1;
  const seconds = m?.t ?? 4;
  const ox = ((m?.o?.[0] ?? CX) - CX) * scale;
  const oy = ((m?.o?.[1] ?? CY) - CY) * scale;

  useEffect(() => {
    if (still || !kind) return;
    phase.value = withRepeat(withTiming(1, { duration: seconds * 1000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(phase);
  }, [kind, phase, seconds, still]);

  useEffect(() => {
    // Sahne dekoru gibi: arkadakiler önce, öndekiler sonra yükselir.
    enter.value = rise && !still ? withDelay(index * 90, withSpring(0, { mass: 1, damping: 15, stiffness: 95 })) : 0;
  }, [enter, index, rise, still]);

  const style = useAnimatedStyle(() => {
    const wave = Math.sin(phase.value * Math.PI * 2);
    let tx = -(cam.x.value - CX) * (d - 0.5) * 0.28 * scale;
    let ty = -(cam.y.value - CY) * (d - 0.5) * 0.28 * scale + enter.value * (index === 0 ? 0 : 260 + 200 * d) * scale;
    let turn = 0;
    let grow = 1;
    let opacity = 1;
    if (kind === 'bob') {
      ty += wave * amount * scale;
      turn = Math.cos(phase.value * Math.PI * 2) * amount * 0.14;
    } else if (kind === 'drift') tx += wave * amount * scale;
    else if (kind === 'sway') turn = wave * amount;
    else if (kind === 'pulse') grow = 1 + wave * amount;
    else if (kind === 'spin') turn = phase.value * 360;
    else if (kind === 'blink') opacity = 0.62 + 0.38 * Math.cos(phase.value * Math.PI * 2);
    return {
      opacity,
      transform: [
        { translateX: tx + ox }, { translateY: ty + oy }, { rotate: `${turn}deg` }, { scale: grow }, { translateX: -ox }, { translateY: -oy },
      ],
    };
  });

  return (
    <Animated.View style={[styles.layer, { left: -BLEED * scale, top: -BLEED * scale }, style]}>
      <SvgXml xml={wrap(layer.s, BLEED)} width={FULL_W * scale} height={FULL_H * scale} />
    </Animated.View>
  );
});

type Props = {
  scene: Scene;
  width: number;
  height: number;
  /** Üst panel dışında kalan, gerçekten görünen yükseklik */
  visible?: number;
  camera?: Camera;
  rise?: boolean;
};

export function SceneView({ scene, width, height, visible = height, camera = HOME, rise = false }: Props) {
  const still = useReducedMotion();
  const scale = Math.max(width / STAGE_W, height / STAGE_H);
  const x = useSharedValue(CX);
  const y = useSharedValue(CY);
  const z = useSharedValue(1);
  const shift = useSharedValue((visible - height) / 2);
  const [cx, cy, cz] = camera;

  useEffect(() => {
    const zoom = 1 + (cz - 1) * 0.6;
    const roomX = Math.max(0, STAGE_W / 2 + SAFE_BLEED - width / 2 / scale / zoom);
    const roomY = Math.max(0, STAGE_H / 2 + SAFE_BLEED - height / 2 / scale / zoom);
    const to = { duration: still ? 0 : 1100, easing: Easing.bezier(0.3, 0, 0.1, 1) };
    x.value = withTiming(CX + Math.max(-roomX, Math.min(roomX, cx - CX)), to);
    y.value = withTiming(CY + Math.max(-roomY, Math.min(roomY, cy - CY)), to);
    z.value = withTiming(zoom, to);
    // Panel yükselince odak, görünen kısmın ortasında kalsın.
    const lift = Math.min((height - visible) / 2, (SAFE_BLEED + STAGE_H / 2) * scale * zoom - height / 2 + (CY - cy) * scale * zoom);
    shift.value = withTiming(-Math.max(0, lift), to);
  }, [cx, cy, cz, height, scale, shift, still, visible, width, x, y, z]);

  const stage = useAnimatedStyle(() => ({
    transform: [
      { translateX: -(x.value - CX) * scale * z.value },
      { translateY: -(y.value - CY) * scale * z.value + shift.value },
      { scale: z.value },
    ],
  }));

  return (
    <View style={[styles.window, { width, height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View
        style={[styles.layer, { width: STAGE_W * scale, height: STAGE_H * scale, left: (width - STAGE_W * scale) / 2, top: (height - STAGE_H * scale) / 2 }, stage]}
      >
        {scene.layers.map((layer, i) => (
          <LayerView key={i} index={i} layer={layer} scale={scale} cam={{ x, y, z }} rise={rise} still={still} />
        ))}
      </Animated.View>
      {scene.fx ? <Particles fx={scene.fx} color={scene.fxColor ?? '#FFFFFF'} width={width} height={visible} /> : null}
    </View>
  );
}

/** Yol haritasındaki küçük, hareketsiz resim: bütün katmanlar tek SVG. */
export const SceneThumb = memo(function SceneThumb({ scene, size }: { scene: Scene; size: number }) {
  const height = (size * STAGE_H) / STAGE_W;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
      <View style={{ marginTop: (size - height) / 2 }}>
        <SvgXml xml={wrap(scene.layers.map((l) => `<g>${l.s}</g>`).join(''), 0)} width={size} height={height} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  window: { overflow: 'hidden' },
  layer: { position: 'absolute' },
});
