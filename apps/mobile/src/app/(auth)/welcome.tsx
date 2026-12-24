import { HeartPulse, LogIn, Siren, UserPlus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui';
import { AuthScaffold } from '@/features/auth/AuthScaffold';
import { spacing } from '@/theme/tokens';

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <AuthScaffold
      icon={HeartPulse}
      title={t('splash.tagline')}
      subtitle={t('auth.welcomeSubtitle')}
    >
      <View style={styles.actions}>
        <Button
          label={t('auth.createAccount')}
          icon={UserPlus}
          size="lg"
          onPress={() => router.push('/age')}
        />
        <Button
          label={t('auth.signIn')}
          icon={LogIn}
          variant="outline"
          size="lg"
          onPress={() => router.push('/login')}
        />
        <Button
          label={t('auth.emergencyLink')}
          icon={Siren}
          variant="ghost"
          onPress={() => router.push('/emergency')}
        />
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: spacing.md,
  },
});
