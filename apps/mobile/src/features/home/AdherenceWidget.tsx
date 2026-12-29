import { Flame } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Icon, PressableScale, ProgressRing, Text } from '@/components/ui';
import type { PatientAnalytics } from '@/features/vitals/schema';
import { useFormat } from '@/i18n/format';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  analytics: PatientAnalytics;
  onPress?: () => void;
};

export function AdherenceWidget({ analytics, onPress }: Props) {
  const { t } = useTranslation();
  const format = useFormat();
  const percent = analytics.adherence_percent;
  const label =
    percent === null
      ? t('home.adherence.noData')
      : t('home.adherence.accessibility', { percent: format.number(percent) });

  const card = (
    <Card style={styles.card}>
      <ProgressRing progress={(percent ?? 0) / 100} accessibilityLabel={label} size={88}>
        <Text weight="bold">{percent === null ? t('trends.none') : `${format.number(percent)}%`}</Text>
      </ProgressRing>
      <View style={styles.text}>
        <Text variant="heading" weight="semibold">
          {t('home.adherence.title')}
        </Text>
        <Text variant="small" tone="secondary">
          {t(percent === null ? 'home.adherence.noData' : 'home.adherence.subtitle')}
        </Text>
        <View style={styles.streak}>
          <Icon icon={Flame} tone="accent" size="xs" />
          <Text variant="small" weight="semibold">
            {t('home.adherence.streak', { days: format.number(analytics.streak_days) })}
          </Text>
        </View>
      </View>
    </Card>
  );

  if (!onPress) {
    return card;
  }
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${t('home.adherence.title')}. ${label}`} onPress={onPress}>
      {card}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, borderRadius: radius.card },
  text: { flex: 1, gap: spacing.xs },
  streak: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
