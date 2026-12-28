import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { font, STEPS } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Titreşim desteklenmeyen cihazda sessizce geçilir. */
export const tick = () => { Haptics.selectionAsync().catch(() => {}); };
export const thud = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}); };

type PressProps = {
  onPress: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  label?: string;
  selected?: boolean;
  role?: 'button' | 'radio' | 'link';
};

/** Basınca hafifçe içeri çöken her şeyin temeli. */
export function Press({ onPress, children, style, disabled, label, selected, role = 'button' }: PressProps) {
  const scale = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, ...(role === 'radio' ? { checked: !!selected } : null) }}
      disabled={disabled}
      onPressIn={() => { scale.set(withSpring(0.96, { mass: 1, damping: 22, stiffness: 420 })); }}
      onPressOut={() => { scale.set(withSpring(1, { mass: 1, damping: 15, stiffness: 300 })); }}
      onPress={() => { tick(); onPress(); }}
      style={[style, pressed]}
    >
      {children}
    </AnimatedPressable>
  );
}

export function Button({ title, onPress, bg, ink, outline, disabled, style }: {
  title: string; onPress: () => void; bg: string; ink: string; outline?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, outline ? { borderWidth: 2.5, borderColor: bg } : { backgroundColor: bg }, disabled && styles.off, style]}
    >
      <Text style={[styles.buttonText, { color: outline ? bg : ink }]}>{title}</Text>
    </Press>
  );
}

const ICONS = {
  close: 'M6 6L18 18M18 6L6 18',
  back: 'M15 5L8 12L15 19',
  book: 'M5 5Q9 3 12 6Q15 3 19 5V19Q15 17 12 20Q9 17 5 19ZM12 6V20',
  check: 'M5 13L10 18L19 7',
} as const;

export function Icon({ name, color, size = 24 }: { name: keyof typeof ICONS; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={ICONS[name]} fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function IconButton({ name, label, onPress, bg, ink }: {
  name: keyof typeof ICONS; label: string; onPress: () => void; bg: string; ink: string;
}) {
  return (
    <Press onPress={onPress} label={label} style={[styles.icon, { backgroundColor: bg }]}>
      <Icon name={name} color={ink} />
    </Press>
  );
}

/** Büyük, sıkışık afiş yazısı. Türkçe harflerin noktaları kesilmesin diye satır aralığı bolca. */
export function Display({ children, size, color, style }: { children: ReactNode; size: number; color: string; style?: StyleProp<TextStyle> }) {
  return (
    <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={[{ fontFamily: font.display, fontSize: size, lineHeight: size * 1.02, color }, style]}>
      {children}
    </Text>
  );
}

/** Üstteki beş adım: Rol, Olay, Karar, Gerçek, Ders. */
export function StepBar({ step, bg, ink }: { step: number; bg: string; ink: string }) {
  return (
    <View
      style={[styles.steps, { backgroundColor: ink }]}
      accessible
      accessibilityLabel={`Adım ${step + 1} / ${STEPS.length}: ${STEPS[step]}`}
    >
      {STEPS.map((name, i) => (
        <View key={name} style={[styles.step, i === step && { backgroundColor: bg }]}>
          {i === step ? (
            <Text maxFontSizeMultiplier={1.1} style={[styles.stepText, { color: ink }]}>{name}</Text>
          ) : (
            <View style={[styles.dot, { backgroundColor: bg, opacity: i < step ? 1 : 0.4 }]} />
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 56, borderRadius: 10, paddingHorizontal: 20, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: font.bold, fontSize: 19, textAlign: 'center' },
  off: { opacity: 0.45 },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  steps: { flexDirection: 'row', alignItems: 'center', height: 40, borderRadius: 20, paddingHorizontal: 5, gap: 2 },
  step: { height: 30, minWidth: 22, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: font.bold, fontSize: 16, paddingHorizontal: 14 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
