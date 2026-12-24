import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, UserPlus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/ui';
import type { InputRef } from '@/components/ui/Input';
import { AuthFooter } from '@/features/auth/AuthFooter';
import { AuthScaffold } from '@/features/auth/AuthScaffold';
import { FormError } from '@/features/auth/FormError';
import { FormField } from '@/features/auth/FormField';
import { PasswordField } from '@/features/auth/PasswordField';
import { signUp } from '@/lib/auth';
import { authErrorKey } from '@/lib/authErrors';
import { registerSchema, type RegisterValues } from '@/lib/validation';
import { useSession } from '@/stores/session';

export default function RegisterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const passwordRef: InputRef = useRef(null);
  const confirmRef: InputRef = useRef(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onBlur',
    defaultValues: { email: '', password: '', confirmPassword: '' },
  });
  useWatch({ control, name: 'password' });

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
    <AuthScaffold
      icon={UserPlus}
      title={t('auth.registerTitle')}
      subtitle={t('auth.registerSubtitle')}
      onBack={() => router.back()}
      footer={
        <AuthFooter
          prompt={t('auth.haveAccount')}
          actionLabel={t('auth.signIn')}
          onAction={() => router.replace('/login')}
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
        placeholder={t('auth.placeholders.newPassword')}
        isNew
        showStrength
        inputRef={passwordRef}
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
      />
      <PasswordField
        control={control}
        name="confirmPassword"
        label={t('auth.confirmPassword')}
        placeholder={t('auth.placeholders.confirmPassword')}
        isNew
        inputRef={confirmRef}
        returnKeyType="done"
        onSubmitEditing={() => void onSubmit()}
      />
      <FormError message={error} />
      <Button
        label={t('auth.createAccount')}
        size="lg"
        loading={isSubmitting}
        onPress={() => void onSubmit()}
        style={styles.submit}
      />
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  submit: {
    marginTop: 4,
  },
});
