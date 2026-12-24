import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import type { TableRow } from './chartData';

export type DataTableProps = {
  headers: string[];
  rows: TableRow[];
};

export function DataTable({ headers, rows }: DataTableProps) {
  const { colors } = useTheme();

  return (
    <View accessibilityRole="summary" style={styles.table}>
      <View style={[styles.row, { borderBottomColor: colors.border }]}>
        {headers.map((header) => (
          <Text key={header} variant="caption" tone="secondary" style={styles.cell}>
            {header}
          </Text>
        ))}
      </View>
      {rows.map((row) => (
        <View key={row.key} style={[styles.row, { borderBottomColor: colors.border }]}>
          {row.cells.map((cell, index) => (
            <Text key={`${row.key}-${index}`} variant="small" style={styles.cell}>
              {cell}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { gap: 0 },
  row: {
    flexDirection: 'row',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  cell: { flex: 1 },
});
