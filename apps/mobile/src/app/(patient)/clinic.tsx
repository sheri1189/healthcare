import { Building2, CalendarClock, Ticket, UserRound } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  Input,
  ListRow,
  Screen,
  ScreenHeader,
  SectionHeader,
  Select,
  Text,
  useToast,
} from '@/components/ui';
import { useBookAppointment, useClinic, useTakeToken } from '@/features/clinic/api';
import { QueryState } from '@/features/clinic/QueryState';
import { bookingStartsAt, validateBooking } from '@/features/clinic/schema';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { useProfiles } from '@/features/profiles/api';
import { spacing } from '@/theme/tokens';

export default function ClinicScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ id: string }>();
  const clinic = useClinic(params.id);
  const profiles = useProfiles();
  const { profile } = useActiveProfile();
  const book = useBookAppointment();
  const takeToken = useTakeToken();
  const [profileId, setProfileId] = useState<string | null>(null);
  const [professionalId, setProfessionalId] = useState<string | null>(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const chosenProfile = profileId ?? profile?.id ?? null;
  const data = clinic.data;

  const onBook = async () => {
    if (!data) return;
    const input = { profileId: chosenProfile, professionalId, date, time, reason };
    const problem = validateBooking(input, new Date());
    if (problem) {
      setError(t(`clinic.${problem}`));
      return;
    }
    setError(null);
    try {
      await book.mutateAsync({
        clinic_id: data.id,
        profile_id: chosenProfile as string,
        professional_id: professionalId ?? undefined,
        starts_at: bookingStartsAt(input),
        reason: reason.trim() || undefined,
      });
      toast.show(t('clinic.booked'), 'success');
      router.push('/appointments');
    } catch {
      toast.show(t('clinic.genericError'), 'danger');
    }
  };

  const onToken = async () => {
    if (!data || !chosenProfile) {
      setError(t('clinic.profileRequired'));
      return;
    }
    try {
      await takeToken.mutateAsync({ clinic_id: data.id, profile_id: chosenProfile });
      toast.show(t('clinic.tokenTaken'), 'success');
      router.push({ pathname: '/token', params: { clinicId: data.id } });
    } catch {
      toast.show(t('clinic.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={data?.name ?? t('clinic.clinics')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <QueryState
        isPending={clinic.isPending}
        isError={clinic.isError}
        isEmpty={!data}
        emptyIcon={Building2}
        emptyTitle={t('clinic.noClinicsTitle')}
        emptyMessage={t('clinic.noClinicsMessage')}
        onRetry={() => void clinic.refetch()}
      >
        {data ? (
          <View style={styles.section}>
            <Card>
              <Text variant="heading" weight="semibold">{data.name}</Text>
              <Text tone="secondary">{[data.address, data.city, data.phone].filter(Boolean).join(' · ')}</Text>
              {data.timings ? <Text>{`${t('clinic.timings')}: ${data.timings}`}</Text> : null}
              {data.consultation_fee != null ? (
                <Text>{`${t('clinic.fee')}: ${data.currency} ${data.consultation_fee}`}</Text>
              ) : null}
            </Card>
            {data.professionals.length > 0 ? (
              <>
                <SectionHeader title={t('clinic.professionals')} />
                <Card padded={false}>
                  {data.professionals.map((professional) => (
                    <ListRow
                      key={professional.id}
                      icon={UserRound}
                      title={professional.full_name ?? t(`clinic.${professional.type}`)}
                      subtitle={professional.specialty ?? t(`clinic.${professional.type}`)}
                    />
                  ))}
                </Card>
              </>
            ) : null}
            {data.prices.length > 0 ? (
              <>
                <SectionHeader title={t('clinic.priceList')} />
                <Card padded={false}>
                  {data.prices.map((price) => (
                    <ListRow key={price.id} title={price.name} subtitle={price.min_price != null ? `${price.min_price} - ${price.max_price ?? price.min_price}` : `${price.currency} ${price.amount}`} />
                  ))}
                </Card>
              </>
            ) : null}
            <SectionHeader title={t('clinic.book')} />
            <Select
              label={t('clinic.profile')}
              value={chosenProfile}
              options={(profiles.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
              onChange={setProfileId}
            />
            {data.professionals.length > 0 ? (
              <Select
                label={t('clinic.professional')}
                value={professionalId}
                options={data.professionals.map((item) => ({
                  value: item.id,
                  label: item.full_name ?? t(`clinic.${item.type}`),
                }))}
                onChange={setProfessionalId}
              />
            ) : null}
            <Input label={t('clinic.date')} placeholder={t('clinic.dateHint')} value={date} onChangeText={setDate} />
            <Input label={t('clinic.time')} placeholder={t('clinic.timeHint')} value={time} onChangeText={setTime} />
            <Input label={t('clinic.reason')} placeholder={t('clinic.reasonHint')} value={reason} onChangeText={setReason} />
            {error ? <Text tone="danger">{error}</Text> : null}
            <Button label={t('clinic.confirmBooking')} icon={CalendarClock} size="lg" loading={book.isPending} onPress={() => void onBook()} />
            <Button label={t('clinic.walkIn')} icon={Ticket} variant="outline" size="lg" loading={takeToken.isPending} onPress={() => void onToken()} />
          </View>
        ) : null}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
