import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { chartSeries, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Props = {
  title: string;
  data: { label: string; count: number }[];
  table: boolean;
};

export function BarChart({ title, data, table }: Props) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const palette = chartSeries[scheme];
  const max = Math.max(1, ...data.map((item) => item.count));
  if (data.length === 0) {
    return (
      <View style={styles.section}>
        <Text variant="heading" weight="semibold">{title}</Text>
        <Text tone="secondary">{t('clinic.noAnalytics')}</Text>
      </View>
    );
  }
  if (table) {
    return (
      <View style={styles.section} accessibilityLabel={title}>
        <Text variant="heading" weight="semibold">{title}</Text>
        {data.map((item) => (
          <View key={item.label} style={[styles.tableRow, { borderBottomColor: colors.border }]}>
            <Text>{item.label}</Text>
            <Text weight="semibold">{String(item.count)}</Text>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={styles.section} accessibilityLabel={title}>
      <Text variant="heading" weight="semibold">{title}</Text>
      {data.map((item, index) => (
        <View key={item.label} style={styles.barRow}>
          <Text variant="small" style={styles.label} numberOfLines={1}>{item.label}</Text>
          <View style={[styles.track, { backgroundColor: colors.border }]}>
            <View
              style={[
                styles.bar,
                {
                  backgroundColor: palette[index % palette.length],
                  width: `${Math.round((item.count / max) * 100)}%`,
                },
              ]}
            />
          </View>
          <Text variant="small" weight="semibold">{String(item.count)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { width: 72 },
  track: { flex: 1, height: 16, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { height: 16, borderRadius: radius.pill },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
});
