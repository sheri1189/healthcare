import { zodResolver } from '@hookform/resolvers/zod';
import { LockKeyhole } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Reveal, Screen } from '@/components/ui';
import { AuthTitle } from '@/features/auth/AuthTitle';
import { FormError } from '@/features/auth/FormError';
import { PasswordField } from '@/features/auth/PasswordField';
import { updatePassword } from '@/lib/auth';
import { authErrorKey } from '@/lib/authErrors';
import { resetSchema, type ResetValues } from '@/lib/validation';
import { spacing } from '@/theme/tokens';

export default function ResetScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await updatePassword(values.password);
      router.replace('/');
    } catch (caught) {
      setError(t(authErrorKey(caught)));
    }
  });

  return (
    <Screen>
      <Reveal>
        <AuthTitle
          icon={LockKeyhole}
          title={t('auth.resetTitle')}
          subtitle={t('auth.resetSubtitle')}
        />
      </Reveal>
      <Reveal index={1}>
        <View style={styles.form}>
          <PasswordField
            control={control}
            name="password"
            label={t('auth.newPassword')} isNew
          />
          <PasswordField
            control={control}
            name="confirmPassword"
            label={t('auth.confirmPassword')} isNew
          />
          <FormError message={error} />
          <Button
            label={t('auth.savePassword')}
            loading={isSubmitting}
            onPress={() => void onSubmit()}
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
