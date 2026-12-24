import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Mail } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';
import { AuthScaffold } from '@/features/auth/AuthScaffold';
import { FormError } from '@/features/auth/FormError';
import { FormField } from '@/features/auth/FormField';
import { requestPasswordReset } from '@/lib/auth';
import { authErrorKey } from '@/lib/authErrors';
import { forgotSchema, type ForgotValues } from '@/lib/validation';
import { useSession } from '@/stores/session';

export default function ForgotScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    mode: 'onBlur',
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await requestPasswordReset(values.email);
      useSession.getState().setPendingEmail(values.email);
      router.push({ pathname: '/verify-code', params: { kind: 'recovery' } });
    } catch (caught) {
      setError(t(authErrorKey(caught)));
    }
  });

  return (
    <AuthScaffold
      icon={KeyRound}
      title={t('auth.forgotTitle')}
      subtitle={t('auth.forgotSubtitle')}
      onBack={() => router.back()}
    >
      <FormField
        control={control}
        name="email"
        preset="email"
        label={t('auth.email')}
        placeholder={t('auth.placeholders.email')}
        leadingIcon={Mail}
        returnKeyType="done"
        onSubmitEditing={() => void onSubmit()}
      />
      <FormError message={error} />
      <Button label={t('auth.sendCode')} size="lg" loading={isSubmitting} onPress={() => void onSubmit()} />
    </AuthScaffold>
  );
}
