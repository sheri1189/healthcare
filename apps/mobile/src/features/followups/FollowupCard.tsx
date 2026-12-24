import { ClipboardCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Icon, PressableScale, Text } from '@/components/ui';
import { radius, spacing } from '@/theme/tokens';

import type { Followup } from './schema';

type Props = {
  followup: Followup;
  count: number;
  onPress: () => void;
};

export function FollowupCard({ followup, count, onPress }: Props) {
  const { t } = useTranslation();
  const names = followup.medicine_names.join(', ');
  return (
    <PressableScale
      haptic
      accessibilityRole="button"
      accessibilityLabel={`${t('followups.title')}. ${t('followups.cardSubtitle', { count })}`}
      onPress={onPress}
    >
      <Card style={styles.card}>
        <View style={styles.icon}>
          <Icon icon={ClipboardCheck} tone="accent" />
        </View>
        <View style={styles.text}>
          <Text variant="heading" weight="semibold">
            {t('followups.title')}
          </Text>
          <Text variant="small" tone="secondary">
            {t('followups.cardSubtitle', { count })}
          </Text>
          {names ? (
            <Text variant="small" numberOfLines={1}>
              {names}
            </Text>
          ) : null}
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
