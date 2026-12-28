import { SofiaSans_400Regular } from '@expo-google-fonts/sofia-sans/400Regular';
import { SofiaSans_600SemiBold } from '@expo-google-fonts/sofia-sans/600SemiBold';
import { SofiaSans_700Bold } from '@expo-google-fonts/sofia-sans/700Bold';
import { SofiaSansExtraCondensed_800ExtraBold } from '@expo-google-fonts/sofia-sans-extra-condensed/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { ProgressProvider, useProgress } from '@/state/progress';
import { color } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Screens() {
  const { ready, welcomed } = useProgress();
  const [loaded, error] = useFonts({
    SofiaSans_400Regular, SofiaSans_600SemiBold, SofiaSans_700Bold, SofiaSansExtraCondensed_800ExtraBold,
  });
  const show = ready && (loaded || !!error);

  useEffect(() => {
    if (show) SplashScreen.hideAsync().catch(() => {});
  }, [show]);

  if (!show) return null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.night }, animation: 'fade' }}>
      <Stack.Protected guard={!welcomed}>
        <Stack.Screen name="hosgeldin" />
      </Stack.Protected>
      <Stack.Protected guard={welcomed}>
        <Stack.Screen name="index" />
        <Stack.Screen name="hikaye/[id]" />
        <Stack.Screen name="defter" options={{ animation: 'slide_from_right' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ProgressProvider>
      <Screens />
    </ProgressProvider>
  );
}
