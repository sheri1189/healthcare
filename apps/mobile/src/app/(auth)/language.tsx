import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, LanguageSwitcher, Screen, Text } from '@/components/ui';
import { APP_NAME } from '@/config/app';
import { spacing } from '@/theme/tokens';

export default function LanguageScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="display" weight="bold" tone="brand">
          {APP_NAME}
        </Text>
        <Text variant="lead" weight="semibold" accessibilityRole="header">
          {t('language.title')}
        </Text>
        <Text tone="secondary">{t('language.subtitle')}</Text>
      </View>
      <LanguageSwitcher />
      <Button label={t('common.continue')} onPress={() => router.replace('/home')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.sm,
    paddingTop: spacing.xl,
  },
});
