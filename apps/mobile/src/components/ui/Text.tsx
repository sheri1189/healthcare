import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

import { useTheme } from '@/theme/useTheme';
import { fontSizes, type ColorTokens } from '@/theme/tokens';
import type { FontWeight } from '@/theme/ThemeProvider';

export type TextVariant = 'caption' | 'small' | 'body' | 'lead' | 'title' | 'display';

export type TextTone = 'primary' | 'secondary' | 'onPrimary' | 'accent' | 'danger' | 'brand';

const sizeByVariant: Record<TextVariant, number> = {
  caption: fontSizes.xs,
  small: fontSizes.sm,
  body: fontSizes.md,
  lead: fontSizes.lg,
  title: fontSizes.xl,
  display: fontSizes.xxl,
};

const toneKey: Record<TextTone, keyof ColorTokens> = {
  primary: 'textPrimary',
  secondary: 'textSecondary',
  onPrimary: 'onPrimary',
  accent: 'accent',
  danger: 'danger',
  brand: 'primary',
};

export type TextProps = NativeTextProps & {
  variant?: TextVariant;
  tone?: TextTone;
  weight?: FontWeight;
};

export function Text({
  variant = 'body',
  tone = 'primary',
  weight = 'regular',
  style,
  ...rest
}: TextProps) {
  const theme = useTheme();
  const size = sizeByVariant[variant];
  return (
    <NativeText
      {...rest}
      style={[
        {
          fontSize: size,
          lineHeight: theme.lineHeight(size),
          color: theme.colors[toneKey[tone]],
          fontFamily: theme.fontFamily(weight),
        },
        style,
      ]}
    />
  );
}
