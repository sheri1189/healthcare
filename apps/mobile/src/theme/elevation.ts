import type { ViewStyle } from 'react-native';

import { colors, type ColorScheme } from './tokens';

export type ElevationLevel = 'none' | 'sm' | 'md' | 'lg';

type ShadowSpec = { offsetY: number; radius: number; opacity: number; elevation: number };

const specs: Record<ColorScheme, Record<ElevationLevel, ShadowSpec>> = {
  light: {
    none: { offsetY: 0, radius: 0, opacity: 0, elevation: 0 },
    sm: { offsetY: 1, radius: 3, opacity: 0.06, elevation: 1 },
    md: { offsetY: 4, radius: 12, opacity: 0.09, elevation: 3 },
    lg: { offsetY: 10, radius: 24, opacity: 0.12, elevation: 8 },
  },
  dark: {
    none: { offsetY: 0, radius: 0, opacity: 0, elevation: 0 },
    sm: { offsetY: 1, radius: 3, opacity: 0.35, elevation: 1 },
    md: { offsetY: 4, radius: 12, opacity: 0.45, elevation: 3 },
    lg: { offsetY: 10, radius: 24, opacity: 0.55, elevation: 8 },
  },
};

export const elevationStyle = (scheme: ColorScheme, level: ElevationLevel): ViewStyle => {
  const spec = specs[scheme][level];
  return {
    shadowColor: scheme === 'light' ? colors.light.textPrimary : colors.dark.background,
    shadowOffset: { width: 0, height: spec.offsetY },
    shadowOpacity: spec.opacity,
    shadowRadius: spec.radius,
    elevation: spec.elevation,
  };
};
