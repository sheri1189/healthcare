import { ChevronRight, Languages } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, GradientCard, Icon, LanguageSwitcher, Reveal, Screen, Text } from '@/components/ui';
import { useSettings } from '@/stores/settings';
import { spacing } from '@/theme/tokens';

export default function LanguageScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const language = useSettings((state) => state.language);

  const onContinue = () => {
    useSettings.getState().setLanguage(language);
    router.replace('/');
  };

  return (
    <Screen languageButton={false}>
      <Reveal>
        <GradientCard>
          <Icon icon={Languages} size="xl" tone="onPrimary" />
          <View style={styles.copy}>
            <Text variant="display" weight="bold" tone="onPrimary" accessibilityRole="header">
              {t('language.title')}
            </Text>
            <Text tone="onPrimary">{t('language.subtitle')}</Text>
          </View>
        </GradientCard>
      </Reveal>
      <LanguageSwitcher />
      <Button label={t('common.continue')} trailingIcon={ChevronRight} onPress={onContinue} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  copy: {
    gap: spacing.sm,
  },
});
