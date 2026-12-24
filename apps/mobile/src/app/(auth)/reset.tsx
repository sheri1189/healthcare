import { zodResolver } from '@hookform/resolvers/zod';
import { LockKeyhole } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';
import type { InputRef } from '@/components/ui/Input';
import { AuthScaffold } from '@/features/auth/AuthScaffold';
import { FormError } from '@/features/auth/FormError';
import { PasswordField } from '@/features/auth/PasswordField';
import { updatePassword } from '@/lib/auth';
import { authErrorKey } from '@/lib/authErrors';
import { resetSchema, type ResetValues } from '@/lib/validation';

export default function ResetScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const confirmRef: InputRef = useRef(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    mode: 'onBlur',
    defaultValues: { password: '', confirmPassword: '' },
  });
  useWatch({ control, name: 'password' });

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
    <AuthScaffold
      icon={LockKeyhole}
      title={t('auth.resetTitle')}
      subtitle={t('auth.resetSubtitle')}
    >
      <PasswordField
        control={control}
        name="password"
        label={t('auth.newPassword')}
        placeholder={t('auth.placeholders.newPassword')}
        isNew
        showStrength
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
        label={t('auth.savePassword')}
        size="lg"
        loading={isSubmitting}
        onPress={() => void onSubmit()}
      />
    </AuthScaffold>
  );
}
