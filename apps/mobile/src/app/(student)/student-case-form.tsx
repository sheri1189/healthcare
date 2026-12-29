import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Input, ListRow, Screen, ScreenHeader, Text, useToast } from '@/components/ui';
import { QueryState } from '@/features/clinic/QueryState';
import { useSaveCase, useStudentCases, useStudentQuota } from '@/features/student/api';
import { isAnonymizedRef } from '@/features/student/schema';
import { SupervisorPicker } from '@/features/student/SupervisorPicker';
import { spacing } from '@/theme/tokens';

export default function StudentCaseFormScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ id?: string }>();
  const cases = useStudentCases();
  const quota = useStudentQuota();
  const existing = (cases.data ?? []).find((item) => item.id === params.id);
  const save = useSaveCase();
  const [requirementId, setRequirementId] = useState<string | null>(null);
  const [ref, setRef] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [remarks, setRemarks] = useState<string | null>(null);
  const [supervisorId, setSupervisorId] = useState<string | null>(null);
  const selectedRequirement = requirementId ?? existing?.requirement_id ?? null;
  const values = {
    anonymized_ref: ref ?? existing?.anonymized_ref ?? '',
    date: date ?? existing?.date ?? new Date().toISOString().slice(0, 10),
    remarks: remarks ?? existing?.remarks ?? '',
  };
  const refValid = isAnonymizedRef(values.anonymized_ref);
  const valid = Boolean(selectedRequirement && refValid && /^\d{4}-\d{2}-\d{2}$/.test(values.date));

  const onSave = async () => {
    if (!selectedRequirement) return;
    try {
      await save.mutateAsync({
        id: existing?.id,
        body: { requirement_id: selectedRequirement, anonymized_ref: values.anonymized_ref.trim(), date: values.date, remarks: values.remarks.trim() || undefined, supervisor_id: (supervisorId ?? existing?.supervisor_id ?? '').trim() || undefined },
      });
      toast.show(t('student.saved'), 'success');
      router.back();
    } catch {
      toast.show(t('student.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={t(existing ? 'student.editCase' : 'student.addCase')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <Card>
        <Text weight="semibold">{t('student.anonymizedRef')}</Text>
        <Text tone="secondary">{t('student.anonymizedWarning')}</Text>
      </Card>
      <Text variant="heading" weight="semibold">{t('student.quota')}</Text>
      <QueryState isPending={quota.isPending} isError={quota.isError} isEmpty={(quota.data ?? []).length === 0} emptyTitle={t('student.noQuota')} emptyMessage={t('student.noQuotaMessage')} onRetry={() => void quota.refetch()}>
        <Card padded={false}>
          {(quota.data ?? []).map((item) => {
            const id = item.requirement_id ?? item.id ?? '';
            return (
              <ListRow key={id} title={`${item.department} · ${item.procedure ?? ''}`} selected={selectedRequirement === id} onPress={() => setRequirementId(id)} />
            );
          })}
        </Card>
      </QueryState>
      <View style={styles.section}>
        <Input label={t('student.anonymizedRef')} value={values.anonymized_ref} onChangeText={setRef} error={values.anonymized_ref && !refValid ? t('student.anonymizedInvalid') : undefined} />
        <Input label={t('student.caseDate')} value={values.date} onChangeText={setDate} />
        <Input label={t('student.notes')} value={values.remarks} onChangeText={setRemarks} multiline />
        <SupervisorPicker value={supervisorId ?? existing?.supervisor_id ?? ''} onChange={setSupervisorId} />
        <Button label={t('student.saveCase')} size="lg" loading={save.isPending} disabled={!valid} onPress={() => void onSave()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
