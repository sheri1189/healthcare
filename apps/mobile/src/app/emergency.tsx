import { IdCard, Phone, Siren, WifiOff } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

import {
  Badge,
  Button,
  Card,
  EmptyState,
  GradientCard,
  Icon,
  Reveal,
  Screen,
  ScreenHeader,
  Text,
} from '@/components/ui';
import { EMERGENCY_NUMBERS } from '@/config/app';
import { EmergencyCardView } from '@/features/emergency/EmergencyCardView';
import { hasContent } from '@/features/emergency/schema';
import { useEmergencyCard } from '@/features/emergency/store';
import { warningFeedback } from '@/lib/haptics';
import { spacing } from '@/theme/tokens';

export default function EmergencyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const card = useEmergencyCard((state) => state.card);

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
      <Reveal index={2}>
        {card && hasContent(card) ? (
          <EmergencyCardView card={card} onEdit={() => router.push('/emergency-card')} />
        ) : (
          <Card>
            <EmptyState
              icon={IdCard}
              title={t('emergencyCard.emptyTitle')}
              message={t('emergencyCard.emptyMessage')}
              actionLabel={t('emergencyCard.create')}
              onAction={() => router.push('/emergency-card')}
            />
          </Card>
        )}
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
