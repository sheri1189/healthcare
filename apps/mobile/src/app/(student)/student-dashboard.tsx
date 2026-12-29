import { CalendarClock, ClipboardCheck, ClipboardList } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ChartCard } from '@/components/charts/ChartCard';
import { Button, ListRow, Screen, ScreenHeader, StatTile, Text } from '@/components/ui';
import { BarChart } from '@/features/clinic/BarChart';
import { QueryState } from '@/features/clinic/QueryState';
import { useStudentAnalytics, useStudentCases, useStudentQuota } from '@/features/student/api';
import { QuotaRings } from '@/features/student/QuotaRings';
import { quotaDone, quotaRequired } from '@/features/student/schema';
import { spacing } from '@/theme/tokens';

export default function StudentDashboardScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const analytics = useStudentAnalytics();
  const quota = useStudentQuota();
  const cases = useStudentCases();
  const items = quota.data?.length ? quota.data : (analytics.data?.rings?.length ? analytics.data.rings : (analytics.data?.quota ?? []));
  const pending = (cases.data ?? []).filter((item) => item.status === 'submitted').length;
  const upcoming = (cases.data ?? []).filter((item) => item.date >= new Date().toISOString().slice(0, 10)).length;
  const grouped = items.flatMap((item) => [
    { label: `${item.department} ${t('student.required')}`, count: quotaRequired(item) },
    { label: `${item.department} ${t('student.done')}`, count: quotaDone(item) },
  ]);
  const weekly = (analytics.data?.cases_per_week ?? []).map((row) => ({ label: row.week, count: row.count }));

  return (
    <Screen header={<ScreenHeader title={t('student.dashboard')} />}>
      <View style={styles.stats}>
        <StatTile label={t('student.pendingApprovals')} value={String(analytics.data?.pending_approvals ?? pending)} icon={ClipboardCheck} />
        <StatTile label={t('student.upcomingCases')} value={String(analytics.data?.upcoming_cases ?? upcoming)} icon={CalendarClock} />
        <StatTile label={t('student.totalCases')} value={String(analytics.data?.total_cases ?? (cases.data ?? []).length)} icon={ClipboardList} />
      </View>
      <Text variant="heading" weight="semibold">{t('student.quotaRings')}</Text>
      <QueryState isPending={quota.isPending} isError={quota.isError} isEmpty={items.length === 0} emptyTitle={t('student.noQuota')} emptyMessage={t('student.noQuotaMessage')} onRetry={() => void quota.refetch()}>
        <QuotaRings items={items} />
      </QueryState>
      <ChartCard title={t('student.quotaChart')} empty={grouped.length === 0} emptyTitle={t('student.noQuota')} emptyMessage={t('student.noQuotaMessage')} tableHeaders={[t('student.department'), t('student.count')]} tableRows={grouped.map((row) => ({ key: row.label, cells: [row.label, String(row.count)] }))}>
        <BarChart title={t('student.quotaChart')} data={grouped} table={false} />
      </ChartCard>
      <ChartCard title={t('student.casesPerWeek')} empty={weekly.length === 0} emptyTitle={t('student.noCases')} emptyMessage={t('student.noCasesMessage')} tableHeaders={[t('student.week'), t('student.count')]} tableRows={weekly.map((row) => ({ key: row.label, cells: [row.label, String(row.count)] }))}>
        <BarChart title={t('student.casesPerWeek')} data={weekly} table={false} />
      </ChartCard>
      <ListRow title={t('student.approvals')} subtitle={String(pending)} onPress={() => router.push('/student-approvals')} />
      <ListRow title={t('student.matchesTitle')} onPress={() => router.push('/student-matches')} />
      <Button label={t('student.addCase')} size="lg" onPress={() => router.push('/student-case-form')} />
    </Screen>
  );
}

const styles = StyleSheet.create({ stats: { flexDirection: 'row', gap: spacing.sm } });
