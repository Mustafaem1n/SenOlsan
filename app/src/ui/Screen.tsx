import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, T } from './kit';
import { NightSky } from './NightSky';
import { color, space } from './theme';

export function Screen({ children, title, right, moon, footer, onRefresh, refreshing = false }: {
  children: ReactNode; title?: string; right?: ReactNode; moon?: boolean; footer?: ReactNode;
  onRefresh?: () => void; refreshing?: boolean;
}) {
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: color.night }}>
      <NightSky moon={moon} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={color.gold} /> : undefined}
          contentContainerStyle={{ flexGrow: 1, gap: 18, paddingHorizontal: space, paddingTop: inset.top + 8, paddingBottom: footer ? 20 : inset.bottom + 24 }}
        >
          {title ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -12 }}>
              <IconButton name="back" label="Geri" onPress={() => router.back()} />
              <T kind="heading" style={{ flex: 1 }} accessibilityRole="header">{title}</T>
              {right}
            </View>
          ) : null}
          {children}
        </ScrollView>
        {footer ? <View style={{ paddingHorizontal: space, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line, paddingBottom: inset.bottom + 12 }}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </View>
  );
}
