import { BarChart3, Building2, ClipboardList, Smile, Tag, Users } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Card, ListRow, Screen, ScreenHeader } from '@/components/ui';

export default function ClinicMoreScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Screen header={<ScreenHeader title={t('nav.more')} />}>
      <Card padded={false}>
        <ListRow icon={Building2} title={t('clinic.clinicSetup')} onPress={() => router.push('/setup')} />
        <ListRow icon={Tag} title={t('clinic.priceList')} onPress={() => router.push('/prices')} />
        <ListRow icon={BarChart3} title={t('clinic.analytics')} onPress={() => router.push('/analytics')} />
        <ListRow icon={Smile} title={t('clinic.toothChart')} onPress={() => router.push('/tooth-chart')} />
        <ListRow icon={ClipboardList} title={t('clinic.treatmentPlans')} onPress={() => router.push('/plans')} />
        <ListRow icon={Users} title={t('clinic.clinics')} onPress={() => router.push('/clinics')} />
      </Card>
    </Screen>
  );
}
