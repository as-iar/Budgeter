import '../../global.css';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { AppState, Appearance } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { ConfirmHost } from '@/components/glass/ConfirmHost';
import { LiquidBackground } from '@/components/glass/LiquidBackground';
import { useBudgetStore } from '@/store/useBudgetStore';
import { useTheme } from '@/theme/theme';

export default function RootLayout() {
  const theme = useTheme();
  const themePref = useBudgetStore((s) => s.preferences.theme);
  const refreshRates = useBudgetStore((s) => s.refreshRates);

  // Apply a manual light/dark override to native UI too (Switch, Alert, keyboard).
  useEffect(() => {
    Appearance.setColorScheme(themePref === 'system' ? 'unspecified' : themePref);
  }, [themePref]);

  // Root view colour shows during transitions and behind the keyboard.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.background);
  }, [theme.background]);

  // Refresh stale FX rates on launch and whenever the app returns to the foreground.
  useEffect(() => {
    void refreshRates();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void refreshRates());
    return () => sub.remove();
  }, [refreshRates]);

  return (
    <KeyboardProvider>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <LiquidBackground>
        <Stack
          screenOptions={{
            headerShown: false,
            // Each screen paints its own opaque glass backdrop, so a native
            // slide never reveals the screen underneath.
            contentStyle: { backgroundColor: theme.background },
            animation: 'slide_from_right',
          }}
        />
        <ConfirmHost />
      </LiquidBackground>
    </KeyboardProvider>
  );
}
