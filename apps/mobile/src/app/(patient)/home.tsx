import { Moon, Siren, Sun, Smartphone, type LucideIcon } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, LanguageSwitcher, Screen, Text } from '@/components/ui';
import { APP_NAME } from '@/config/app';
import { HealthCard } from '@/features/health/HealthCard';
import { THEME_PREFERENCES, type ThemePreference } from '@/stores/settings';
import { radius, spacing, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const themeIcons: Record<ThemePreference, LucideIcon> = {
  system: Smartphone,
  light: Sun,
  dark: Moon,
};

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, preference, setPreference } = useTheme();

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="display" weight="bold" tone="brand">
          {APP_NAME}
        </Text>
        <Text tone="secondary">{t('home.tagline')}</Text>
      </View>

      <HealthCard />

      <Card>
        <Text variant="lead" weight="bold" accessibilityRole="header">
          {t('home.appearance')}
        </Text>
        <View accessibilityRole="radiogroup" style={styles.themeRow}>
          {THEME_PREFERENCES.map((option) => {
            const active = option === preference;
            const Icon = themeIcons[option];
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityLabel={t(`theme.${option}`)}
                accessibilityState={{ checked: active }}
                onPress={() => setPreference(option)}
                style={[
                  styles.themePill,
                  {
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primarySoft : colors.surface,
                  },
                ]}
              >
                <Icon size={18} color={active ? colors.primary : colors.textSecondary} />
                <Text weight={active ? 'bold' : 'regular'}>{t(`theme.${option}`)}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <Text variant="lead" weight="bold" accessibilityRole="header">
          {t('home.language')}
        </Text>
        <LanguageSwitcher />
      </Card>

      <Button
        label={t('home.emergency')}
        icon={Siren}
        variant="danger"
        onPress={() => router.push('/emergency')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
    paddingTop: spacing.md,
  },
  themeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  themePill: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1.5,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
  },
});
