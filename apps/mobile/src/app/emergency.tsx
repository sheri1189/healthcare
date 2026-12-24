import { Phone, Siren, WifiOff } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

import {
  Badge,
  Button,
  GradientCard,
  Icon,
  Reveal,
  Screen,
  ScreenHeader,
  Text,
} from '@/components/ui';
import { EMERGENCY_NUMBERS } from '@/config/app';
import { warningFeedback } from '@/lib/haptics';
import { spacing } from '@/theme/tokens';

export default function EmergencyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  const call = async (number: string) => {
    setFailed(false);
    warningFeedback();
    try {
      await Linking.openURL(`tel:${number}`);
    } catch {
      setFailed(true);
    }
  };

  return (
    <Screen
      header={<ScreenHeader backLabel={t('common.back')} onBack={() => router.back()} />}
    >
      <Reveal index={0}>
        <GradientCard variant="emergency">
          <Icon icon={Siren} size="xl" tone="onPrimary" />
          <View style={styles.copy}>
            <Text variant="display" weight="bold" tone="onPrimary" accessibilityRole="header">
              {t('emergency.title')}
            </Text>
            <Text tone="onPrimary">{t('emergency.subtitle')}</Text>
          </View>
          <Badge tone="neutral" icon={WifiOff} label={t('emergency.offlineBadge')} />
        </GradientCard>
      </Reveal>
      <Reveal index={1}>
        <View style={styles.actions}>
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
        </View>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  copy: {
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.md,
  },
});
