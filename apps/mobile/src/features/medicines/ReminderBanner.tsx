import { BellOff, BellRing } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Card, Icon, Text } from '@/components/ui';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@/theme/tokens';

import { replanReminders } from './engine';
import { useReminderStatus } from './reminderStatus';
import {
  getReminderPermission,
  requestReminderPermission,
  type ReminderPermission,
} from './reminders';

export function ReminderBanner() {
  const { t } = useTranslation();
  const [permission, setPermission] = useState<ReminderPermission | null>(null);
  const problem = useReminderStatus((state) => state.dose);

  useEffect(() => {
    let active = true;
    void getReminderPermission().then((value) => {
      if (active) {
        setPermission(value);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const enable = useCallback(async () => {
    const result = await requestReminderPermission();
    setPermission(result);
    if (result === 'granted') {
      await replanReminders();
    }
  }, []);

  if (permission === null) {
    return null;
  }
  if (permission === 'granted' && problem === null) {
    return null;
  }

  const message =
    permission === 'granted'
      ? t('medicines.reminders.failed')
      : permission === 'undetermined'
        ? t('medicines.reminders.enableBody')
        : permission === 'denied'
          ? t('medicines.reminders.denied')
          : t('medicines.reminders.unavailable');

  return (
    <Card>
      <View style={styles.header}>
        <Icon icon={permission === 'undetermined' ? BellRing : BellOff} tone="brand" />
        <Text variant="heading" weight="semibold" accessibilityRole="header">
          {t('medicines.reminders.enableTitle')}
        </Text>
      </View>
      <Text tone="secondary">{message}</Text>
      {permission === 'undetermined' ? (
        <Button
          label={t('medicines.reminders.enable')}
          icon={BellRing}
          onPress={() => void enable()}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
});
