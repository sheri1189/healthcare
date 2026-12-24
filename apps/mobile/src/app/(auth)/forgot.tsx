import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Mail } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Reveal, Screen, ScreenHeader } from '@/components/ui';
import { AuthTitle } from '@/features/auth/AuthTitle';
import { FormError } from '@/features/auth/FormError';
import { FormField } from '@/features/auth/FormField';
import { requestPasswordReset } from '@/lib/auth';
import { authErrorKey } from '@/lib/authErrors';
import { forgotSchema, type ForgotValues } from '@/lib/validation';
import { useSession } from '@/stores/session';
import { spacing } from '@/theme/tokens';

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
    <Screen header={<ScreenHeader backLabel={t('common.back')} onBack={() => router.back()} />}>
      <Reveal>
        <AuthTitle
          icon={KeyRound}
          title={t('auth.forgotTitle')}
          subtitle={t('auth.forgotSubtitle')}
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
          <FormError message={error} />
          <Button label={t('auth.sendCode')} loading={isSubmitting} onPress={() => void onSubmit()} />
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
