import { useTranslation } from 'react-i18next';

import { Screen, ScreenHeader } from '@/components/ui';
import { QueryState } from '@/features/clinic/QueryState';
import { useStudentQuota } from '@/features/student/api';
import { QuotaRings } from '@/features/student/QuotaRings';

export default function StudentQuotaScreen() {
  const { t } = useTranslation();
  const quota = useStudentQuota();
  const items = quota.data ?? [];
  return (
    <Screen header={<ScreenHeader title={t('student.quota')} />}>
      <QueryState isPending={quota.isPending} isError={quota.isError} isEmpty={items.length === 0} emptyTitle={t('student.noQuota')} emptyMessage={t('student.noQuotaMessage')} onRetry={() => void quota.refetch()}>
        <QuotaRings items={items} />
      </QueryState>
    </Screen>
  );
}
