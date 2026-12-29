import { ClipboardCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Input, Screen, ScreenHeader, Text, useToast } from '@/components/ui';
import { QueryState } from '@/features/clinic/QueryState';
import { useCaseAction, useSupervisorCases } from '@/features/student/api';
import { spacing } from '@/theme/tokens';

export default function StudentApprovalsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const cases = useSupervisorCases();
  const action = useCaseAction();
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const pending = (cases.data ?? []).filter((item) => item.status === 'submitted');

  const decide = async (id: string, decision: 'approve' | 'reject') => {
    try {
      await action.mutateAsync({ id, action: decision, remarks: remarks[id]?.trim() || undefined });
      toast.show(t(decision === 'approve' ? 'student.statusApproved' : 'student.statusRejected'), 'success');
    } catch {
      toast.show(t('student.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={t('student.approvals')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <QueryState isPending={cases.isPending} isError={cases.isError} isEmpty={pending.length === 0} emptyTitle={t('student.noApprovals')} emptyMessage={t('student.noApprovalsMessage')} emptyIcon={ClipboardCheck} onRetry={() => void cases.refetch()}>
        <View style={styles.section}>
          {pending.map((item) => (
            <Card key={item.id}>
              <Text weight="semibold">{`${item.department} · ${item.procedure}`}</Text>
              <Text tone="secondary">{`${item.anonymized_ref} · ${item.date}`}</Text>
              {item.student_name ? <Text tone="secondary">{item.student_name}</Text> : null}
              <Input label={t('student.remarks')} value={remarks[item.id] ?? ''} onChangeText={(value) => setRemarks((prev) => ({ ...prev, [item.id]: value }))} />
              <View style={styles.row}>
                <Button label={t('student.approve')} loading={action.isPending} onPress={() => void decide(item.id, 'approve')} />
                <Button label={t('student.reject')} variant="ghost" loading={action.isPending} onPress={() => void decide(item.id, 'reject')} />
              </View>
            </Card>
          ))}
        </View>
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md }, row: { flexDirection: 'row', gap: spacing.sm } });
