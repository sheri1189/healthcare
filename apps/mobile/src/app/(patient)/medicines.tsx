import { Pill, Plus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  ListRow,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeader,
  SkeletonRow,
  Text,
  useToast,
} from '@/components/ui';
import { useMedicines } from '@/features/medicines/api';
import { describeSchedule } from '@/features/medicines/describe';
import { DoseRow } from '@/features/medicines/DoseRow';
import { snoozeReminder } from '@/features/medicines/engine';
import { ReminderBanner } from '@/features/medicines/ReminderBanner';
import { flattenMedicines } from '@/features/medicines/schema';
import { VerificationBadge } from '@/features/medicines/VerificationBadge';
import { useTodayDoses } from '@/features/medicines/useTodayDoses';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { ProfileSwitcher } from '@/features/profiles/ProfileSwitcher';
import { useNetwork } from '@/lib/useNetwork';
import { spacing } from '@/theme/tokens';

export default function MedicinesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { isOffline } = useNetwork();
  const { profile } = useActiveProfile();
  const medicines = useMedicines(profile?.id);
  const { doses, act, nowMs } = useTodayDoses(profile?.id, medicines.data);

  const entries = flattenMedicines(medicines.data ?? []);

  const onSnooze = async () => {
    const scheduled = await snoozeReminder();
    toast.show(t(scheduled ? 'medicines.snoozed' : 'medicines.reminders.unavailable'), scheduled ? 'success' : 'warning');
  };

  const renderBody = () => {
    if (medicines.data) {
      return (
        <>
          <Reveal index={0}>
            <View style={styles.list}>
              <SectionHeader title={t('medicines.todayTitle')} />
              {doses.length === 0 ? (
                <Text tone="secondary">{t('medicines.todayEmpty')}</Text>
              ) : (
                doses.map((dose) => (
                  <DoseRow
                    key={dose.key}
                    dose={dose}
                    nowMs={nowMs}
                    onTaken={() => void act(dose, 'taken')}
                    onSkip={() => void act(dose, 'skipped')}
                    onSnooze={() => void onSnooze()}
                  />
                ))
              )}
            </View>
          </Reveal>
          <Reveal index={1}>
            <View style={styles.list}>
              <SectionHeader title={t('medicines.allTitle')} />
              {entries.length === 0 ? (
                <Card>
                  <EmptyState
                    icon={Pill}
                    title={t('medicines.emptyTitle')}
                    message={t('medicines.emptyMessage')}
                  />
                </Card>
              ) : (
                <Card padded={false}>
                  {entries.map(({ prescriptionId, source, verificationStatus, isSample, item }) => (
                    <ListRow
                      key={item.id}
                      icon={Pill}
                      title={item.strength ? `${item.name} · ${item.strength}` : item.name}
                      subtitle={describeSchedule(item, t)}
                      trailing={
                        <View style={styles.badges}>
                          <VerificationBadge
                            source={source}
                            verificationStatus={verificationStatus}
                          />
                          {isSample ? <Badge tone="warning" label={t('documents.sample')} /> : null}
                          {item.schedule && !item.schedule.active ? (
                            <Badge tone="neutral" label={t('medicines.detail.stoppedBadge')} />
                          ) : null}
                        </View>
                      }
                      onPress={() =>
                        router.push({
                          pathname: '/medicine',
                          params: { prescriptionId, itemId: item.id },
                        })
                      }
                    />
                  ))}
                </Card>
              )}
            </View>
          </Reveal>
        </>
      );
    }
    if (isOffline) {
      return (
        <ErrorState offline title={t('medicines.offlineTitle')} message={t('medicines.offlineMessage')} />
      );
    }
    if (medicines.isPending || !profile) {
      return (
        <View accessibilityLabel={t('common.loading')} accessibilityLiveRegion="polite" style={styles.list}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </View>
      );
    }
    return (
      <ErrorState
        title={t('medicines.loadErrorTitle')}
        message={t('medicines.loadErrorMessage')}
        onRetry={() => void medicines.refetch()}
      />
    );
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader title={t('medicines.title')} />
      }
    >
      <ProfileSwitcher />
      {profile ? <Text tone="secondary">{t('medicines.subtitle', { name: profile.name })}</Text> : null}
      <ReminderBanner />
      {renderBody()}
      <Button
        label={t('medicines.add')}
        icon={Plus}
        size="lg"
        disabled={!profile || isOffline}
        onPress={() => router.push('/medicine-form')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
  badges: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
});
