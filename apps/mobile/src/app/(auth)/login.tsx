import { zodResolver } from '@hookform/resolvers/zod';
import { LogIn, Mail } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';
import type { InputRef } from '@/components/ui/Input';
import { AuthFooter } from '@/features/auth/AuthFooter';
import { AuthScaffold } from '@/features/auth/AuthScaffold';
import { FormError } from '@/features/auth/FormError';
import { FormField } from '@/features/auth/FormField';
import { PasswordField } from '@/features/auth/PasswordField';
import { resendCode, signIn } from '@/lib/auth';
import { authErrorKey, isEmailNotConfirmed } from '@/lib/authErrors';
import { loginSchema, type LoginValues } from '@/lib/validation';
import { useSession } from '@/stores/session';

export default function LoginScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const passwordRef: InputRef = useRef(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onBlur',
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
    <AuthScaffold
      icon={LogIn}
      title={t('auth.loginTitle')}
      subtitle={t('auth.loginSubtitle')}
      onBack={() => router.back()}
      footer={
        <AuthFooter
          prompt={t('auth.newHere')}
          actionLabel={t('auth.createAccount')}
          onAction={() => router.replace('/age')}
        />
      }
    >
      <FormField
        control={control}
        name="email"
        preset="email"
        label={t('auth.email')}
        placeholder={t('auth.placeholders.email')}
        leadingIcon={Mail}
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <PasswordField
        control={control}
        name="password"
        label={t('auth.password')}
        placeholder={t('auth.placeholders.password')}
        inputRef={passwordRef}
        returnKeyType="done"
        onSubmitEditing={() => void onSubmit()}
      />
      <FormError message={error} />
      <Button label={t('auth.signIn')} size="lg" loading={isSubmitting} onPress={() => void onSubmit()} />
      <Button
        label={t('auth.forgotLink')}
        variant="ghost"
        onPress={() => router.push('/forgot')}
      />
    </AuthScaffold>
  );
}
