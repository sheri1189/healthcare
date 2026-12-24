import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Card } from './Card';
import { Text } from './Text';

export type StatTileProps = {
  label: string;
  value: string;
  unit?: string;
  icon?: LucideIcon;
};

export function StatTile({ label, value, unit, icon: Icon }: StatTileProps) {
  const { colors } = useTheme();
  const spoken = unit ? `${label}: ${value} ${unit}` : `${label}: ${value}`;

  return (
    <Card accessible accessibilityLabel={spoken} style={styles.tile}>
      <View style={styles.header}>
        {Icon ? <Icon size={18} color={colors.textSecondary} /> : null}
        <Text variant="small" tone="secondary">
          {label}
        </Text>
      </View>
      <View style={styles.valueRow}>
        <Text variant="title" weight="bold">
          {value}
        </Text>
        {unit ? (
          <Text variant="small" tone="secondary">
            {unit}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
  },
});
