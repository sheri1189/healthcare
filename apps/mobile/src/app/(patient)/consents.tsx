import { Ban, Check, ShieldCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Badge,
  Button,
  Card,
  ErrorState,
  Icon,
  Reveal,
  Screen,
  ScreenHeader,
  SkeletonCard,
  Text,
  useToast,
} from '@/components/ui';
import { useConsents, useGrantConsent, useRevokeConsent } from '@/features/consents/api';
import { CONSENT_TYPES, type Consent, type ConsentType } from '@/features/consents/schema';
import { useNetwork } from '@/lib/useNetwork';
import { spacing } from '@/theme/tokens';

export default function ConsentsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { isOffline } = useNetwork();
  const { data, isPending, isError, refetch } = useConsents();
  const grant = useGrantConsent();
  const revoke = useRevokeConsent();
  const [busy, setBusy] = useState<ConsentType | null>(null);

  const activeFor = (type: ConsentType): Consent | undefined =>
    data?.find((item) => item.type === type && item.profile_id === null);

  const toggle = async (type: ConsentType) => {
    setBusy(type);
    try {
      const active = activeFor(type);
      if (active) {
        await revoke.mutateAsync(active.id);
      } else {
        await grant.mutateAsync(type);
      }
      toast.show(t('consents.updated'), 'success');
    } catch {
      toast.show(t('consents.updateError'), 'danger');
    } finally {
      setBusy(null);
    }
  };

  const renderBody = () => {
    if (data) {
      return CONSENT_TYPES.map((type, index) => {
        const active = activeFor(type);
        return (
          <Reveal key={type} index={index}>
            <Card>
              <View style={styles.titleRow}>
                <Text variant="heading" weight="semibold" accessibilityRole="header" style={styles.title}>
                  {t(`consents.${type}.title`)}
                </Text>
                <Badge
                  tone={active ? 'success' : 'neutral'}
                  label={active ? t('consents.granted') : t('consents.notGranted')}
                />
              </View>
              <Text tone="secondary">{t(`consents.${type}.body`)}</Text>
              <Button
                label={active ? t('consents.withdraw') : t('consents.allow')}
                icon={active ? Ban : Check}
                variant={active ? 'outline' : 'primary'}
                loading={busy === type}
                disabled={busy !== null && busy !== type}
                onPress={() => void toggle(type)}
              />
            </Card>
          </Reveal>
        );
      });
    }
    if (isOffline) {
      return (
        <ErrorState
          offline
          title={t('profiles.offlineTitle')}
          message={t('consents.offlineMessage')}
        />
      );
    }
    if (isPending) {
      return (
        <View accessibilityLabel={t('common.loading')} accessibilityLiveRegion="polite" style={styles.list}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      );
    }
    if (isError) {
      return (
        <ErrorState
          title={t('consents.loadErrorTitle')}
          message={t('profiles.loadErrorMessage')}
          onRetry={() => void refetch()}
        />
      );
    }
    return null;
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader
          title={t('consents.title')}
          backLabel={t('common.back')}
          onBack={() => router.back()}
        />
      }
    >
      <View style={styles.intro}>
        <Icon icon={ShieldCheck} tone="brand" />
        <Text tone="secondary" style={styles.title}>
          {t('consents.intro')}
        </Text>
      </View>
      <View style={styles.list}>{renderBody()}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
  intro: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  title: {
    flex: 1,
  },
});
