import { useColorScheme } from 'react-native';

import { useBudgetStore } from '@/store/useBudgetStore';

export interface Theme {
  dark: boolean;
  /** Page background, pure black in dark mode for AMOLED pixels-off. */
  background: string;
  text: string;
  textMuted: string;
  textFaint: string;
  /** Single brand accent, taken from the app icon's green. */
  accent: string;
  /** Text/icon colour on top of a filled accent surface. */
  onAccent: string;
  positive: string;
  warning: string;
  danger: string;
  glass: {
    /** Tint laid over the blur. */
    fill: string;
    /** Solid fallback used when transparency is reduced or blur is unavailable. */
    solid: string;
    /** Hairline specular border. */
    border: string;
    /** Top-edge highlight gradient (liquid sheen). */
    sheen: readonly [string, string];
    blurTint: 'dark' | 'light';
    blurIntensity: number;
  };
  track: string;
  scrim: string;
  /** Ambient tones behind the glass, deliberately low-saturation. */
  orbs: readonly [string, string, string];
}

const dark: Theme = {
  dark: true,
  background: '#000000',
  text: '#F1F3F2',
  textMuted: 'rgba(241,243,242,0.62)',
  textFaint: 'rgba(241,243,242,0.38)',
  accent: '#6FD4AE',
  onAccent: '#04140E',
  positive: '#6FD4AE',
  warning: '#E3B46A',
  danger: '#EC8478',
  glass: {
    fill: 'rgba(255,255,255,0.045)',
    solid: '#111413',
    border: 'rgba(255,255,255,0.13)',
    sheen: ['rgba(255,255,255,0.07)', 'rgba(255,255,255,0)'],
    blurTint: 'dark',
    blurIntensity: 60,
  },
  track: 'rgba(255,255,255,0.08)',
  scrim: 'rgba(0,0,0,0.6)',
  orbs: ['#0F4A3C', '#1A2A3A', '#123A32'],
};

const light: Theme = {
  dark: false,
  background: '#F2F3EF',
  text: '#0E1512',
  textMuted: 'rgba(14,21,18,0.62)',
  textFaint: 'rgba(14,21,18,0.4)',
  accent: '#127E5C',
  onAccent: '#FFFFFF',
  positive: '#127E5C',
  warning: '#A86A12',
  danger: '#BF4638',
  glass: {
    fill: 'rgba(255,255,255,0.55)',
    solid: '#FFFFFF',
    border: 'rgba(255,255,255,0.9)',
    sheen: ['rgba(255,255,255,0.6)', 'rgba(255,255,255,0)'],
    blurTint: 'light',
    blurIntensity: 50,
  },
  track: 'rgba(14,21,18,0.07)',
  scrim: 'rgba(14,21,18,0.3)',
  orbs: ['#CFE6DA', '#DCE2EA', '#E9E3D5'],
};

export function useTheme(): Theme {
  const system = useColorScheme();
  const pref = useBudgetStore((s) => s.preferences.theme);
  const isDark = pref === 'system' ? system !== 'light' : pref === 'dark';
  return isDark ? dark : light;
}

export function statusColor(theme: Theme, status: 'healthy' | 'caution' | 'over'): string {
  return status === 'over' ? theme.danger : status === 'caution' ? theme.warning : theme.positive;
}
