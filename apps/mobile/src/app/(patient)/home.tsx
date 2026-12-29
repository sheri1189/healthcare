import { HeartPulse } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  ErrorState,
  Icon,
  Reveal,
  Screen,
  SectionHeader,
  SkeletonCard,
  SkeletonRow,
  Text,
  useToast,
} from '@/components/ui';
import { APP_NAME } from '@/config/app';
import { useCaregiverAlerts } from '@/features/caregivers/api';
import { CaregiverAlertCard } from '@/features/caregivers/CaregiverAlertCard';
import { unseenAlerts } from '@/features/caregivers/schema';
import { useFollowups } from '@/features/followups/api';
import { FollowupCard } from '@/features/followups/FollowupCard';
import { dueFollowups } from '@/features/followups/schema';
import { AdherenceWidget } from '@/features/home/AdherenceWidget';
import { NextDoseCard } from '@/features/home/NextDoseCard';
import { ClinicWidgets } from '@/features/home/ClinicWidgets';
import { QuickActions } from '@/features/home/QuickActions';
import { useMedicines } from '@/features/medicines/api';
import { DoseRow } from '@/features/medicines/DoseRow';
import { snoozeReminder } from '@/features/medicines/engine';
import { flattenMedicines } from '@/features/medicines/schema';
import { useTodayDoses } from '@/features/medicines/useTodayDoses';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { ProfileSwitcher } from '@/features/profiles/ProfileSwitcher';
import { useRecentTimeline } from '@/features/timeline/api';
import { TimelineList } from '@/features/timeline/TimelineList';
import { usePatientAnalytics } from '@/features/vitals/api';
import { useNetwork } from '@/lib/useNetwork';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const greetingKey = (hour: number): string => {
  if (hour < 12) return 'home.greetingMorning';
  if (hour < 18) return 'home.greetingAfternoon';
  return 'home.greetingEvening';
};

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const { isOffline } = useNetwork();
  const { profile } = useActiveProfile();
  const [hour] = useState(() => new Date().getHours());
  const medicines = useMedicines(profile?.id);
  const { doses, act, nowMs } = useTodayDoses(profile?.id, medicines.data);
  const analytics = usePatientAnalytics(profile?.id, 7);
  const recent = useRecentTimeline(profile?.id, 5);
  const followups = useFollowups(profile?.id);
  const caregiverAlerts = useCaregiverAlerts();
  const unseen = caregiverAlerts.data ? unseenAlerts(caregiverAlerts.data) : [];
  const dueCheckins = followups.data ? dueFollowups(followups.data) : [];

  const onSnooze = async () => {
    const scheduled = await snoozeReminder();
    toast.show(
      t(scheduled ? 'medicines.snoozed' : 'medicines.reminders.unavailable'),
      scheduled ? 'success' : 'warning',
    );
  };

  const renderNextDose = () => {
    if (medicines.data) {
      const hasMedicines = flattenMedicines(medicines.data).length > 0;
      return (
        <Reveal index={2}>
          <NextDoseCard
            hasMedicines={hasMedicines}
            doses={doses}
            onAdd={() => router.push('/medicine-form')}
            onTaken={(dose) => void act(dose, 'taken')}
          />
        </Reveal>
      );
    }
    if (isOffline) {
      return (
        <ErrorState offline title={t('medicines.offlineTitle')} message={t('medicines.offlineMessage')} />
      );
    }
    if (medicines.isPending || !profile) {
      return (
        <View accessibilityLabel={t('common.loading')} accessibilityLiveRegion="polite" style={styles.section}>
          <SkeletonCard />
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

  const renderToday = () => {
    if (!medicines.data || doses.length === 0) {
      return null;
    }
    return (
      <Reveal index={4}>
        <View style={styles.section}>
          <SectionHeader
            title={t('medicines.todayTitle')}
            actionLabel={t('home.seeAll')}
            onAction={() => router.push('/medicines')}
          />
          {doses.map((dose) => (
            <DoseRow
              key={dose.key}
              dose={dose}
              nowMs={nowMs}
              onTaken={() => void act(dose, 'taken')}
              onSkip={() => void act(dose, 'skipped')}
              onSnooze={() => void onSnooze()}
            />
          ))}
        </View>
      </Reveal>
    );
  };

  const renderAdherence = () => {
    if (analytics.data) {
      return <AdherenceWidget analytics={analytics.data} onPress={() => router.push('/trends')} />;
    }
    if (analytics.isPending && profile && !isOffline) {
      return <SkeletonCard />;
    }
    return null;
  };

  const renderRecent = () => {
    if (!recent.data || recent.data.items.length === 0) {
      return null;
    }
    return (
      <Reveal index={6}>
        <View style={styles.section}>
          <SectionHeader
            title={t('home.recentTitle')}
            actionLabel={t('home.seeAll')}
            onAction={() => router.push('/timeline')}
          />
          <TimelineList events={recent.data.items} />
        </View>
      </Reveal>
    );
  };

  return (
    <Screen
      header={
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <View style={[styles.mark, { backgroundColor: colors.primarySoft }]}>
              <Icon icon={HeartPulse} tone="brand" />
            </View>
            <Text variant="heading" weight="bold">
              {APP_NAME}
            </Text>
          </View>
        </View>
      }
    >
      <Reveal index={0}>
        <View>
          <Text variant="title" weight="bold" accessibilityRole="header">
            {t(greetingKey(hour))}
          </Text>
          <Text tone="secondary">{t('home.greetingSubtitle')}</Text>
        </View>
      </Reveal>

      <Reveal index={1}>
        <ProfileSwitcher />
      </Reveal>

      {renderNextDose()}

      <Reveal index={3}>
        <View style={styles.section}>
          <SectionHeader title={t('home.quickTitle')} />
          <QuickActions />
        </View>
      </Reveal>

      {renderToday()}

      <Reveal index={5}>{renderAdherence()}</Reveal>

      <ClinicWidgets />

      {dueCheckins.length > 0 ? (
        <Reveal index={6}>
          <FollowupCard
            followup={dueCheckins[0]}
            count={dueCheckins.length}
            onPress={() => router.push('/followup')}
          />
        </Reveal>
      ) : null}

      {unseen.length > 0 ? (
        <Reveal index={7}>
          <CaregiverAlertCard count={unseen.length} onPress={() => router.push('/caregivers')} />
        </Reveal>
      ) : null}

      {renderRecent()}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  mark: {
    width: 40,
    height: 40,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
