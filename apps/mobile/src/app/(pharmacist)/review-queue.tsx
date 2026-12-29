import { ClipboardList, Clock, BadgeCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ChartCard } from '@/components/charts/ChartCard';
import { Badge, Button, Card, ListRow, Screen, ScreenHeader, StatTile, Text, useToast } from '@/components/ui';
import { BarChart } from '@/features/clinic/BarChart';
import { QueryState } from '@/features/clinic/QueryState';
import { useClaimReview, usePharmacistAnalytics, usePharmacistQueue } from '@/features/network/api';
import { isClaimed, reviewsChartData, sortQueueOldest } from '@/features/network/schema';
import { spacing } from '@/theme/tokens';

export default function ReviewQueueScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const queue = usePharmacistQueue();
  const analytics = usePharmacistAnalytics();
  const claim = useClaimReview();
  const toast = useToast();
  const chartData = reviewsChartData(analytics.data?.reviews_per_day ?? []);
  const items = sortQueueOldest(queue.data ?? []);

  return (
    <Screen header={<ScreenHeader title={t('network.queue')} />}>
      <Text tone="secondary">{t('network.identityHidden')}</Text>
      <View style={styles.stats}>
        <StatTile label={t('network.queueSize')} value={String(analytics.data?.queue_size ?? items.length)} icon={ClipboardList} />
        <StatTile
          label={t('network.oldest')}
          value={analytics.data?.oldest_waiting_minutes != null ? t('network.minutes', { count: Math.round(analytics.data.oldest_waiting_minutes) }) : '-'}
          icon={Clock}
        />
        <StatTile label={t('network.verifiedToday')} value={String(analytics.data?.verified_today ?? 0)} icon={BadgeCheck} />
      </View>
      <ChartCard
        title={t('network.reviewsPerDay')}
        empty={chartData.length === 0 || chartData.every((row) => row.count === 0)}
        emptyTitle={t('network.noReviewsTitle')}
        emptyMessage={t('network.noReviewsMessage')}
        tableHeaders={[t('network.day'), t('network.reviewsCount')]}
        tableRows={chartData.map((row) => ({ key: row.label, cells: [row.label, String(row.count)] }))}
      >
        <BarChart title={t('network.reviewsPerDay')} data={chartData} table={false} />
      </ChartCard>
      <QueryState
        isPending={queue.isPending}
        isError={queue.isError}
        isEmpty={items.length === 0}
        emptyTitle={t('network.noQueueTitle')}
        emptyMessage={t('network.noQueueMessage')}
        emptyIcon={ClipboardList}
        onRetry={() => void queue.refetch()}
      >
        <Card padded={false}>
          {items.map((item) => (
            <ListRow
              key={item.prescription_id}
              icon={ClipboardList}
              title={item.items.map((entry) => entry.name ?? '').filter(Boolean).join(', ') || t('network.review')}
              subtitle={item.submitted_at ? t('network.submitted', { date: item.submitted_at.slice(0, 10) }) : undefined}
              trailing={
                <View style={styles.trailing}>
                  {item.is_sample ? <Badge label={t('network.sampleData')} tone="warning" /> : null}
                  {isClaimed(item) ? (
                    <Badge label={t('network.claimed')} tone="success" />
                  ) : (
                    <Button
                      label={t('network.claim')}
                      variant="secondary"
                      loading={claim.isPending}
                      onPress={() =>
                        void claim
                          .mutateAsync(item.prescription_id)
                          .catch(() => toast.show(t('network.claimError'), 'danger'))
                      }
                    />
                  )}
                </View>
              }
              onPress={() =>
                router.push({ pathname: '/review-detail', params: { prescriptionId: item.prescription_id } })
              }
            />
          ))}
        </Card>
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  trailing: { alignItems: 'flex-end', gap: spacing.xs },
});
