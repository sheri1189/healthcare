import { HeartPulse, Settings, Siren } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Card,
  GradientCard,
  Icon,
  IconButton,
  ListRow,
  Reveal,
  Screen,
  Text,
} from '@/components/ui';
import { APP_NAME } from '@/config/app';
import { HealthCard } from '@/features/health/HealthCard';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <Screen
      header={
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <View style={[styles.mark, { backgroundColor: colors.primarySoft }]}>
              <Icon icon={HeartPulse} tone="brand" />
            </View>
            <Text variant="heading" weight="bold">
              {APP_NAME}
            </Text>
          </View>
          <IconButton
            icon={Settings}
            label={t('home.settingsLabel')}
            onPress={() => router.push('/settings')}
          />
        </View>
      }
    >
      <Reveal index={0}>
        <GradientCard>
          <Text variant="title" weight="bold" tone="onPrimary" accessibilityRole="header">
            {t('home.welcome', { appName: APP_NAME })}
          </Text>
          <Text tone="onPrimary">{t('home.welcomeSubtitle')}</Text>
        </GradientCard>
      </Reveal>

      <Reveal index={1}>
        <HealthCard />
      </Reveal>

      <Reveal index={2}>
        <Card padded={false} elevated="sm">
          <ListRow
            icon={Siren}
            iconTone="danger"
            title={t('home.emergencyTitle')}
            subtitle={t('home.emergencySubtitle')}
            onPress={() => router.push('/emergency')}
          />
        </Card>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  mark: {
    width: 40,
    height: 40,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
