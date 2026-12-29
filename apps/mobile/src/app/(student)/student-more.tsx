import { ClipboardCheck, FileDown, GraduationCap, HandHeart, Home } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Card, ListRow, Screen, ScreenHeader, useToast } from '@/components/ui';
import { downloadLogbook } from '@/features/student/api';

export default function StudentMoreScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const logbook = async () => {
    try {
      await downloadLogbook();
      toast.show(t('student.logbookReady'), 'success');
    } catch {
      toast.show(t('student.genericError'), 'danger');
    }
  };
  return (
    <Screen header={<ScreenHeader title={t('nav.more')} />}>
      <Card padded={false}>
        <ListRow icon={GraduationCap} title={t('student.registerTitle')} subtitle={t('student.registerSubtitle')} onPress={() => router.push('/student-register')} />
        <ListRow icon={ClipboardCheck} title={t('student.approvals')} onPress={() => router.push('/student-approvals')} />
        <ListRow icon={HandHeart} title={t('student.matchesTitle')} subtitle={t('student.identityNote')} onPress={() => router.push('/student-matches')} />
        <ListRow icon={FileDown} title={t('student.downloadLogbook')} subtitle={t('student.logbook')} onPress={() => void logbook()} />
        <ListRow icon={Home} title={t('nav.home')} onPress={() => router.push('/home')} />
      </Card>
    </Screen>
  );
}
