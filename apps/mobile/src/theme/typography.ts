import type { Language } from '@/i18n/languages';

import { fontSizes } from './tokens';

export type TypeVariant = 'display' | 'title' | 'heading' | 'body' | 'small' | 'caption';

export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold';

export type Script = 'latin' | 'arabic';

export const typeScale: Record<TypeVariant, { fontSize: number; lineHeight: number }> = {
  display: { fontSize: fontSizes.xxl, lineHeight: 40 },
  title: { fontSize: fontSizes.xl, lineHeight: 32 },
  heading: { fontSize: fontSizes.lg, lineHeight: 28 },
  body: { fontSize: fontSizes.md, lineHeight: 26 },
  small: { fontSize: fontSizes.sm, lineHeight: 22 },
  caption: { fontSize: fontSizes.xs, lineHeight: 18 },
};

export const fontFamilies: Record<Script, Record<FontWeight, string>> = {
  latin: {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
  },
  arabic: {
    regular: 'NotoSansArabic_400Regular',
    medium: 'NotoSansArabic_500Medium',
    semibold: 'NotoSansArabic_600SemiBold',
    bold: 'NotoSansArabic_700Bold',
  },
};

export const arabicLineHeightFactor = 1.7;

export const scriptOf = (language: Language): Script => (language === 'ar' ? 'arabic' : 'latin');

export type ResolvedTypography = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
};

export const resolveTypography = (
  variant: TypeVariant,
  weight: FontWeight,
  script: Script,
): ResolvedTypography => {
  const { fontSize, lineHeight } = typeScale[variant];
  return {
    fontFamily: fontFamilies[script][weight],
    fontSize,
    lineHeight: script === 'arabic' ? Math.round(fontSize * arabicLineHeightFactor) : lineHeight,
  };
};
