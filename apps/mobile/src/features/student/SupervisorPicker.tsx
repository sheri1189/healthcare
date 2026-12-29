import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Select, Text } from '@/components/ui';
import { spacing } from '@/theme/tokens';

import { useStudentMe, useSupervisors } from './api';

type Props = {
  value: string;
  onChange: (supervisorId: string) => void;
  collegeId?: string | null;
};

export function SupervisorPicker({ value, onChange, collegeId }: Props) {
  const { t } = useTranslation();
  const me = useStudentMe();
  const effectiveCollegeId = collegeId ?? me.data?.college_id ?? null;
  const supervisors = useSupervisors(effectiveCollegeId);
  const options = (supervisors.data ?? []).map((supervisor) => ({
    value: supervisor.id,
    label:
      supervisor.name && supervisor.name !== supervisor.registration_no
        ? `${supervisor.name} · ${supervisor.registration_no}`
        : supervisor.registration_no || supervisor.name,
  }));
  if (value && !options.some((option) => option.value === value)) {
    options.unshift({ value, label: t('student.supervisor') });
  }

  return (
    <View style={styles.section}>
      <Select
        label={t('student.supervisor')}
        value={value || null}
        options={options}
        placeholder={t('student.selectSupervisor')}
        onChange={onChange}
      />
      {supervisors.isPending || me.isPending ? (
        <Text variant="small" tone="secondary">
          {t('common.loading')}
        </Text>
      ) : supervisors.isError ? (
        <View style={styles.section}>
          <Text variant="small" tone="danger">
            {t('student.genericError')}
          </Text>
          <Button label={t('common.retry')} variant="ghost" onPress={() => void supervisors.refetch()} />
        </View>
      ) : options.length === 0 ? (
        <Text variant="small" tone="secondary">
          {t('student.noKnownSupervisors')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.sm } });
