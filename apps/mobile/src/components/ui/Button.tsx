import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { toneColor, type Tone } from '@/theme/tone';
import { radius, spacing, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: LucideIcon;
  trailingIcon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  trailingIcon,
  loading = false,
  disabled = false,
  fullWidth = true,
  accessibilityHint,
  style,
}: ButtonProps) {
  const { colors, elevation } = useTheme();
  const inactive = disabled || loading;

  const palette: Record<ButtonVariant, { background: string; border: string; tone: Tone }> = {
    primary: { background: colors.primary, border: colors.primary, tone: 'onPrimary' },
    secondary: { background: colors.primarySoft, border: colors.primarySoft, tone: 'brand' },
    ghost: { background: 'transparent', border: colors.border, tone: 'brand' },
    danger: { background: colors.danger, border: colors.danger, tone: 'onPrimary' },
  };
  const current = palette[variant];
  const solid = variant === 'primary' || variant === 'danger';

  return (
    <PressableScale
      haptic
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={[
        styles.base,
        solid ? elevation('sm') : null,
        {
          backgroundColor: current.background,
          borderColor: current.border,
          opacity: inactive ? 0.5 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={toneColor(colors, current.tone)} />
      ) : (
        <View style={styles.content}>
          {icon ? <Icon icon={icon} size="sm" tone={current.tone} /> : null}
          <Text weight="semibold" tone={current.tone}>
            {label}
          </Text>
          {trailingIcon ? <Icon icon={trailingIcon} size="sm" tone={current.tone} directional /> : null}
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touchTarget + 4,
    borderRadius: radius.input,
    borderWidth: 1,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
});
