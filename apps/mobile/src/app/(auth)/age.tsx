import { ShieldCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Checkbox } from '@/components/ui';
import { AuthScaffold } from '@/features/auth/AuthScaffold';
import { writeAgeConfirmed } from '@/stores/session';

export default function AgeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(false);

  const onContinue = () => {
    writeAgeConfirmed();
    router.push('/register');
  };

  return (
    <AuthScaffold
      icon={ShieldCheck}
      title={t('auth.ageTitle')}
      subtitle={t('auth.ageBody')}
      onBack={() => router.back()}
    >
      <Checkbox label={t('auth.ageConfirm')} checked={confirmed} onChange={setConfirmed} />
      <Button label={t('common.continue')} size="lg" disabled={!confirmed} onPress={onContinue} />
    </AuthScaffold>
  );
}
