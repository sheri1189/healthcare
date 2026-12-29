import { CalendarClock, Ticket } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, ListRow, SectionHeader } from '@/components/ui';
import { useAppointments, useMyTokens } from '@/features/clinic/api';
import { spacing } from '@/theme/tokens';

export function ClinicWidgets() {
  const { t } = useTranslation();
  const router = useRouter();
  const appointments = useAppointments();
  const tokens = useMyTokens(true);
  const [now] = useState(() => Date.now());
  const next = (appointments.data ?? [])
    .filter((item) => item.status !== 'cancelled' && new Date(item.starts_at).getTime() >= now)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  const token = (tokens.data ?? []).find((item) => ['waiting', 'called'].includes(item.status));
  if (!next && !token) return null;
  return (
    <View style={styles.section}>
      <SectionHeader title={t('clinic.clinics')} actionLabel={t('home.seeAll')} onAction={() => router.push('/clinics')} />
      <Card padded={false}>
        {next ? (
          <ListRow
            icon={CalendarClock}
            title={t('clinic.nextVisit')}
            subtitle={`${next.clinic_name ?? t('clinic.clinics')} · ${next.starts_at.slice(0, 10)} ${next.starts_at.slice(11, 16)}`}
            onPress={() => router.push('/appointments')}
          />
        ) : null}
        {token ? (
          <ListRow
            icon={Ticket}
            title={t('clinic.liveToken')}
            subtitle={`${t('clinic.myNumber')}: ${token.number}`}
            onPress={() => router.push({ pathname: '/token', params: { clinicId: token.clinic_id } })}
          />
        ) : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
