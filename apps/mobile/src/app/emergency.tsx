import { Phone } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { EMERGENCY_NUMBERS } from '@/config/app';
import { spacing } from '@/theme/tokens';

export default function EmergencyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  const call = async (number: string) => {
    setFailed(false);
    try {
      await Linking.openURL(`tel:${number}`);
    } catch {
      setFailed(true);
    }
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="display" weight="bold" tone="danger" accessibilityRole="header">
          {t('emergency.title')}
        </Text>
        <Text tone="secondary">{t('emergency.subtitle')}</Text>
      </View>
      <Button
        label={t('emergency.callRescue')}
        icon={Phone}
        variant="danger"
        onPress={() => void call(EMERGENCY_NUMBERS.rescue)}
      />
      <Button
        label={t('emergency.callEdhi')}
        icon={Phone}
        variant="danger"
        onPress={() => void call(EMERGENCY_NUMBERS.edhi)}
      />
      {failed ? (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {t('emergency.callFailed')}
        </Text>
      ) : null}
      <Button label={t('common.back')} variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
});
