import { HeartPulse, LogIn, Siren, UserPlus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, GradientCard, Icon, Reveal, Screen, Text } from '@/components/ui';
import { APP_NAME } from '@/config/app';
import { spacing } from '@/theme/tokens';

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Screen>
      <Reveal>
        <GradientCard>
          <Icon icon={HeartPulse} size="xl" tone="onPrimary" />
          <View style={styles.copy}>
            <Text variant="display" weight="bold" tone="onPrimary" accessibilityRole="header">
              {APP_NAME}
            </Text>
            <Text tone="onPrimary">{t('splash.tagline')}</Text>
            <Text variant="small" tone="onPrimary">
              {t('auth.welcomeSubtitle')}
            </Text>
          </View>
        </GradientCard>
      </Reveal>
      <Reveal index={1}>
        <View style={styles.actions}>
          <Button
            label={t('auth.createAccount')}
            icon={UserPlus}
            onPress={() => router.push('/age')}
          />
          <Button
            label={t('auth.signIn')}
            icon={LogIn}
            variant="secondary"
            onPress={() => router.push('/login')}
          />
          <Button
            label={t('auth.emergencyLink')}
            icon={Siren}
            variant="ghost"
            onPress={() => router.push('/emergency')}
          />
        </View>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  copy: {
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.md,
  },
});
