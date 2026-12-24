import { WifiOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import Animated, { FadeInUp, FadeOutUp, ReduceMotion } from 'react-native-reanimated';

import { useNetwork } from '@/lib/useNetwork';
import { motion, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Icon } from './Icon';
import { Text } from './Text';

export function OfflineBanner() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { isOffline } = useNetwork();

  if (!isOffline) {
    return null;
  }

  return (
    <Animated.View
      entering={FadeInUp.duration(motion.normal).reduceMotion(ReduceMotion.System)}
      exiting={FadeOutUp.duration(motion.fast).reduceMotion(ReduceMotion.System)}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: colors.warning }]}
    >
      <Icon icon={WifiOff} size="sm" tone="onPrimary" />
      <Text variant="small" weight="semibold" tone="onPrimary">
        {t('common.offline')}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
});
