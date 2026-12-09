import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from '@/api/query-client';
import { AppGate } from '@/components/app/AppGate';
import { pruneIfDue } from '@/db/maintenance';
import { runMigrations } from '@/db/migrations';
import { syncLocationTreeIfDue } from '@/features/locations/sync';
import { useSessionStore } from '@/stores/session.store';
import { AppThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export const unstable_settings = { anchor: '(tabs)' };

/** Startup work that must finish before the first screen: local DB schema + tokens. */
function useBootstrap(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await Promise.all([runMigrations(), useSessionStore.getState().hydrate()]);
        pruneIfDue().catch(() => undefined);
        // Background: copies the location tree into SQLite for the offline ward picker.
        syncLocationTreeIfDue().catch(() => undefined);
      } catch (error) {
        // The app still works online without its local cache; surface in dev only.
        if (__DEV__) console.warn('Bootstrap failed', error);
      } finally {
        if (!cancelled) setReady(true);
        SplashScreen.hideAsync().catch(() => undefined);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return ready;
}

/** Feeds the app's palette into React Navigation (headers, tab bar, backgrounds). */
function NavigationTheme({ children }: { children: ReactNode }) {
  const { dark, colors } = useTheme();
  const base = dark ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
    },
  };
  return (
    <ThemeProvider value={theme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {children}
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const ready = useBootstrap();
  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AppThemeProvider>
            <NavigationTheme>
              <AppGate>
              <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="(onboarding)" options={{ headerShown: false, gestureEnabled: false }} />
                <Stack.Screen name="(auth)" options={{ headerShown: false, presentation: 'modal' }} />
                <Stack.Screen name="news/[slug]/index" options={{ title: '' }} />
                <Stack.Screen name="news/[slug]/comments" options={{ title: '' }} />
                <Stack.Screen name="category/[slug]" options={{ title: '' }} />
                <Stack.Screen name="me/saved" options={{ title: '' }} />
                <Stack.Screen name="me/history" options={{ title: '' }} />
                <Stack.Screen name="me/location" options={{ title: '' }} />
                <Stack.Screen name="settings" options={{ title: '' }} />
              </Stack>
              </AppGate>
            </NavigationTheme>
          </AppThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
