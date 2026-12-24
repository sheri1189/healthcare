import { Activity, Database, RefreshCw, Server, ShieldCheck, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  Skeleton,
  Text,
} from '@/components/ui';
import type { BadgeTone } from '@/components/ui/Badge';
import { useFormat } from '@/i18n/format';
import { isApiConfigured } from '@/lib/api';
import { useNetwork } from '@/lib/useNetwork';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import type { Health, Probe } from './schema';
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

export const countWorking = (health: Health): number =>
  [health.database, health.supabase].filter((probe) => probe === 'ok').length;

type ProbeRowProps = {
  icon: LucideIcon;
  label: string;
  probe: Probe;
};

function ProbeRow({ icon, label, probe }: ProbeRowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      <View style={styles.rowLabel}>
        <View style={[styles.rowIcon, { backgroundColor: colors.primarySoft }]}>
          <Icon icon={icon} size="sm" tone="brand" />
        </View>
        <Text weight="medium">{label}</Text>
      </View>
      <Badge tone={probeTone[probe]} label={t(probeKey[probe])} />
    </View>
  );
}

export function HealthCard() {
  const { t } = useTranslation();
  const format = useFormat();
  const { colors } = useTheme();
  const { isOffline } = useNetwork();
  const { data, isPending, isError, isFetching, refetch, dataUpdatedAt } = useHealth();

  const renderBody = () => {
    if (!isApiConfigured()) {
      return (
        <EmptyState icon={Server} title={t('health.emptyTitle')} message={t('health.emptyMessage')} />
      );
    }
    if (data) {
      return (
        <View style={styles.body}>
          <View style={styles.summary}>
            <Badge
              tone={data.status === 'ok' ? 'success' : 'warning'}
              label={data.status === 'ok' ? t('health.ok') : t('health.degraded')}
            />
            <Text variant="small" tone="secondary">
              {t('health.servicesWorking', { count: countWorking(data) })}
            </Text>
          </View>
          <ProbeRow icon={Database} label={t('health.database')} probe={data.database} />
          <ProbeRow icon={ShieldCheck} label={t('health.supabase')} probe={data.supabase} />
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <Text variant="caption" tone="secondary">
              {t('health.version', { version: data.version })}
            </Text>
            {dataUpdatedAt > 0 ? (
              <Text variant="caption" tone="secondary">
                {t('health.lastChecked', { time: format.time(dataUpdatedAt) })}
              </Text>
            ) : null}
          </View>
        </View>
      );
    }
    if (isOffline) {
      return <ErrorState offline title={t('health.offlineTitle')} message={t('health.offlineMessage')} />;
    }
    if (isPending) {
      return (
        <View accessibilityLabel={t('common.loading')} accessibilityLiveRegion="polite" style={styles.body}>
          <Skeleton width={140} height={28} />
          <Skeleton height={44} />
          <Skeleton height={44} />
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
    <Card elevated="md" accessibilityLabel={t('health.title')} aria-busy={isFetching}>
      <View style={styles.header}>
        <View style={[styles.headerIcon, { backgroundColor: colors.primarySoft }]}>
          <Icon icon={Activity} tone="brand" />
        </View>
        <Text variant="heading" weight="bold" accessibilityRole="header" style={styles.title}>
          {t('health.title')}
        </Text>
        {isApiConfigured() ? (
          <IconButton
            icon={RefreshCw}
            label={t('health.refresh')}
            variant="plain"
            disabled={isFetching}
            onPress={() => void refetch()}
          />
        ) : null}
      </View>
      {renderBody()}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
  },
  body: {
    gap: spacing.lg,
  },
  summary: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  rowLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flexShrink: 1,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
    gap: spacing.xs,
  },
});
