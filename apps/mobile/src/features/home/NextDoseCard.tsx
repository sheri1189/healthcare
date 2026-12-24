import { CircleCheck, Clock, Pill, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, EmptyState, GradientCard, Icon, Text } from '@/components/ui';
import { karachiTimeOf } from '@/features/medicines/dosePlan';
import type { TodayDose } from '@/features/medicines/useTodayDoses';
import { spacing } from '@/theme/tokens';

type Props = {
  hasMedicines: boolean;
  doses: TodayDose[];
  onAdd: () => void;
  onTaken: (dose: TodayDose) => void;
};

export const pickNextDose = (doses: TodayDose[]): TodayDose | null =>
  doses.find((dose) => dose.status === 'due') ?? null;

export function NextDoseCard({ hasMedicines, doses, onAdd, onTaken }: Props) {
  const { t } = useTranslation();

  if (!hasMedicines) {
    return (
      <Card>
        <EmptyState
          icon={Pill}
          title={t('home.nextDose.emptyTitle')}
          message={t('home.nextDose.emptyMessage')}
          actionLabel={t('medicines.add')}
          onAction={onAdd}
        />
      </Card>
    );
  }

  const next = pickNextDose(doses);
  if (!next) {
    return (
      <Card>
        <View style={styles.done}>
          <Icon icon={CircleCheck} tone="success" size="lg" />
          <View style={styles.text}>
            <Text variant="heading" weight="semibold">
              {t(doses.length === 0 ? 'home.nextDose.noneToday' : 'home.nextDose.allDone')}
            </Text>
            <Text variant="small" tone="secondary">
              {t(doses.length === 0 ? 'home.nextDose.noneTodayHint' : 'home.nextDose.allDoneHint')}
            </Text>
          </View>
        </View>
      </Card>
    );
  }

  const title = next.strength ? `${next.name} · ${next.strength}` : next.name;
  return (
    <GradientCard>
      <View style={styles.head}>
        <Icon icon={Clock} tone="onPrimary" />
        <Text variant="small" tone="onPrimary" weight="semibold">
          {t('home.nextDose.label')}
        </Text>
      </View>
      <Text variant="title" weight="bold" tone="onPrimary">
        {title}
      </Text>
      <Text tone="onPrimary">{t('medicines.dueAt', { time: karachiTimeOf(next.dueMs) })}</Text>
      <Button
        label={t('medicines.actions.taken')}
        icon={Plus}
        variant="secondary"
        size="lg"
        onPress={() => onTaken(next)}
      />
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  done: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1 },
});
