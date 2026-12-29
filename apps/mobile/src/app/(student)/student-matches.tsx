import { HandHeart } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, Button, Card, Screen, ScreenHeader, Text, useToast } from '@/components/ui';
import { QueryState } from '@/features/clinic/QueryState';
import { useMatchAction, useStudentMatches } from '@/features/student/api';
import { matchActions } from '@/features/student/schema';
import { SupervisorPicker } from '@/features/student/SupervisorPicker';
import { spacing } from '@/theme/tokens';

export default function StudentMatchesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const matches = useStudentMatches();
  const action = useMatchAction();
  const [supervisor, setSupervisor] = useState<Record<string, string>>({});
  const items = matches.data ?? [];

  const run = async (id: string, kind: 'accept' | 'confirm' | 'cancel') => {
    if (kind === 'accept' && !supervisor[id]?.trim()) {
      toast.show(t('student.supervisorRequired'), 'warning');
      return;
    }
    try {
      await action.mutateAsync({ id, action: kind, supervisor_id: supervisor[id]?.trim() });
      toast.show(t(kind === 'accept' ? 'student.matchAccepted' : kind === 'confirm' ? 'student.matchConfirmed' : 'student.matchCancelled'), 'success');
    } catch {
      toast.show(t('student.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={t('student.matchesTitle')} backLabel={t('common.back')} onBack={() => router.back()} />}>
      <Text tone="secondary">{t('student.identityNote')}</Text>
      <QueryState isPending={matches.isPending} isError={matches.isError} isEmpty={items.length === 0} emptyTitle={t('student.noMatches')} emptyMessage={t('student.noMatchesMessage')} emptyIcon={HandHeart} onRetry={() => void matches.refetch()}>
        <View style={styles.section}>
          {items.map((item) => (
            <Card key={item.id}>
              <View style={styles.row}>
                <Text weight="semibold">{item.procedure ?? item.need ?? item.treatment_need ?? t('student.need')}</Text>
                <Badge label={item.status} tone="neutral" />
              </View>
              <Text tone="secondary">{[item.college_name, item.city].filter(Boolean).join(' · ')}</Text>
              {matchActions(item.status, 'student').includes('accept') ? (
                <SupervisorPicker collegeId={item.college_id} value={supervisor[item.id] ?? ''} onChange={(value) => setSupervisor((prev) => ({ ...prev, [item.id]: value }))} />
              ) : null}
              <View style={styles.row}>
                {matchActions(item.status, 'student').map((kind) => (
                  <Button key={kind} label={t(kind === 'accept' ? 'student.acceptMatch' : kind === 'confirm' ? 'student.confirmMatch' : 'student.cancelMatch')} variant={kind === 'cancel' ? 'ghost' : 'primary'} loading={action.isPending} onPress={() => void run(item.id, kind)} />
                ))}
              </View>
            </Card>
          ))}
        </View>
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md }, row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' } });
