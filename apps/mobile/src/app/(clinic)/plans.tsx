import { ClipboardList, Plus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button, Card, ListRow, Screen, ScreenHeader } from '@/components/ui';
import { useDeleteDentalPlan, useDentalPlans } from '@/features/clinic/api';
import { QueryState } from '@/features/clinic/QueryState';
import { planItems, planTotals } from '@/features/clinic/schema';

export default function PlansScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const plans = useDentalPlans();
  const remove = useDeleteDentalPlan();

  return (
    <Screen header={<ScreenHeader title={t('clinic.treatmentPlans')} />}>
      <Button label={t('clinic.planBuilder')} icon={Plus} onPress={() => router.push('/plan-builder')} />
      <QueryState
        isPending={plans.isPending}
        isError={plans.isError}
        isEmpty={(plans.data?.length ?? 0) === 0}
        emptyIcon={ClipboardList}
        emptyTitle={t('clinic.noPlansTitle')}
        emptyMessage={t('clinic.noPlansMessage')}
        onRetry={() => void plans.refetch()}
      >
        <Card padded={false}>
          {(plans.data ?? []).map((plan) => {
            const totals = planTotals(planItems(plan));
            return (
              <ListRow
                key={plan.id}
                icon={ClipboardList}
                title={plan.title || t('clinic.treatmentPlans')}
                subtitle={`${t('clinic.totalSittings')}: ${plan.total_sittings ?? plan.sittings.length ?? totals.sittings} · ${t('clinic.estimatedCost')}: ${plan.estimate ?? plan.estimated_cost ?? totals.cost}`}
                onPress={() => router.push({ pathname: '/plan-builder', params: { id: plan.id } })}
              />
            );
          })}
        </Card>
        {(plans.data ?? []).map((plan) => (
          <Button
            key={`delete-${plan.id}`}
            label={`${t('clinic.delete')}: ${plan.title || plan.id.slice(0, 8)}`}
            variant="ghost"
            loading={remove.isPending}
            onPress={() => remove.mutate(plan.id)}
          />
        ))}
      </QueryState>
    </Screen>
  );
}
