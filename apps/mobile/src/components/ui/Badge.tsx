import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import type { Tone } from '@/theme/tone';
import { toneColor } from '@/theme/tone';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Icon } from './Icon';
import { Text } from './Text';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'neutral';

export type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  icon?: LucideIcon;
};

const defaultIcons: Record<BadgeTone, LucideIcon> = {
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
  neutral: Info,
};

const iconTone: Record<BadgeTone, Tone> = {
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  neutral: 'secondary',
};

export function Badge({ label, tone = 'neutral', icon }: BadgeProps) {
  const { colors } = useTheme();

  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[
        styles.base,
        { borderColor: toneColor(colors, iconTone[tone]), backgroundColor: colors.surface },
      ]}
    >
      <Icon icon={icon ?? defaultIcons[tone]} size="xs" tone={iconTone[tone]} />
      <Text variant="caption" weight="semibold">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
    minHeight: 24,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
  },
});
