import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

import { toneColor, type Tone } from '@/theme/tone';
import type { FontWeight, TypeVariant } from '@/theme/typography';
import { useTheme } from '@/theme/useTheme';

export type TextProps = NativeTextProps & {
  variant?: TypeVariant;
  tone?: Tone;
  weight?: FontWeight;
};

export function Text({
  variant = 'body',
  tone = 'primary',
  weight = 'regular',
  style,
  ...rest
}: TextProps) {
  const { colors, type } = useTheme();
  const resolved = type(variant, weight);

  return (
    <NativeText
      allowFontScaling
      maxFontSizeMultiplier={2}
      {...rest}
      style={[
        {
          fontFamily: resolved.fontFamily,
          fontSize: resolved.fontSize,
          lineHeight: resolved.lineHeight,
          color: toneColor(colors, tone),
        },
        style,
      ]}
    />
  );
}
