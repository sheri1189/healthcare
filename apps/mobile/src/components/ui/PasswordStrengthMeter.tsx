import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { passwordStrength, STRENGTH_KEYS } from '@/lib/passwordStrength';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Text } from './Text';

export type PasswordStrengthMeterProps = {
  password: string;
};

const SEGMENTS = 4;

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const level = passwordStrength(password);

  if (level === 0) {
    return null;
  }

  const fill = [colors.danger, colors.warning, colors.primary, colors.success][level - 1];
  const label = t(`auth.strength.${STRENGTH_KEYS[level]}`);

  return (
    <View
      accessible
      accessibilityLabel={t('auth.strength.label', { level: label })}
      accessibilityLiveRegion="polite"
      style={styles.container}
    >
      <View style={styles.bars}>
        {Array.from({ length: SEGMENTS }, (_, index) => (
          <View
            key={index}
            style={[styles.bar, { backgroundColor: index < level ? fill : colors.border }]}
          />
        ))}
      </View>
      <Text variant="caption" weight="semibold">
        {t('auth.strength.label', { level: label })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  bars: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  bar: {
    flex: 1,
    height: 4,
    borderRadius: radius.pill,
  },
});
