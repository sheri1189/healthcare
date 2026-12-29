import { ClipboardList, Plus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Badge, Button, Card, ListRow, Screen, ScreenHeader, useToast } from '@/components/ui';
import { QueryState } from '@/features/clinic/QueryState';
import { useCaseAction, useDeleteCase, useStudentCases } from '@/features/student/api';

export const statusKey = (status: string): string =>
  status === 'approved' ? 'student.statusApproved' : status === 'rejected' ? 'student.statusRejected' : status === 'submitted' ? 'student.statusSubmitted' : 'student.statusDraft';

export default function StudentCasesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const cases = useStudentCases();
  const action = useCaseAction();
  const remove = useDeleteCase();
  const items = cases.data ?? [];

  const submit = async (id: string) => {
    try {
      await action.mutateAsync({ id, action: 'submit' });
      toast.show(t('student.submitted'), 'success');
    } catch {
      toast.show(t('student.genericError'), 'danger');
    }
  };

  return (
    <Screen header={<ScreenHeader title={t('student.cases')} />}>
      <Button label={t('student.addCase')} icon={Plus} size="lg" onPress={() => router.push('/student-case-form')} />
      <QueryState isPending={cases.isPending} isError={cases.isError} isEmpty={items.length === 0} emptyTitle={t('student.noCases')} emptyMessage={t('student.noCasesMessage')} emptyIcon={ClipboardList} onRetry={() => void cases.refetch()}>
        <Card padded={false}>
          {items.map((item) => (
            <ListRow
              key={item.id}
              icon={ClipboardList}
              title={`${item.department} · ${item.procedure}`}
              subtitle={`${item.anonymized_ref} · ${item.date}${item.remarks ? ` · ${item.remarks}` : ''}`}
              trailing={<Badge label={t(statusKey(item.status))} tone={item.status === 'approved' ? 'success' : item.status === 'rejected' ? 'danger' : 'neutral'} />}
              onPress={() => router.push({ pathname: '/student-case-form', params: { id: item.id } })}
            />
          ))}
        </Card>
        {items.filter((item) => item.status === 'draft' || item.status === 'rejected').map((item) => (
          <Button key={`submit-${item.id}`} label={`${t('student.submitCase')} ${item.anonymized_ref}`} loading={action.isPending} onPress={() => void submit(item.id)} />
        ))}
        {items.filter((item) => item.status === 'draft').map((item) => (
          <Button key={`delete-${item.id}`} label={`${t('student.deleteCase')} ${item.anonymized_ref}`} variant="ghost" loading={remove.isPending} onPress={() => void remove.mutateAsync(item.id).catch(() => toast.show(t('student.genericError'), 'danger'))} />
        ))}
      </QueryState>
    </Screen>
  );
}
