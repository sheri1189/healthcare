import { Redirect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, ErrorState, Screen, Skeleton } from '@/components/ui';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { spacing } from '@/theme/tokens';
import { Siren } from 'lucide-react-native';

export default function Index() {
  const { t } = useTranslation();
  const router = useRouter();
  const languageChosen = useSettings((state) => state.languageChosen);
  const status = useSession((state) => state.status);

  if (!languageChosen) {
    return <Redirect href="/language" />;
  }
  if (status === 'signedOut') {
    return <Redirect href="/welcome" />;
  }
  if (status === 'needsOnboarding') {
    return <Redirect href="/role" />;
  }
  if (status === 'ready') {
    return <Redirect href="/home" />;
  }
  if (status === 'unreachable') {
    return (
      <Screen scroll={false}>
        <ErrorState
          offline
          title={t('auth.unreachableTitle')}
          message={t('auth.unreachableMessage')}
          retryLabel={t('common.retry')}
          onRetry={() => void useSession.getState().refreshMe()}
        />
        <Button
          label={t('auth.emergencyLink')}
          icon={Siren}
          variant="ghost"
          onPress={() => router.push('/emergency')}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll={false}>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={t('common.loading')}
        style={styles.loading}
      >
        <Skeleton height={120} />
        <Skeleton height={24} width="60%" />
        <Skeleton height={24} width="80%" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: {
    gap: spacing.lg,
  },
});
