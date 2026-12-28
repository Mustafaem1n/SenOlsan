import { Figtree_400Regular, Figtree_600SemiBold } from '@expo-google-fonts/figtree';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { QueueProvider } from '@/lib/queue';
import { SessionProvider, useSession } from '@/lib/session';
import { color } from '@/ui/theme';

void SplashScreen.preventAutoHideAsync();

// Doğrudan bir alt ekrana gelinse bile altında ana ekran bulunsun.
export const unstable_settings = { anchor: 'index' };

function Routes() {
  const { ready, me } = useSession();
  const [fonts, fontError] = useFonts({ Figtree_400Regular, Figtree_600SemiBold, Fraunces_600SemiBold });
  const loaded = ready && (fonts || !!fontError);

  useEffect(() => {
    if (loaded) void SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.night } }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={!!me}>
        <Stack.Screen name="album" />
        <Stack.Screen name="ayarlar" />
        <Stack.Screen name="kamera" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function Layout() {
  return (
    <SessionProvider>
      <QueueProvider>
        <StatusBar style="light" />
        <Routes />
      </QueueProvider>
    </SessionProvider>
  );
}
