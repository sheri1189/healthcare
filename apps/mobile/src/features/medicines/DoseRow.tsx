import { Check, Clock, SkipForward } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, Button, Text } from '@/components/ui';
import type { BadgeTone } from '@/components/ui/Badge';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { HOUR_MS, karachiTimeOf, type DoseState } from './dosePlan';
import type { TodayDose } from './useTodayDoses';

const tones: Record<DoseState, BadgeTone> = {
  due: 'warning',
  taken: 'success',
  skipped: 'neutral',
  missed: 'danger',
};

export const ACTION_WINDOW_MS = 2 * HOUR_MS;

type Props = {
  dose: TodayDose;
  nowMs: number;
  onTaken: () => void;
  onSkip: () => void;
  onSnooze: () => void;
};

export function DoseRow({ dose, nowMs, onTaken, onSkip, onSnooze }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const open = dose.status === 'due' || dose.status === 'missed';
  const canAct = open && dose.dueMs <= nowMs + ACTION_WINDOW_MS;
  const time = karachiTimeOf(dose.dueMs);
  const title = dose.strength ? `${dose.name} · ${dose.strength}` : dose.name;

  return (
    <View
      accessible={false}
      style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <View style={styles.head}>
        <View style={styles.text}>
          <Text weight="semibold">{title}</Text>
          <Text variant="small" tone="secondary">
            {t('medicines.dueAt', { time })}
            {dose.synced ? '' : ` · ${t('medicines.notSynced')}`}
          </Text>
        </View>
        <Badge tone={tones[dose.status]} label={t(`medicines.status.${dose.status}`)} />
      </View>
      {canAct ? (
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button label={t('medicines.actions.taken')} icon={Check} size="sm" onPress={onTaken} />
          </View>
          <View style={styles.action}>
            <Button
              label={t('medicines.actions.skip')}
              icon={SkipForward}
              size="sm"
              variant="secondary"
              onPress={onSkip}
            />
          </View>
          {dose.status === 'due' ? (
            <View style={styles.action}>
              <Button
                label={t('medicines.actions.snooze')}
                icon={Clock}
                size="sm"
                variant="outline"
                onPress={onSnooze}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    padding: spacing.md,
    gap: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  text: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  action: {
    flexGrow: 1,
    flexBasis: 96,
  },
});
