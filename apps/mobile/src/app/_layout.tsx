import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  NotoSansArabic_400Regular,
  NotoSansArabic_500Medium,
  NotoSansArabic_600SemiBold,
  NotoSansArabic_700Bold,
} from '@expo-google-fonts/noto-sans-arabic';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '@/i18n';
import { SplashOverlay, ToastProvider } from '@/components/ui';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { reloadApp, startupReloadAllowed } from '@/i18n/rtl';
import { BiometricGate } from '@/features/biometric/BiometricGate';
import { PushRegistrationSync } from '@/features/push/PushRegistrationSync';
import { installCaregiverAlertTapHandler } from '@/features/push/pushRegistration';
import { queryClient } from '@/lib/queryClient';
import { useSettings } from '@/stores/settings';
import { useSession } from '@/stores/session';
import { motion } from '@/theme/tokens';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { useTheme } from '@/theme/useTheme';

void SplashScreen.preventAutoHideAsync();

function Navigator() {
  const { colors, scheme } = useTheme();
  const router = useRouter();

  useEffect(() => useSession.getState().start(), []);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    void installCaregiverAlertTapHandler(() => router.push('/caregivers')).then((remove) => {
      if (cancelled) {
        remove();
      } else {
        cleanup = remove;
      }
    });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [router]);

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
          animationDuration: motion.normal + 50,
        }}
      />
      <PushRegistrationSync />
      <BiometricGate />
      <SplashOverlay />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    NotoSansArabic_400Regular,
    NotoSansArabic_500Medium,
    NotoSansArabic_600SemiBold,
    NotoSansArabic_700Bold,
  });

  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (!ready) {
      return undefined;
    }
    void SplashScreen.hideAsync();
    const language = useSettings.getState().language;
    if (!startupReloadAllowed(language)) {
      return undefined;
    }
    const timer = setTimeout(() => {
      void reloadApp(language);
    }, 600);
    return () => clearTimeout(timer);
  }, [ready]);

  if (!ready) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <ToastProvider>
              <ErrorBoundary>
                <Navigator />
              </ErrorBoundary>
            </ToastProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
