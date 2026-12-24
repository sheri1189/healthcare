import { createContext, useCallback, useMemo, type ReactNode } from 'react';
import { useColorScheme, type ViewStyle } from 'react-native';

import { isRtlLanguage } from '@/i18n/rtl';
import { useSettings, type ThemePreference } from '@/stores/settings';

import { elevationStyle, type ElevationLevel } from './elevation';
import { gradientsFor, type GradientSet } from './gradients';
import { colors, type ColorScheme, type ColorTokens } from './tokens';
import {
  resolveTypography,
  scriptOf,
  type FontWeight,
  type ResolvedTypography,
  type TypeVariant,
} from './typography';

export type Theme = {
  scheme: ColorScheme;
  colors: ColorTokens;
  gradients: GradientSet;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  isRtl: boolean;
  direction: 1 | -1;
  type: (variant: TypeVariant, weight?: FontWeight) => ResolvedTypography;
  elevation: (level: ElevationLevel) => ViewStyle;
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
  const script = scriptOf(language);

  const type = useCallback(
    (variant: TypeVariant, weight: FontWeight = 'regular') =>
      resolveTypography(variant, weight, script),
    [script],
  );

  const elevation = useCallback((level: ElevationLevel) => elevationStyle(scheme, level), [scheme]);

  const value = useMemo<Theme>(
    () => ({
      scheme,
      colors: colors[scheme],
      gradients: gradientsFor(scheme),
      preference,
      setPreference,
      isRtl,
      direction: isRtl ? -1 : 1,
      type,
      elevation,
    }),
    [scheme, preference, setPreference, isRtl, type, elevation],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
