import { CalendarClock, ClipboardList, Smile, Ticket } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, ListRow, Screen, ScreenHeader, SectionHeader, Text } from '@/components/ui';
import { useAppointments } from '@/features/clinic/api';
import { QueryState } from '@/features/clinic/QueryState';
import { useLiveQueue } from '@/features/clinic/useLiveQueue';
import { useMyClinic } from '@/features/clinic/useMyClinic';
import { spacing } from '@/theme/tokens';

export default function PatientsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { clinic } = useMyClinic();
  const appointments = useAppointments();
  const live = useLiveQueue(clinic?.id);
  const today = new Date().toISOString().slice(0, 10);
  const todays = (appointments.data ?? []).filter(
    (item) => item.starts_at.slice(0, 10) === today && (!clinic || item.clinic_id === clinic.id),
  );

  return (
    <Screen header={<ScreenHeader title={t('clinic.todayPatients')} />}>
      <View style={styles.section}>
        <Button label={t('clinic.visitForm')} icon={ClipboardList} onPress={() => router.push('/visit-form')} />
        <Button label={t('clinic.toothChart')} icon={Smile} variant="outline" onPress={() => router.push('/tooth-chart')} />
        <SectionHeader title={t('clinic.myAppointments')} />
        <QueryState
          isPending={appointments.isPending}
          isError={appointments.isError}
          isEmpty={todays.length === 0}
          emptyIcon={CalendarClock}
          emptyTitle={t('clinic.noAppointmentsTitle')}
          emptyMessage={t('clinic.noAppointmentsMessage')}
          onRetry={() => void appointments.refetch()}
        >
          <Card padded={false}>
            {todays.map((appointment) => (
              <ListRow
                key={appointment.id}
                icon={CalendarClock}
                title={appointment.patient_name ?? appointment.profile_id ?? t('clinic.patients')}
                subtitle={`${appointment.starts_at.slice(11, 16)}${appointment.reason ? ` · ${appointment.reason}` : ''}`}
                onPress={() =>
                  router.push({
                    pathname: '/visit-form',
                    params: { profileId: appointment.profile_id ?? '', appointmentId: appointment.id },
                  })
                }
              />
            ))}
          </Card>
        </QueryState>
        <SectionHeader title={t('clinic.waitingList')} />
        {(live.today?.tokens.length ?? 0) === 0 ? (
          <Text tone="secondary">{t('clinic.noWaiting')}</Text>
        ) : (
          <Card padded={false}>
            {(live.today?.tokens ?? []).map((token) => (
              <ListRow key={token.id} icon={Ticket} title={String(token.number)} subtitle={t(`clinic.${token.status === 'called' ? 'called' : token.status === 'done' ? 'done' : token.status === 'skipped' ? 'skipped' : 'waiting'}`)} />
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
