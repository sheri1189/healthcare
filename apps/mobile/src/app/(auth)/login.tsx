import { zodResolver } from '@hookform/resolvers/zod';
import { LogIn, Mail } from 'lucide-react-native';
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
import { resendCode, signIn } from '@/lib/auth';
import { authErrorKey, isEmailNotConfirmed } from '@/lib/authErrors';
import { loginSchema, type LoginValues } from '@/lib/validation';
import { useSession } from '@/stores/session';
import { spacing } from '@/theme/tokens';

export default function LoginScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await signIn(values.email, values.password);
      router.replace('/');
    } catch (caught) {
      if (isEmailNotConfirmed(caught)) {
        try {
          await resendCode(values.email, 'signup');
        } catch {
          setError(t('auth.errors.emailNotConfirmed'));
          return;
        }
        useSession.getState().setPendingEmail(values.email);
        router.push({ pathname: '/verify-code', params: { kind: 'signup' } });
        return;
      }
      setError(t(authErrorKey(caught)));
    }
  });

  return (
    <Screen header={<ScreenHeader backLabel={t('common.back')} onBack={() => router.back()} />}>
      <Reveal>
        <AuthTitle icon={LogIn} title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')} />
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
            label={t('auth.password')}
          />
          <FormError message={error} />
          <Button label={t('auth.signIn')} loading={isSubmitting} onPress={() => void onSubmit()} />
          <Button
            label={t('auth.forgotLink')}
            variant="ghost"
            onPress={() => router.push('/forgot')}
          />
          <Button
            label={t('auth.createAccount')}
            variant="secondary"
            onPress={() => router.replace('/age')}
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
