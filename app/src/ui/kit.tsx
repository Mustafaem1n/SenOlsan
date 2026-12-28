import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, type TextInputProps, type TextProps, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { color, font, radius } from './theme';

const sizes = {
  title: { fontFamily: font.title, fontSize: 30, lineHeight: 37, color: color.cream },
  heading: { fontFamily: font.title, fontSize: 21, lineHeight: 27, color: color.cream },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 23, color: color.cream },
  strong: { fontFamily: font.strong, fontSize: 16, lineHeight: 23, color: color.cream },
  small: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted },
} as const;

export function T({ kind = 'body', center, style, ...rest }: TextProps & { kind?: keyof typeof sizes; center?: boolean }) {
  return <Text maxFontSizeMultiplier={1.5} style={[sizes[kind], center && { textAlign: 'center' }, style]} {...rest} />;
}

export function Button({ label, onPress, quiet, busy, disabled }: {
  label: string; onPress: () => void; quiet?: boolean; busy?: boolean; disabled?: boolean;
}) {
  const off = disabled || busy;
  return (
    <Pressable
      testID={label} accessibilityRole="button" accessibilityState={{ disabled: off, busy }} disabled={off} onPress={onPress}
      style={({ pressed }) => [styles.button, quiet && styles.quiet, { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }]}
    >
      {busy ? <ActivityIndicator color={quiet ? color.cream : color.night} />
        : <T kind="strong" center style={{ color: quiet ? color.cream : color.night }}>{label}</T>}
    </Pressable>
  );
}

const ICONS = {
  album: 'M4 5h7v14H4zM13 5h7v14h-7z',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  flip: 'M4 9a8 8 0 0 1 14-3l2 2M20 4v4h-4M20 15a8 8 0 0 1-14 3l-2-2M4 20v-4h4',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
};

export function Icon({ name, size = 24, tint = color.cream }: { name: keyof typeof ICONS; size?: number; tint?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={ICONS[name]} fill="none" stroke={tint} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function IconButton({ name, label, onPress }: { name: keyof typeof ICONS; label: string; onPress: () => void }) {
  return (
    <Pressable testID={label} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6}
      style={({ pressed }) => [styles.icon, pressed && { opacity: 0.6 }]}>
      <Icon name={name} />
    </Pressable>
  );
}

export function Field({ label, style, ...rest }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <T kind="small">{label}</T>
      <TextInput testID={label} accessibilityLabel={label} placeholderTextColor={color.muted} selectionColor={color.gold} maxFontSizeMultiplier={1.5}
        style={[styles.field, style]} {...rest} />
    </View>
  );
}

export const Panel = ({ children }: { children: ReactNode }) => <View style={styles.panel}>{children}</View>;

export const ErrorText = ({ children }: { children: string | null }) =>
  children ? <T style={{ color: color.danger }} accessibilityRole="alert">{children}</T> : null;

export const messageOf = (e: unknown) => (e instanceof Error && e.message ? e.message : 'Beklenmedik bir sorun oldu.');

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 26, paddingHorizontal: 24, paddingVertical: 12, justifyContent: 'center', backgroundColor: color.gold },
  quiet: { backgroundColor: 'transparent', borderWidth: 1, borderColor: color.line },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  field: {
    minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface,
    paddingHorizontal: 16, paddingVertical: 14, color: color.cream, fontFamily: font.body, fontSize: 17,
  },
  panel: { backgroundColor: color.surface, borderRadius: radius, padding: 18, gap: 12 },
});
