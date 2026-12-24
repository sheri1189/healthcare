import {
  GraduationCap,
  Pill,
  Stethoscope,
  Smile,
  User,
  type LucideIcon,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, Button, Card, Checkbox, ListRow, Reveal, Screen } from '@/components/ui';
import { AuthTitle } from '@/features/auth/AuthTitle';
import { FormError } from '@/features/auth/FormError';
import { ApiError } from '@/lib/api';
import { readAgeConfirmed, useSession, writeAgeConfirmed } from '@/stores/session';
import { spacing } from '@/theme/tokens';

type RoleOption = { key: string; icon: LucideIcon; active: boolean };

const ROLES: readonly RoleOption[] = [
  { key: 'rolePatient', icon: User, active: true },
  { key: 'roleDoctor', icon: Stethoscope, active: false },
  { key: 'roleDentist', icon: Smile, active: false },
  { key: 'roleStudent', icon: GraduationCap, active: false },
  { key: 'rolePharmacist', icon: Pill, active: false },
];

export default function RoleScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [needsAgeCheck] = useState(() => !readAgeConfirmed());
  const [ageConfirmed, setAgeConfirmed] = useState(!needsAgeCheck);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onContinue = async () => {
    setError(null);
    setSaving(true);
    try {
      writeAgeConfirmed();
      await useSession.getState().completeOnboarding();
      router.replace('/');
    } catch (caught) {
      const network = caught instanceof ApiError && caught.status === 0;
      setError(t(network ? 'auth.errors.network' : 'auth.errors.generic'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Reveal>
        <AuthTitle icon={User} title={t('auth.roleTitle')} subtitle={t('auth.roleSubtitle')} />
      </Reveal>
      <Reveal index={1}>
        <Card>
          {ROLES.map((role) => (
            <ListRow
              key={role.key}
              icon={role.icon}
              title={t(`auth.${role.key}`)}
              subtitle={role.active ? t('auth.rolePatientHint') : undefined}
              selected={role.active}
              iconTone={role.active ? 'brand' : 'secondary'}
              trailing={role.active ? undefined : <Badge label={t('auth.comingLater')} tone="neutral" />}
            />
          ))}
        </Card>
      </Reveal>
      <Reveal index={2}>
        <View style={styles.form}>
          {needsAgeCheck ? (
            <Checkbox label={t('auth.ageConfirm')} checked={ageConfirmed} onChange={setAgeConfirmed} />
          ) : null}
          <FormError message={error} />
          <Button
            label={t('common.continue')}
            loading={saving}
            disabled={!ageConfirmed}
            onPress={() => void onContinue()}
          />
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
