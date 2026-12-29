import { CalendarClock } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Badge, Button, Card, ListRow, Screen, ScreenHeader } from '@/components/ui';
import { useAppointments, useUpdateAppointment } from '@/features/clinic/api';
import { QueryState } from '@/features/clinic/QueryState';

export default function AppointmentsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const appointments = useAppointments();
  const update = useUpdateAppointment();
  const sorted = [...(appointments.data ?? [])].sort((a, b) => a.starts_at.localeCompare(b.starts_at));

  return (
    <Screen header={<ScreenHeader title={t('clinic.myAppointments')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <QueryState
        isPending={appointments.isPending}
        isError={appointments.isError}
        isEmpty={sorted.length === 0}
        emptyIcon={CalendarClock}
        emptyTitle={t('clinic.noAppointmentsTitle')}
        emptyMessage={t('clinic.noAppointmentsMessage')}
        onRetry={() => void appointments.refetch()}
      >
        <Card padded={false}>
          {sorted.map((appointment) => (
            <ListRow
              key={appointment.id}
              icon={CalendarClock}
              title={appointment.clinic_name ?? t('clinic.clinics')}
              subtitle={`${appointment.starts_at.slice(0, 10)} ${appointment.starts_at.slice(11, 16)}${appointment.reason ? ` · ${appointment.reason}` : ''}`}
              trailing={
                <Badge
                  label={t(appointment.status === 'cancelled' ? 'clinic.cancelled' : 'clinic.bookedStatus')}
                  tone={appointment.status === 'cancelled' ? 'neutral' : 'success'}
                />
              }
            />
          ))}
        </Card>
        {sorted
          .filter((appointment) => appointment.status !== 'cancelled')
          .map((appointment) => (
            <Button
              key={`cancel-${appointment.id}`}
              label={`${t('clinic.cancelled')}: ${appointment.starts_at.slice(0, 10)}`}
              variant="ghost"
              loading={update.isPending}
              onPress={() => update.mutate({ id: appointment.id, status: 'cancelled' })}
            />
          ))}
      </QueryState>
    </Screen>
  );
}
