import { BellRing, Ticket } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, Card, Screen, ScreenHeader, StatTile, Text } from '@/components/ui';
import { useMyTokens } from '@/features/clinic/api';
import { QueryState } from '@/features/clinic/QueryState';
import { queuePosition } from '@/features/clinic/schema';
import { useLiveQueue } from '@/features/clinic/useLiveQueue';
import { spacing } from '@/theme/tokens';

export default function TokenScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ clinicId?: string }>();
  const mine = useMyTokens(true);
  const active = (mine.data ?? []).find(
    (token) =>
      ['waiting', 'called'].includes(token.status) &&
      (!params.clinicId || token.clinic_id === params.clinicId),
  );
  const live = useLiveQueue(active?.clinic_id ?? params.clinicId);
  const position = queuePosition(live.today, active?.number);
  const announced = useRef(false);

  useEffect(() => {
    if (position.soon || position.yourTurn) {
      announced.current = true;
    }
  }, [position.soon, position.yourTurn]);

  return (
    <Screen header={<ScreenHeader title={t('clinic.liveToken')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <QueryState
        isPending={mine.isPending}
        isError={mine.isError}
        isEmpty={!active}
        emptyIcon={Ticket}
        emptyTitle={t('clinic.noTokenTitle')}
        emptyMessage={t('clinic.noTokenMessage')}
        onRetry={() => void mine.refetch()}
      >
        {active ? (
          <View style={styles.section} accessibilityLiveRegion="polite">
            {position.yourTurn ? (
              <Badge label={t('clinic.yourTurn')} tone="success" icon={BellRing} />
            ) : position.soon ? (
              <Badge label={t('clinic.turnSoon')} tone="warning" icon={BellRing} />
            ) : (
              <Badge label={t('clinic.waiting')} tone="neutral" />
            )}
            <Card>
              <Text variant="small" tone="secondary">{t('clinic.myNumber')}</Text>
              <Text variant="display" weight="bold">{String(active.number)}</Text>
            </Card>
            <View style={styles.row}>
              <View style={styles.flex}>
                <StatTile label={t('clinic.currentNumber')} value={live.today?.current_number != null ? String(live.today.current_number) : '—'} />
              </View>
              <View style={styles.flex}>
                <StatTile label={t('clinic.ahead')} value={String(active.position ?? position.ahead)} />
              </View>
            </View>
            <StatTile
              label={t('clinic.estimatedWait')}
              value={(position.estimatedWaitMinutes ?? active.estimated_wait_minutes) != null ? t('clinic.minutes', { count: Math.round(position.estimatedWaitMinutes ?? active.estimated_wait_minutes ?? 0) }) : '—'}
            />
          </View>
        ) : null}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
});
