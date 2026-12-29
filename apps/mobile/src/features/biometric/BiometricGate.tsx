import { Fingerprint, LogOut, Siren } from 'lucide-react-native';
import { usePathname, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, StyleSheet, View } from 'react-native';

import { Button, Card, Icon, Text, useToast } from '@/components/ui';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { authenticateBiometric, shouldLock } from './biometric';

export function BiometricGate() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const pathname = usePathname();
  const enabled = useSettings((state) => state.biometricLock);
  const session = useSession((state) => state.session);
  const status = useSession((state) => state.status);
  const signOut = useSession((state) => state.signOut);
  const [unlockedFor, setUnlockedFor] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const prompting = useRef(false);

  const signedIn = session !== null && status !== 'loading';
  const locked = shouldLock({
    enabled,
    signedIn,
    pathname,
    unlockedForSession: session !== null && unlockedFor === session.user.id,
  });

  const unlock = useCallback(async () => {
    if (prompting.current) {
      return;
    }
    prompting.current = true;
    try {
      const outcome = await authenticateBiometric({
        prompt: t('settings.lockPrompt'),
        cancel: t('settings.lockCancel'),
        fallback: t('settings.lockFallback'),
      });
      if (outcome === 'unlocked') {
        setFailed(false);
        setUnlockedFor(session?.user.id ?? null);
      } else if (outcome === 'unavailable') {
        setFailed(false);
        setUnlockedFor(session?.user.id ?? null);
        toast.show(t('settings.lockUnavailableWarning'), 'warning');
      } else {
        setFailed(true);
      }
    } finally {
      prompting.current = false;
    }
  }, [session, t, toast]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background') {
        setUnlockedFor(null);
        setFailed(false);
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (locked) {
      void unlock();
    }
  }, [locked, unlock]);

  if (!locked) {
    return null;
  }

  return (
    <View style={[styles.overlay, { backgroundColor: colors.background }]}>
      <Card>
        <View style={styles.content}>
          <Icon icon={Fingerprint} size="xl" tone="brand" />
          <Text variant="title" weight="bold" accessibilityRole="header">
            {t('settings.lockTitle')}
          </Text>
          <Text tone="secondary">{t('settings.lockMessage')}</Text>
          {failed ? <Text tone="danger">{t('settings.lockFailed')}</Text> : null}
          <Button label={t('settings.lockRetry')} icon={Fingerprint} onPress={() => void unlock()} />
          <Button
            label={t('settings.lockEmergency')}
            icon={Siren}
            variant="ghost"
            onPress={() => router.push('/emergency')}
          />
          <Button
            label={t('auth.signOut')}
            icon={LogOut}
            variant="ghost"
            onPress={() => void signOut()}
          />
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'center',
    padding: spacing.lg,
    zIndex: 100,
  },
  content: {
    gap: spacing.md,
    alignItems: 'stretch',
  },
});
