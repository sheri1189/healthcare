import { History } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Screen,
  ScreenHeader,
  SkeletonRow,
  Text,
} from '@/components/ui';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { ProfileSwitcher } from '@/features/profiles/ProfileSwitcher';
import { useTimeline } from '@/features/timeline/api';
import { TimelineList } from '@/features/timeline/TimelineList';
import { useNetwork } from '@/lib/useNetwork';
import { spacing } from '@/theme/tokens';

export default function TimelineScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { isOffline } = useNetwork();
  const { profile } = useActiveProfile();
  const timeline = useTimeline(profile?.id);
  const events = timeline.data?.pages.flatMap((page) => page.items) ?? [];

  const renderBody = () => {
    if (timeline.data) {
      if (events.length === 0) {
        return (
          <Card>
            <EmptyState
              icon={History}
              title={t('timeline.emptyTitle')}
              message={t('timeline.emptyMessage')}
            />
          </Card>
        );
      }
      return (
        <>
          <TimelineList events={events} />
          {timeline.hasNextPage ? (
            <Button
              label={t('timeline.loadMore')}
              variant="secondary"
              loading={timeline.isFetchingNextPage}
              disabled={isOffline}
              onPress={() => void timeline.fetchNextPage()}
            />
          ) : null}
        </>
      );
    }
    if (isOffline) {
      return (
        <ErrorState offline title={t('timeline.offlineTitle')} message={t('timeline.offlineMessage')} />
      );
    }
    if (timeline.isPending || !profile) {
      return (
        <View accessibilityLabel={t('common.loading')} accessibilityLiveRegion="polite" style={styles.stack}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </View>
      );
    }
    return (
      <ErrorState
        title={t('timeline.loadErrorTitle')}
        message={t('timeline.loadErrorMessage')}
        onRetry={() => void timeline.refetch()}
      />
    );
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader title={t('timeline.title')} backLabel={t('common.back')} onBack={() => router.back()} />
      }
    >
      <ProfileSwitcher />
      {profile ? <Text tone="secondary">{t('timeline.subtitle', { name: profile.name })}</Text> : null}
      {renderBody()}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
});
