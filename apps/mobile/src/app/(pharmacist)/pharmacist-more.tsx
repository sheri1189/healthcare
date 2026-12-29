import { House, LogOut } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button, Card, ListRow, Screen, ScreenHeader } from '@/components/ui';
import { useSession } from '@/stores/session';

export default function PharmacistMoreScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const signOut = useSession((state) => state.signOut);

  return (
    <Screen header={<ScreenHeader title={t('nav.more')} />}>
      <Card padded={false}>
        <ListRow icon={House} title={t('nav.home')} onPress={() => router.push('/home')} />
      </Card>
      <Button label={t('auth.signOut')} icon={LogOut} variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}
