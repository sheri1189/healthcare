import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, UserPlus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Reveal, Screen, ScreenHeader } from '@/components/ui';
import { AuthTitle } from '@/features/auth/AuthTitle';
import { FormError } from '@/features/auth/FormError';
import { FormField } from '@/features/auth/FormField';
import { PasswordField } from '@/features/auth/PasswordField';
import { signUp } from '@/lib/auth';
import { authErrorKey } from '@/lib/authErrors';
import { registerSchema, type RegisterValues } from '@/lib/validation';
import { useSession } from '@/stores/session';
import { spacing } from '@/theme/tokens';

export default function RegisterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      const session = await signUp(values.email, values.password);
      if (session) {
        router.replace('/');
        return;
      }
      useSession.getState().setPendingEmail(values.email);
      router.push({ pathname: '/verify-code', params: { kind: 'signup' } });
    } catch (caught) {
      setError(t(authErrorKey(caught)));
    }
  });

  return (
    <Screen header={<ScreenHeader backLabel={t('common.back')} onBack={() => router.back()} />}>
      <Reveal>
        <AuthTitle
          icon={UserPlus}
          title={t('auth.registerTitle')}
          subtitle={t('auth.registerSubtitle')}
        />
      </Reveal>
      <Reveal index={1}>
        <View style={styles.form}>
          <FormField
            control={control}
            name="email"
            label={t('auth.email')}
            leadingIcon={Mail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
          />
          <PasswordField
            control={control}
            name="password"
            label={t('auth.password')} isNew
          />
          <PasswordField
            control={control}
            name="confirmPassword"
            label={t('auth.confirmPassword')} isNew
          />
          <FormError message={error} />
          <Button
            label={t('auth.createAccount')}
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
