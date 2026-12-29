import { History } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Card, ListRow, Screen, ScreenHeader } from '@/components/ui';
import { QueryState } from '@/features/clinic/QueryState';
import { usePharmacistHistory } from '@/features/network/api';

export default function ReviewHistoryScreen() {
  const { t } = useTranslation();
  const history = usePharmacistHistory();
  const items = history.data ?? [];

  return (
    <Screen header={<ScreenHeader title={t('network.history')} />}>
      <QueryState
        isPending={history.isPending}
        isError={history.isError}
        isEmpty={items.length === 0}
        emptyTitle={t('network.noHistoryTitle')}
        emptyMessage={t('network.noHistoryMessage')}
        emptyIcon={History}
        onRetry={() => void history.refetch()}
      >
        <Card padded={false}>
          {items.map((item) => (
            <ListRow
              key={`${item.prescription_id}-${item.reviewed_at ?? ''}`}
              icon={History}
              title={item.items.map((entry) => entry.name ?? '').filter(Boolean).join(', ') || t('network.review')}
              subtitle={[
                item.decision ? t('network.decision', { decision: item.decision }) : null,
                item.reviewed_at?.slice(0, 10),
              ]
                .filter(Boolean)
                .join(' - ')}
            />
          ))}
        </Card>
      </QueryState>
    </Screen>
  );
}
