import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Text } from './Text';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'neutral';

export type BadgeProps = {
  label: string;
  tone?: BadgeTone;
};

const icons: Record<BadgeTone, LucideIcon> = {
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
  neutral: Info,
};

export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const { colors } = useTheme();
  const Icon = icons[tone];
  const toneColor = tone === 'neutral' ? colors.textSecondary : colors[tone];

  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[styles.base, { borderColor: toneColor, backgroundColor: colors.surface }]}
    >
      <Icon size={16} color={toneColor} />
      <Text variant="small" weight="semibold">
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
    borderWidth: 1.5,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
});
