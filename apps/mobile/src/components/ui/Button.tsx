import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { toneColor, type Tone } from '@/theme/tone';
import { control, radius, spacing, touchTarget, type ControlSize } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ControlSize;
  icon?: LucideIcon;
  trailingIcon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

const paddingBySize: Record<ControlSize, number> = {
  sm: spacing.lg,
  md: spacing.xl,
  lg: spacing.xl,
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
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
    outline: { background: 'transparent', border: colors.primary, tone: 'brand' },
    ghost: { background: 'transparent', border: 'transparent', tone: 'brand' },
    danger: { background: colors.danger, border: colors.danger, tone: 'onPrimary' },
  };
  const current = palette[variant];
  const solid = variant === 'primary' || variant === 'danger';
  const contentColor = toneColor(colors, current.tone);

  return (
    <PressableScale
      haptic
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      hitSlop={size === 'sm' ? { top: (touchTarget - control.sm) / 2, bottom: (touchTarget - control.sm) / 2 } : undefined}
      onPress={onPress}
      style={[
        styles.base,
        solid ? elevation('sm') : null,
        {
          minHeight: control[size],
          paddingHorizontal: paddingBySize[size],
          backgroundColor: current.background,
          borderColor: current.border,
          opacity: disabled && !loading ? 0.5 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={contentColor} />
        ) : icon ? (
          <Icon icon={icon} size="sm" tone={current.tone} />
        ) : null}
        <Text variant={size === 'sm' ? 'small' : 'body'} weight="semibold" tone={current.tone}>
          {label}
        </Text>
        {trailingIcon && !loading ? (
          <Icon icon={trailingIcon} size="sm" tone={current.tone} directional />
        ) : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.input,
    borderWidth: 1.5,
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
