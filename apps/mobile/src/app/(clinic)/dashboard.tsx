import { BellRing, Building2 } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, ListRow, Screen, ScreenHeader, SectionHeader, StatTile, Text } from '@/components/ui';
import { useClinicAnalytics, useClinicianAlerts } from '@/features/clinic/api';
import { QueryState } from '@/features/clinic/QueryState';
import { useMyClinic } from '@/features/clinic/useMyClinic';
import { spacing } from '@/theme/tokens';

export default function DashboardScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { clinic } = useMyClinic();
  const analytics = useClinicAnalytics(clinic?.id);
  const alerts = useClinicianAlerts();
  const data = analytics.data;

  return (
    <Screen header={<ScreenHeader title={clinic?.name ?? t('clinic.dashboard')} />}>
      {!clinic ? (
        <View style={styles.section}>
          <Text variant="heading" weight="semibold">{t('clinic.noClinicTitle')}</Text>
          <Text tone="secondary">{t('clinic.noClinicMessage')}</Text>
          <Button label={t('clinic.clinicSetup')} icon={Building2} onPress={() => router.push('/setup')} />
        </View>
      ) : (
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
                <View style={styles.flex}><StatTile label={t('clinic.waitingCount')} value={String(data.waiting)} /></View>
                <View style={styles.flex}>
                  <StatTile
                    label={t('clinic.averageWait')}
                    value={data.average_wait_minutes != null ? t('clinic.minutes', { count: Math.round(data.average_wait_minutes) }) : '—'}
                  />
                </View>
              </View>
              <View style={styles.row}>
                <View style={styles.flex}><StatTile label={t('clinic.seenToday')} value={String(data.seen_today)} /></View>
                <View style={styles.flex}><StatTile label={t('clinic.noShows')} value={String(data.no_shows)} /></View>
              </View>
              <StatTile label={t('clinic.followupsDue')} value={String(data.followups_due)} />
              <Button label={t('clinic.queue')} onPress={() => router.push('/queue')} />
            </View>
          ) : null}
        </QueryState>
      )}
      <SectionHeader title={t('clinic.clinicianAlerts')} />
      {(alerts.data?.length ?? 0) === 0 ? (
        <Text tone="secondary">{t('clinic.noAlerts')}</Text>
      ) : (
        <Card padded={false}>
          {(alerts.data ?? []).map((alert) => (
            <ListRow
              key={alert.id}
              icon={BellRing}
              title={alert.patient_name ?? t('clinic.patients')}
              subtitle={
                alert.outcome === 'worse'
                  ? t('clinic.worseOutcome')
                  : t('clinic.followupOutcome', { outcome: alert.outcome ?? alert.kind })
              }
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
});
