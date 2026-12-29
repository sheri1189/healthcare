import { Ticket } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, Button, Card, ListRow, Screen, ScreenHeader, SectionHeader, StatTile, Text, useToast } from '@/components/ui';
import { useCallNext, useUpdateToken } from '@/features/clinic/api';
import { QueryState } from '@/features/clinic/QueryState';
import { useLiveQueue } from '@/features/clinic/useLiveQueue';
import { useMyClinic } from '@/features/clinic/useMyClinic';
import { spacing } from '@/theme/tokens';

export default function QueueScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const { clinic } = useMyClinic();
  const live = useLiveQueue(clinic?.id);
  const callNext = useCallNext();
  const update = useUpdateToken();
  const tokens = live.today?.tokens ?? [];
  const waiting = tokens.filter((token) => token.status === 'waiting');
  const current = tokens.find((token) => token.status === 'called' && !token.id.startsWith('number-'));

  const act = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch {
      toast.show(t('clinic.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={t('clinic.queue')} />}>
      {!clinic ? (
        <Text tone="secondary">{t('clinic.noClinicMessage')}</Text>
      ) : (
        <QueryState
          isPending={live.isPending}
          isError={live.isError}
          isEmpty={false}
          emptyTitle=""
          onRetry={() => void live.refetch()}
        >
          <View style={styles.section}>
            <StatTile
              label={t('clinic.currentNumber')}
              value={live.today?.current_number != null ? String(live.today.current_number) : '—'}
            />
            <Button
              label={t('clinic.callNext')}
              size="lg"
              loading={callNext.isPending}
              disabled={waiting.length === 0 && (live.today?.waiting.length ?? 0) === 0}
              onPress={() => void act(() => callNext.mutateAsync(clinic.id))}
            />
            {live.today?.current_number != null ? (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Button label={t('clinic.markDone')} variant="outline" onPress={() => void act(() => callNext.mutateAsync(clinic.id))} />
                </View>
                {current ? (
                  <View style={styles.flex}>
                    <Button label={t('clinic.skip')} variant="ghost" onPress={() => void act(() => update.mutateAsync({ id: current.id, status: 'skipped' }))} />
                  </View>
                ) : null}
              </View>
            ) : null}
            <SectionHeader title={t('clinic.waitingList')} />
            {waiting.length === 0 && (live.today?.waiting.length ?? 0) === 0 ? (
              <Text tone="secondary">{t('clinic.noWaiting')}</Text>
            ) : (
              <Card padded={false}>
                {waiting.length > 0
                  ? waiting.map((token) => (
                      <ListRow
                        key={token.id}
                        icon={Ticket}
                        title={String(token.number)}
                        trailing={<Badge label={t('clinic.waiting')} tone="neutral" />}
                      />
                    ))
                  : (live.today?.waiting ?? []).map((number) => (
                      <ListRow key={number} icon={Ticket} title={String(number)} trailing={<Badge label={t('clinic.waiting')} tone="neutral" />} />
                    ))}
              </Card>
            )}
          </View>
        </QueryState>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
});
