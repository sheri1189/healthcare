import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Button, CodeInput, Text, useToast } from '@/components/ui';
import { AuthScaffold } from '@/features/auth/AuthScaffold';
import { FormError } from '@/features/auth/FormError';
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
    setValue,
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

  const submit = async (code: string) => {
    if (!email) {
      return;
    }
    setError(null);
    try {
      await verifyCode(email, code, kind);
      router.replace(kind === 'recovery' ? '/reset' : '/');
    } catch (caught) {
      setError(t(authErrorKey(caught)));
      setValue('code', '');
    }
  };

  const onSubmit = handleSubmit((values) => submit(values.code));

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
    <AuthScaffold
      icon={MailCheck}
      title={t('auth.verifyTitle')}
      subtitle={t('auth.verifySubtitle', { email: email ?? '' })}
      onBack={() => router.back()}
    >
      <Controller
        control={control}
        name="code"
        render={({ field, fieldState }) => (
          <CodeInput
            label={t('auth.code')}
            length={CODE_LENGTH}
            value={field.value}
            onChange={field.onChange}
            onComplete={(code) => void submit(code)}
            autoFocus
            error={fieldState.error?.message ? t(fieldState.error.message) : undefined}
          />
        )}
      />
      <Text variant="small" tone="secondary" style={styles.hint}>
        {t('auth.codeHint')}
      </Text>
      <FormError message={error} />
      <Button label={t('auth.verify')} size="lg" loading={isSubmitting} onPress={() => void onSubmit()} />
      <Button
        label={cooldown > 0 ? t('auth.resendIn', { seconds: cooldown }) : t('auth.resend')}
        variant="outline"
        loading={resending}
        disabled={cooldown > 0}
        onPress={() => void onResend()}
      />
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  hint: {
    marginTop: -spacing.sm,
  },
});
