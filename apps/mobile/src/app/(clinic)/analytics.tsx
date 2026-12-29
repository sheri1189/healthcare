import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Screen, ScreenHeader, SegmentedControl, StatTile } from '@/components/ui';
import { useClinicAnalytics } from '@/features/clinic/api';
import { BarChart } from '@/features/clinic/BarChart';
import { QueryState } from '@/features/clinic/QueryState';
import { useMyClinic } from '@/features/clinic/useMyClinic';
import { spacing } from '@/theme/tokens';

export default function AnalyticsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { clinic } = useMyClinic();
  const analytics = useClinicAnalytics(clinic?.id);
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const data = analytics.data;

  return (
    <Screen header={<ScreenHeader title={t('clinic.analytics')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <SegmentedControl
        value={view}
        options={[
          { value: 'chart', label: t('clinic.chartView') },
          { value: 'table', label: t('clinic.tableView') },
        ]}
        onChange={setView}
      />
      <QueryState
        isPending={analytics.isPending}
        isError={analytics.isError}
        isEmpty={!data}
        emptyTitle={t('clinic.noAnalytics')}
        onRetry={() => void analytics.refetch()}
      >
        {data ? (
          <View style={styles.section}>
            <View style={styles.row}>
              <View style={styles.flex}><StatTile label={t('clinic.seenToday')} value={String(data.seen_today)} /></View>
              <View style={styles.flex}><StatTile label={t('clinic.noShows')} value={String(data.no_shows)} /></View>
            </View>
            <Card>
              <BarChart
                title={t('clinic.patientsPerDay')}
                table={view === 'table'}
                data={data.patients_per_day.map((item) => ({ label: item.day.slice(5), count: item.count }))}
              />
            </Card>
            <Card>
              <BarChart
                title={t('clinic.peakHours')}
                table={view === 'table'}
                data={data.peak_hours.map((item) => ({ label: `${item.hour}:00`, count: item.count }))}
              />
            </Card>
          </View>
        ) : null}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
});
