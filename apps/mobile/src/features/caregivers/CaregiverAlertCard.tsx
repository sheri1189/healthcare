import { BellRing } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Icon, PressableScale, Text } from '@/components/ui';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  count: number;
  onPress: () => void;
};

export function CaregiverAlertCard({ count, onPress }: Props) {
  const { t } = useTranslation();
  return (
    <PressableScale
      haptic
      accessibilityRole="button"
      accessibilityLabel={`${t('caregivers.alertsTitle')}. ${t('caregivers.cardSubtitle', { count })}`}
      onPress={onPress}
    >
      <Card style={styles.card}>
        <View style={styles.icon}>
          <Icon icon={BellRing} tone="warning" />
        </View>
        <View style={styles.text}>
          <Text variant="heading" weight="semibold">
            {t('caregivers.alertsTitle')}
          </Text>
          <Text variant="small" tone="secondary">
            {t('caregivers.cardSubtitle', { count })}
          </Text>
        </View>
      </Card>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.card },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xs },
});
