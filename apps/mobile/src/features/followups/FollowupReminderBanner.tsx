import { BellOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Icon, Text } from '@/components/ui';
import { useReminderStatus } from '@/features/medicines/reminderStatus';
import { spacing } from '@/theme/tokens';

export function FollowupReminderBanner() {
  const { t } = useTranslation();
  const problem = useReminderStatus((state) => state.followup);
  if (problem === null) {
    return null;
  }
  return (
    <Card>
      <View style={styles.header}>
        <Icon icon={BellOff} tone="warning" />
        <Text variant="heading" weight="semibold" accessibilityRole="header">
          {t('followups.reminderProblemTitle')}
        </Text>
      </View>
      <Text tone="secondary">
        {t(problem === 'denied' ? 'followups.reminderDenied' : 'followups.reminderFailed')}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
