import {
  BellRing,
  Languages,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Database,
  HeartPulse,
  History,
  LineChart,
  ShieldCheck,
  Sun,
  UserRound,
  Users,
  Stethoscope,
  ShieldAlert,
  Droplet,
  HandHeart,
  Pill,
  GraduationCap,
  Fingerprint,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Switch, View } from 'react-native';

import {
  Button,
  Card,
  Icon,
  LanguageSwitcher,
  ListRow,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  Text,
  useToast,
} from '@/components/ui';
import { canEnableBiometric, getBiometricAvailability } from '@/features/biometric/biometric';
import { HealthCard } from '@/features/health/HealthCard';
import { useSession } from '@/stores/session';
import { THEME_PREFERENCES, useSettings, type ThemePreference } from '@/stores/settings';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const themeIcons = { system: Monitor, light: Sun, dark: Moon } as const;

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { preference, setPreference, colors } = useTheme();
  const email = useSession((state) => state.me?.email ?? state.session?.user.email ?? '');
  const signOut = useSession((state) => state.signOut);
  const toast = useToast();
  const biometricLock = useSettings((state) => state.biometricLock);
  const setBiometricLock = useSettings((state) => state.setBiometricLock);

  const onBiometricToggle = async (next: boolean) => {
    if (!next) {
      setBiometricLock(false);
      toast.show(t('settings.biometricDisabled'), 'success');
      return;
    }
    const availability = await getBiometricAvailability();
    if (!canEnableBiometric(availability)) {
      toast.show(t('settings.biometricUnavailable'), 'warning');
      return;
    }
    setBiometricLock(true);
    toast.show(t('settings.biometricEnabled'), 'success');
  };

  const options = THEME_PREFERENCES.map((value: ThemePreference) => ({
    value,
    label: t(`theme.${value}`),
    icon: themeIcons[value],
  }));

  return (
    <Screen
      languageButton={false}
      header={<ScreenHeader title={t('settings.title')} />}
    >
      <Reveal index={0}>
        <Card>
          <View style={styles.sectionHeader}>
            <Icon icon={Palette} tone="brand" />
            <Text variant="heading" weight="semibold" accessibilityRole="header">
              {t('settings.appearance')}
            </Text>
          </View>
          <SegmentedControl value={preference} options={options} onChange={setPreference} />
        </Card>
      </Reveal>
      <Reveal index={1}>
        <Card>
          <View style={styles.sectionHeader}>
            <Icon icon={Languages} tone="brand" />
            <View style={styles.sectionText}>
              <Text variant="heading" weight="semibold" accessibilityRole="header">
                {t('settings.language')}
              </Text>
              <Text variant="small" tone="secondary">
                {t('settings.languageHint')}
              </Text>
            </View>
          </View>
          <LanguageSwitcher />
        </Card>
      </Reveal>
      <Reveal index={2}>
        <Card>
          <View style={styles.sectionHeader}>
            <Icon icon={Fingerprint} tone="brand" />
            <View style={styles.sectionText}>
              <Text variant="heading" weight="semibold" accessibilityRole="header">
                {t('settings.biometricTitle')}
              </Text>
              <Text variant="small" tone="secondary">
                {t('settings.biometricHint')}
              </Text>
            </View>
            <Switch
              value={biometricLock}
              onValueChange={(next) => void onBiometricToggle(next)}
              accessibilityLabel={t('settings.biometricTitle')}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>
        </Card>
      </Reveal>
      <Reveal index={3}>
        <Card padded={false}>
          <ListRow
            icon={HeartPulse}
            title={t('settings.vitals')}
            subtitle={t('settings.vitalsHint')}
            onPress={() => router.push('/vitals')}
          />
          <ListRow
            icon={LineChart}
            title={t('settings.trends')}
            subtitle={t('settings.trendsHint')}
            onPress={() => router.push('/trends')}
          />
          <ListRow
            icon={History}
            title={t('settings.timeline')}
            subtitle={t('settings.timelineHint')}
            onPress={() => router.push('/timeline')}
          />
          <ListRow
            icon={Users}
            title={t('settings.family')}
            subtitle={t('settings.familyHint')}
            onPress={() => router.push('/family')}
          />
          <ListRow
            icon={BellRing}
            title={t('settings.caregivers')}
            subtitle={t('settings.caregiversHint')}
            onPress={() => router.push('/caregivers')}
          />
          <ListRow
            icon={Stethoscope}
            title={t('clinic.clinicArea')}
            subtitle={t('clinic.professionalSubtitle')}
            onPress={() => router.push('/professional')}
          />
          <ListRow
            icon={ShieldAlert}
            title={t('network.safetyTitle')}
            subtitle={t('network.safetySubtitle')}
            onPress={() => router.push('/medicine-safety')}
          />
          <ListRow
            icon={Droplet}
            title={t('network.donorsTitle')}
            subtitle={t('network.donorsSubtitle')}
            onPress={() => router.push('/donors')}
          />
          <ListRow
            icon={HandHeart}
            title={t('network.aidTitle')}
            subtitle={t('network.aidSubtitle')}
            onPress={() => router.push('/aid')}
          />
          <ListRow
            icon={Pill}
            title={t('network.pharmacistArea')}
            subtitle={t('clinic.professionalSubtitle')}
            onPress={() => router.push('/professional')}
          />
          <ListRow
            icon={GraduationCap}
            title={t('student.teachingTitle')}
            subtitle={t('student.teachingSubtitle')}
            onPress={() => router.push('/teaching-match')}
          />
          <ListRow
            icon={GraduationCap}
            title={t('student.area')}
            subtitle={t('student.registerSubtitle')}
            onPress={() => router.push('/student-dashboard')}
          />
          <ListRow
            icon={Database}
            title={t('settings.yourData')}
            subtitle={t('settings.yourDataHint')}
            onPress={() => router.push('/account')}
          />
          <ListRow
            icon={ShieldCheck}
            title={t('legal.privacyTitle')}
            subtitle={t('legal.draftNotice')}
            onPress={() => router.push('/privacy')}
          />
          <ListRow
            icon={ShieldCheck}
            title={t('legal.termsTitle')}
            subtitle={t('legal.draftNotice')}
            onPress={() => router.push('/terms')}
          />
          <ListRow
            icon={ShieldCheck}
            title={t('settings.privacy')}
            subtitle={t('settings.privacyHint')}
            onPress={() => router.push('/consents')}
          />
        </Card>
      </Reveal>
      <Reveal index={4}>
        <Card>
          <View style={styles.sectionHeader}>
            <Icon icon={UserRound} tone="brand" />
            <View style={styles.sectionText}>
              <Text variant="heading" weight="semibold" accessibilityRole="header">
                {t('settings.account')}
              </Text>
              <Text variant="small" tone="secondary">
                {t('settings.signedInAs', { email })}
              </Text>
            </View>
          </View>
          <Button
            label={t('auth.signOut')}
            icon={LogOut}
            variant="ghost"
            onPress={() => void signOut()}
          />
        </Card>
      </Reveal>
      <Reveal index={5}>
        <View style={styles.diagnostics}>
          <SectionHeader title={t('settings.diagnostics')} />
          <Text variant="small" tone="secondary">
            {t('settings.diagnosticsHint')}
          </Text>
          <HealthCard />
        </View>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  diagnostics: {
    gap: spacing.md,
  },
  sectionText: {
    flex: 1,
  },
});
