import { colors, mixColors, type ColorScheme } from './tokens';

export type GradientStops = readonly [string, string];

export type GradientSet = {
  hero: GradientStops;
  emergency: GradientStops;
  ambient: GradientStops;
};

const HERO_SHIFT: Record<ColorScheme, number> = { light: 0.38, dark: 0.28 };
const EMERGENCY_SHIFT: Record<ColorScheme, number> = { light: 0.32, dark: 0.26 };

export const gradientsFor = (scheme: ColorScheme): GradientSet => {
  const palette = colors[scheme];
  return {
    hero: [palette.primary, mixColors(palette.primary, palette.textPrimary, HERO_SHIFT[scheme])],
    emergency: [
      palette.danger,
      mixColors(palette.danger, palette.textPrimary, EMERGENCY_SHIFT[scheme]),
    ],
    ambient: [mixColors(palette.background, palette.primarySoft, 0.7), palette.background],
  };
};
