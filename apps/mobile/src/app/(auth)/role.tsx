import { GraduationCap, Pill, ShieldCheck, Smile, Stethoscope, User, type LucideIcon } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, Button, Checkbox, ListRow } from '@/components/ui';
import { AuthScaffold } from '@/features/auth/AuthScaffold';
import { FormError } from '@/features/auth/FormError';
import { ApiError } from '@/lib/api';
import { readAgeConfirmed, useSession, writeAgeConfirmed } from '@/stores/session';
import { spacing } from '@/theme/tokens';

type RoleOption = { key: string; icon: LucideIcon; active: boolean; value: string };

const ROLES: readonly RoleOption[] = [
  { key: 'rolePatient', icon: User, active: true, value: 'patient' },
  { key: 'roleDoctor', icon: Stethoscope, active: true, value: 'doctor' },
  { key: 'roleDentist', icon: Smile, active: true, value: 'dentist' },
  { key: 'roleStudent', icon: GraduationCap, active: true, value: 'student' },
  { key: 'roleSupervisor', icon: ShieldCheck, active: true, value: 'supervisor' },
  { key: 'rolePharmacist', icon: Pill, active: true, value: 'pharmacist' },
];

export default function RoleScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [needsAgeCheck] = useState(() => !readAgeConfirmed());
  const [ageConfirmed, setAgeConfirmed] = useState(!needsAgeCheck);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState('patient');
  const [error, setError] = useState<string | null>(null);

  const onContinue = async () => {
    setError(null);
    setSaving(true);
    try {
      writeAgeConfirmed();
      await useSession.getState().completeOnboarding(selected);
      router.replace(selected === 'patient' ? '/' : selected === 'student' ? '/student-register' : '/professional');
    } catch (caught) {
      const network = caught instanceof ApiError && caught.status === 0;
      setError(t(network ? 'auth.errors.network' : 'auth.errors.generic'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthScaffold icon={User} title={t('auth.roleTitle')} subtitle={t('auth.roleSubtitle')}>
      <View style={styles.list}>
        {ROLES.map((role) => (
          <ListRow
            key={role.key}
            icon={role.icon}
            title={t(role.key === 'roleSupervisor' ? 'student.roleSupervisor' : `auth.${role.key}`)}
            subtitle={role.value === 'patient' ? t('auth.rolePatientHint') : role.active ? t('clinic.professionalSubtitle') : undefined}
            onPress={role.active ? () => setSelected(role.value) : undefined}
            selected={selected === role.value}
            iconTone={selected === role.value ? 'brand' : 'secondary'}
            trailing={role.active ? undefined : <Badge label={t('auth.comingLater')} tone="neutral" />}
          />
        ))}
      </View>
      {needsAgeCheck ? (
        <Checkbox label={t('auth.ageConfirm')} checked={ageConfirmed} onChange={setAgeConfirmed} />
      ) : null}
      <FormError message={error} />
      <Button
        label={t('common.continue')}
        size="lg"
        loading={saving}
        disabled={!ageConfirmed}
        onPress={() => void onContinue()}
      />
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.xs,
  },
});
