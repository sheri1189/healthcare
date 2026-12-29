import { Building2, CalendarClock, Ticket } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Input, ListRow, Screen, ScreenHeader, SectionHeader, Text } from '@/components/ui';
import { useClinics, useMyRecalls } from '@/features/clinic/api';
import { QueryState } from '@/features/clinic/QueryState';
import { spacing } from '@/theme/tokens';

export default function ClinicsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const clinics = useClinics(search, city);
  const recalls = useMyRecalls();

  return (
    <Screen header={<ScreenHeader title={t('clinic.clinics')} />}>
      <Input label={t('clinic.searchClinics')} placeholder={t('clinic.searchHint')} value={search} onChangeText={setSearch} />
      <Input label={t('clinic.city')} placeholder={t('clinic.cityHint')} value={city} onChangeText={setCity} />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button label={t('clinic.myAppointments')} icon={CalendarClock} variant="outline" onPress={() => router.push('/appointments')} />
        </View>
        <View style={styles.flex}>
          <Button label={t('clinic.liveToken')} icon={Ticket} variant="outline" onPress={() => router.push('/token')} />
        </View>
      </View>
      <QueryState
        isPending={clinics.isPending}
        isError={clinics.isError}
        isEmpty={(clinics.data?.length ?? 0) === 0}
        emptyIcon={Building2}
        emptyTitle={t('clinic.noClinicsTitle')}
        emptyMessage={t('clinic.noClinicsMessage')}
        onRetry={() => void clinics.refetch()}
      >
        <Card padded={false}>
          {(clinics.data ?? []).map((clinic) => (
            <ListRow
              key={clinic.id}
              icon={Building2}
              title={clinic.name}
              subtitle={[clinic.city, clinic.timings].filter(Boolean).join(' · ')}
              onPress={() => router.push({ pathname: '/clinic', params: { id: clinic.id } })}
            />
          ))}
        </Card>
      </QueryState>
      <SectionHeader title={t('clinic.recalls')} />
      {(recalls.data?.length ?? 0) === 0 ? (
        <Text tone="secondary">{t('clinic.noRecalls')}</Text>
      ) : (
        <Card padded={false}>
          {(recalls.data ?? []).map((recall) => (
            <ListRow
              key={recall.id ?? recall.sitting_id ?? recall.plan_id}
              icon={CalendarClock}
              title={recall.title ?? recall.clinic_name ?? t('clinic.recalls')}
              subtitle={t('clinic.recallDue', { date: (recall.scheduled_at ?? recall.due_on ?? recall.due_at ?? '').slice(0, 10) })}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
});
