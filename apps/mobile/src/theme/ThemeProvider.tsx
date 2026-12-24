import { createContext, useCallback, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { isRtlLanguage } from '@/i18n/rtl';
import { useSettings, type ThemePreference } from '@/stores/settings';

import {
  colors,
  fontFamilies,
  lineHeightFactor,
  type ColorScheme,
  type ColorTokens,
} from './tokens';

export type FontWeight = 'regular' | 'semibold' | 'bold';

export type Theme = {
  scheme: ColorScheme;
  colors: ColorTokens;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  isRtl: boolean;
  fontFamily: (weight: FontWeight) => string;
  lineHeight: (fontSize: number) => number;
};

export const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const preference = useSettings((state) => state.themePreference);
  const setPreference = useSettings((state) => state.setThemePreference);
  const language = useSettings((state) => state.language);

  const scheme: ColorScheme =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
  const isRtl = isRtlLanguage(language);

  const fontFamily = useCallback(
    (weight: FontWeight) => (isRtl ? fontFamilies.nastaliq[weight] : fontFamilies.latin[weight]),
    [isRtl],
  );

  const lineHeight = useCallback(
    (fontSize: number) =>
      Math.round(fontSize * (isRtl ? lineHeightFactor.nastaliq : lineHeightFactor.latin)),
    [isRtl],
  );

  const value = useMemo<Theme>(
    () => ({
      scheme,
      colors: colors[scheme],
      preference,
      setPreference,
      isRtl,
      fontFamily,
      lineHeight,
    }),
    [scheme, preference, setPreference, isRtl, fontFamily, lineHeight],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
