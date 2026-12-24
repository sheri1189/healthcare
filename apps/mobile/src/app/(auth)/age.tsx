import { ShieldCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Checkbox, Reveal, Screen, ScreenHeader } from '@/components/ui';
import { AuthTitle } from '@/features/auth/AuthTitle';
import { writeAgeConfirmed } from '@/stores/session';
import { spacing } from '@/theme/tokens';

export default function AgeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(false);

  const onContinue = () => {
    writeAgeConfirmed();
    router.push('/register');
  };

  return (
    <Screen
      header={<ScreenHeader backLabel={t('common.back')} onBack={() => router.back()} />}
    >
      <Reveal>
        <AuthTitle icon={ShieldCheck} title={t('auth.ageTitle')} subtitle={t('auth.ageBody')} />
      </Reveal>
      <Reveal index={1}>
        <View style={styles.form}>
          <Checkbox label={t('auth.ageConfirm')} checked={confirmed} onChange={setConfirmed} />
          <Button label={t('common.continue')} disabled={!confirmed} onPress={onContinue} />
        </View>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
});
