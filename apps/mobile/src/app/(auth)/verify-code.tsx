import { zodResolver } from '@hookform/resolvers/zod';
import { Hash, MailCheck } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Reveal, Screen, ScreenHeader, useToast } from '@/components/ui';
import { AuthTitle } from '@/features/auth/AuthTitle';
import { FormError } from '@/features/auth/FormError';
import { FormField } from '@/features/auth/FormField';
import { isCodeKind, resendCode, verifyCode } from '@/lib/auth';
import { authErrorKey } from '@/lib/authErrors';
import { CODE_LENGTH, codeSchema, type CodeValues } from '@/lib/validation';
import { useSession } from '@/stores/session';
import { spacing } from '@/theme/tokens';

const RESEND_COOLDOWN_SECONDS = 30;

export default function VerifyCodeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind = isCodeKind(params.kind) ? params.kind : 'signup';
  const email = useSession((state) => state.pendingEmail);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [resending, setResending] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<CodeValues>({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: '' },
  });

  useEffect(() => {
    if (cooldown <= 0) {
      return undefined;
    }
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (!email) {
      router.replace(kind === 'signup' ? '/register' : '/forgot');
    }
  }, [email, kind, router]);

  const onSubmit = handleSubmit(async (values) => {
    if (!email) {
      return;
    }
    setError(null);
    try {
      await verifyCode(email, values.code, kind);
      router.replace(kind === 'recovery' ? '/reset' : '/');
    } catch (caught) {
      setError(t(authErrorKey(caught)));
    }
  });

  const onResend = async () => {
    if (!email) {
      return;
    }
    setError(null);
    setResending(true);
    try {
      await resendCode(email, kind);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      toast.show(t('auth.resent'), 'success');
    } catch (caught) {
      setError(t(authErrorKey(caught)));
    } finally {
      setResending(false);
    }
  };

  return (
    <Screen header={<ScreenHeader backLabel={t('common.back')} onBack={() => router.back()} />}>
      <Reveal>
        <AuthTitle
          icon={MailCheck}
          title={t('auth.verifyTitle')}
          subtitle={t('auth.verifySubtitle', { email: email ?? '' })}
        />
      </Reveal>
      <Reveal index={1}>
        <View style={styles.form}>
          <FormField
            control={control}
            name="code"
            label={t('auth.code')}
            leadingIcon={Hash}
            keyboardType="number-pad"
            maxLength={CODE_LENGTH}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            autoCorrect={false}
          />
          <FormError message={error} />
          <Button label={t('auth.verify')} loading={isSubmitting} onPress={() => void onSubmit()} />
          <Button
            label={cooldown > 0 ? t('auth.resendIn', { seconds: cooldown }) : t('auth.resend')}
            variant="ghost"
            loading={resending}
            disabled={cooldown > 0}
            onPress={() => void onResend()}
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
