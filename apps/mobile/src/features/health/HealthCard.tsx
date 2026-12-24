import { Server } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, Card, EmptyState, ErrorState, Skeleton, Text } from '@/components/ui';
import type { BadgeTone } from '@/components/ui/Badge';
import { isApiConfigured } from '@/lib/api';
import { useNetwork } from '@/lib/useNetwork';
import { spacing } from '@/theme/tokens';

import type { Probe } from './schema';
import { useHealth } from './useHealth';

const probeTone: Record<Probe, BadgeTone> = {
  ok: 'success',
  unavailable: 'danger',
  not_configured: 'warning',
};

const probeKey: Record<Probe, string> = {
  ok: 'health.probeOk',
  unavailable: 'health.probeUnavailable',
  not_configured: 'health.probeNotConfigured',
};

export function HealthCard() {
  const { t } = useTranslation();
  const { isOffline } = useNetwork();
  const { data, isPending, isError, refetch, isFetching } = useHealth();

  const renderBody = () => {
    if (!isApiConfigured()) {
      return <EmptyState icon={Server} title={t('health.emptyTitle')} message={t('health.emptyMessage')} />;
    }
    if (data) {
      return (
        <View style={styles.body}>
          <Badge
            tone={data.status === 'ok' ? 'success' : 'warning'}
            label={data.status === 'ok' ? t('health.ok') : t('health.degraded')}
          />
          <View style={styles.row}>
            <Text>{t('health.database')}</Text>
            <Badge tone={probeTone[data.database]} label={t(probeKey[data.database])} />
          </View>
          <View style={styles.row}>
            <Text>{t('health.supabase')}</Text>
            <Badge tone={probeTone[data.supabase]} label={t(probeKey[data.supabase])} />
          </View>
          <Text variant="caption" tone="secondary">
            {`${data.app} · ${t('health.version', { version: data.version })}`}
          </Text>
        </View>
      );
    }
    if (isOffline) {
      return (
        <ErrorState offline title={t('health.offlineTitle')} message={t('health.offlineMessage')} />
      );
    }
    if (isPending) {
      return (
        <View accessibilityLabel={t('common.loading')} accessibilityLiveRegion="polite" style={styles.body}>
          <Skeleton width={140} height={28} />
          <Skeleton height={24} />
          <Skeleton height={24} />
        </View>
      );
    }
    if (isError) {
      return (
        <ErrorState
          title={t('health.errorTitle')}
          message={t('health.errorMessage')}
          onRetry={() => void refetch()}
        />
      );
    }
    return null;
  };

  return (
    <Card accessibilityLabel={t('health.title')} aria-busy={isFetching}>
      <Text variant="lead" weight="bold" accessibilityRole="header">
        {t('health.title')}
      </Text>
      {renderBody()}
    </Card>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
});
