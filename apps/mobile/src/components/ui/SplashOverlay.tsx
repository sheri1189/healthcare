import { HeartPulse } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion, ZoomIn } from 'react-native-reanimated';

import { APP_NAME } from '@/config/app';
import { motion, radius, spacing, withAlpha } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Icon } from './Icon';
import { Text } from './Text';

const HOLD_MS = 1100;

export function SplashOverlay() {
  const { t } = useTranslation();
  const { colors, gradients } = useTheme();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), HOLD_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      exiting={FadeOut.duration(motion.slow * 2).reduceMotion(ReduceMotion.System)}
      style={StyleSheet.absoluteFill}
    >
      <LinearGradient colors={gradients.hero} style={styles.fill}>
        <Animated.View
          entering={ZoomIn.duration(motion.slow * 2).reduceMotion(ReduceMotion.System)}
          style={[styles.mark, { backgroundColor: withAlpha(colors.onPrimary, 0.16) }]}
        >
          <Icon icon={HeartPulse} size="xl" tone="onPrimary" />
        </Animated.View>
        <Animated.View
          entering={FadeIn.duration(motion.slow * 2).delay(200).reduceMotion(ReduceMotion.System)}
          style={styles.copy}
        >
          <Text variant="display" weight="bold" tone="onPrimary">
            {APP_NAME}
          </Text>
          <Text tone="onPrimary" style={styles.tagline}>
            {t('splash.tagline')}
          </Text>
        </Animated.View>
        <View />
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    padding: spacing.xl,
  },
  mark: {
    width: 96,
    height: 96,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  tagline: {
    textAlign: 'center',
  },
});
