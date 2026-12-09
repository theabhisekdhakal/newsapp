import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { usePreferencesStore } from '@/stores/preferences.store';

/** Design tokens. Brand red matches the website's masthead. */
const palette = {
  light: {
    background: '#FFFFFF',
    surface: '#F5F5F4',
    surfaceRaised: '#FFFFFF',
    border: '#E7E5E4',
    text: '#1C1917',
    textMuted: '#57534E',
    textFaint: '#A8A29E',
    primary: '#B91C1C',
    primaryText: '#FFFFFF',
    breaking: '#DC2626',
    success: '#15803D',
    overlay: 'rgba(0,0,0,0.45)',
    skeleton: '#E7E5E4',
  },
  dark: {
    background: '#0C0A09',
    surface: '#1C1917',
    surfaceRaised: '#292524',
    border: '#3A3532',
    text: '#FAFAF9',
    textMuted: '#D6D3D1',
    textFaint: '#78716C',
    primary: '#EF4444',
    primaryText: '#FFFFFF',
    breaking: '#F87171',
    success: '#4ADE80',
    overlay: 'rgba(0,0,0,0.6)',
    skeleton: '#292524',
  },
};

export type Colors = typeof palette.light;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const;

/** Base sizes; article body text is multiplied by the reader's text scale. */
export const fontSize = { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 28 } as const;

interface Theme {
  dark: boolean;
  colors: Colors;
  textScale: number;
}

const ThemeContext = createContext<Theme>({ dark: false, colors: palette.light, textScale: 1 });

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const preference = usePreferencesStore((s) => s.theme);
  const textScale = usePreferencesStore((s) => s.textScale);
  const dark = preference === 'system' ? system === 'dark' : preference === 'dark';
  const value = useMemo(() => ({ dark, colors: dark ? palette.dark : palette.light, textScale }), [dark, textScale]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
