import type { LucideIcon } from 'lucide-react-native';

import { toneColor, type Tone } from '@/theme/tone';
import { ICON_STROKE, iconSizes, type IconSize } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export type IconProps = {
  icon: LucideIcon;
  size?: IconSize;
  tone?: Tone;
  directional?: boolean;
};

export function Icon({ icon: Glyph, size = 'md', tone = 'primary', directional = false }: IconProps) {
  const { colors, isRtl } = useTheme();
  const mirrored = directional && isRtl;

  return (
    <Glyph
      size={iconSizes[size]}
      strokeWidth={ICON_STROKE}
      color={toneColor(colors, tone)}
      style={mirrored ? { transform: [{ scaleX: -1 }] } : undefined}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
