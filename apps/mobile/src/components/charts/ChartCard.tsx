import { BarChart3, Table2 } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/theme/tokens';

import type { TableRow } from './chartData';
import { DataTable } from './DataTable';

export type LegendItem = { key: string; label: string; color: string };

export type ChartCardProps = {
  title: string;
  subtitle?: string;
  legend?: LegendItem[];
  empty: boolean;
  emptyTitle: string;
  emptyMessage: string;
  readout?: string | null;
  tableHeaders: string[];
  tableRows: TableRow[];
  children: ReactNode;
};

export function ChartCard({
  title,
  subtitle,
  legend,
  empty,
  emptyTitle,
  emptyMessage,
  readout,
  tableHeaders,
  tableRows,
  children,
}: ChartCardProps) {
  const { t } = useTranslation();
  const [table, setTable] = useState(false);

  return (
    <Card>
      <View style={styles.header}>
        <View style={styles.titles}>
          <Text variant="heading">{title}</Text>
          {subtitle ? (
            <Text variant="small" tone="secondary">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {empty ? null : (
          <IconButton
            icon={table ? BarChart3 : Table2}
            label={t(table ? 'charts.showChart' : 'charts.showTable')}
            onPress={() => setTable((value) => !value)}
          />
        )}
      </View>
      {empty ? (
        <EmptyState icon={BarChart3} title={emptyTitle} message={emptyMessage} />
      ) : (
        <>
          {legend && legend.length > 1 ? (
            <View style={styles.legend} accessibilityRole="list">
              {legend.map((item) => (
                <View key={item.key} style={styles.legendItem}>
                  <View style={[styles.swatch, { backgroundColor: item.color }]} />
                  <Text variant="caption" tone="secondary">
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          {table ? <DataTable headers={tableHeaders} rows={tableRows} /> : children}
          {!table && readout ? (
            <Text variant="small" accessibilityLiveRegion="polite">
              {readout}
            </Text>
          ) : null}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  titles: { flex: 1 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 14, height: 14, borderRadius: 4 },
});
