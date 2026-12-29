import { LogOut } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeader,
  SkeletonCard,
  Text,
  useToast,
} from '@/components/ui';
import { useLeaveShared } from '@/features/caregivers/api';
import { AdherenceWidget } from '@/features/home/AdherenceWidget';
import { useMedicines } from '@/features/medicines/api';
import { describeSchedule } from '@/features/medicines/describe';
import { flattenMedicines } from '@/features/medicines/schema';
import { VerificationBadge } from '@/features/medicines/VerificationBadge';
import { usePatientAnalytics } from '@/features/vitals/api';
import { useNetwork } from '@/lib/useNetwork';
import { spacing } from '@/theme/tokens';

export default function SharedProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { isOffline } = useNetwork();
  const { profileId, accessId, name, scope } = useLocalSearchParams<{
    profileId?: string;
    accessId?: string;
    name?: string;
    scope?: string;
  }>();
  const medicines = useMedicines(profileId);
  const analytics = usePatientAnalytics(profileId, 7);
  const leave = useLeaveShared();

  const onLeave = async () => {
    if (!accessId) {
      return;
    }
    try {
      await leave.mutateAsync(accessId);
      toast.show(t('caregivers.left'), 'success');
      router.back();
    } catch {
      toast.show(t('caregivers.removeError'), 'danger');
    }
  };

  const renderMedicines = () => {
    if (medicines.data) {
      const entries = flattenMedicines(medicines.data);
      if (entries.length === 0) {
        return (
          <Card>
            <EmptyState title={t('caregivers.noMedicinesTitle')} message={t('caregivers.noMedicinesMessage')} />
          </Card>
        );
      }
      return entries.map(({ source, verificationStatus, item }) => (
        <Card key={item.id}>
          <Text weight="semibold">{item.name}</Text>
          <VerificationBadge source={source} verificationStatus={verificationStatus} />
          {item.strength ? <Text tone="secondary">{item.strength}</Text> : null}
          <Text variant="small" tone="secondary">
            {describeSchedule(item, t)}
          </Text>
        </Card>
      ));
    }
    if (medicines.isPending) {
      return <SkeletonCard />;
    }
    return (
      <ErrorState
        offline={isOffline}
        title={t('caregivers.loadErrorTitle')}
        message={t('caregivers.loadErrorMessage')}
        onRetry={() => void medicines.refetch()}
      />
    );
  };

  return (
    <Screen
      languageButton={false}
      header={<ScreenHeader title={name ?? t('caregivers.sharedTitle')} backLabel={t('common.back')} onBack={() => router.back()} />}
    >
      <Text tone="secondary">
        {t(scope === 'manage' ? 'caregivers.manageAccess' : 'caregivers.readOnly')}
      </Text>
      {analytics.data ? (
        <Reveal index={0}>
          <AdherenceWidget analytics={analytics.data} onPress={() => undefined} />
        </Reveal>
      ) : null}
      <View style={styles.section}>
        <SectionHeader title={t('medicines.title')} />
        {renderMedicines()}
      </View>
      <Button
        label={t('caregivers.leave')}
        icon={LogOut}
        variant="outline"
        loading={leave.isPending}
        onPress={() => void onLeave()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
});
