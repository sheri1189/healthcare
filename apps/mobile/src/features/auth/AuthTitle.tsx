import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export type AuthTitleProps = {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
};

const BADGE = 64;

export function AuthTitle({ icon, title, subtitle }: AuthTitleProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
        <Icon icon={icon} size="lg" tone="brand" />
      </View>
      <Text variant="title" weight="bold" accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? (
        <Text tone="secondary">{subtitle}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: radius.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
