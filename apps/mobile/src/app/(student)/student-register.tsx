import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, Button, Card, Input, ListRow, Screen, ScreenHeader, Text, useToast } from '@/components/ui';
import { QueryState } from '@/features/clinic/QueryState';
import { useColleges, useSaveStudentMe, useSaveSupervisorCollege, useStudentMe } from '@/features/student/api';
import { spacing } from '@/theme/tokens';

export default function StudentRegisterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const colleges = useColleges();
  const me = useStudentMe();
  const save = useSaveStudentMe();
  const saveSupervisor = useSaveSupervisorCollege();
  const [collegeId, setCollegeId] = useState<string | null>(null);
  const [year, setYear] = useState('');
  const selected = collegeId ?? me.data?.college_id ?? null;

  const onSave = async () => {
    if (!selected) return;
    try {
      await save.mutateAsync({ college_id: selected, year: Number(year) || 1 });
      toast.show(t('student.registered'), 'success');
      router.replace('/student-dashboard');
    } catch {
      toast.show(t('student.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={t('student.registerTitle')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <Text tone="secondary">{t('student.registerSubtitle')}</Text>
      <QueryState isPending={colleges.isPending} isError={colleges.isError} isEmpty={(colleges.data ?? []).length === 0} emptyTitle={t('student.noQuota')} onRetry={() => void colleges.refetch()}>
        <Card padded={false}>
          {(colleges.data ?? []).map((college) => (
            <ListRow
              key={college.id}
              title={college.name}
              subtitle={college.city ?? undefined}
              selected={selected === college.id}
              onPress={() => setCollegeId(college.id)}
              trailing={<Badge label={t(college.verified ? 'student.verifiedCollege' : 'student.unverifiedCollege')} tone={college.verified ? 'success' : 'warning'} />}
            />
          ))}
        </Card>
      </QueryState>
      <View style={styles.section}>
        <Input label={t('student.year')} value={year} onChangeText={setYear} keyboardType="number-pad" />
        <Button label={t('student.saveRegistration')} size="lg" loading={save.isPending} disabled={!selected} onPress={() => void onSave()} />
        <Button label={t('student.roleSupervisor')} variant="ghost" loading={saveSupervisor.isPending} disabled={!selected} onPress={() => { if (selected) void saveSupervisor.mutateAsync(selected).then(() => toast.show(t('student.registered'), 'success')).catch(() => toast.show(t('student.genericError'), 'danger')); }} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
