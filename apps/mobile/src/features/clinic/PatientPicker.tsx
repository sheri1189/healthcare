import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Select, Text } from '@/components/ui';
import { spacing } from '@/theme/tokens';

import { useAppointments } from './api';
import { patientOptions } from './schema';
import { useMyClinic } from './useMyClinic';

type Props = {
  value: string | null;
  onChange: (profileId: string) => void;
  extraOptions?: { value: string; label: string }[];
};

export function PatientPicker({ value, onChange, extraOptions = [] }: Props) {
  const { t } = useTranslation();
  const { clinic, isPending: clinicPending } = useMyClinic();
  const appointments = useAppointments(clinic?.id, !clinicPending);
  const fromAppointments = patientOptions(appointments.data ?? []).map((option) => ({
    value: option.profileId,
    label:
      option.patientName ??
      `${t('clinic.profile')} · ${option.startsAt.slice(0, 10)} ${option.startsAt.slice(11, 16)}${option.reason ? ` · ${option.reason}` : ''}`,
  }));
  const options = [
    ...extraOptions.filter((extra) => !fromAppointments.some((option) => option.value === extra.value)),
    ...fromAppointments,
  ];
  if (value && !options.some((option) => option.value === value)) {
    options.unshift({ value, label: t('clinic.profile') });
  }

  return (
    <View style={styles.section}>
      <Select
        label={t('clinic.profile')}
        value={value}
        options={options}
        placeholder={t('clinic.profileRequired')}
        onChange={onChange}
      />
      {clinicPending || appointments.isPending ? (
        <Text variant="small" tone="secondary">
          {t('common.loading')}
        </Text>
      ) : appointments.isError ? (
        <View style={styles.section}>
          <Text variant="small" tone="danger">
            {t('clinic.loadErrorMessage')}
          </Text>
          <Button label={t('common.retry')} variant="ghost" onPress={() => void appointments.refetch()} />
        </View>
      ) : options.length === 0 ? (
        <Text variant="small" tone="secondary">
          {t('clinic.noAppointmentsTitle')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.sm } });
