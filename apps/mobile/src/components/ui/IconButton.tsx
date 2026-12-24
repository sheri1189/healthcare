import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet } from 'react-native';

import type { Tone } from '@/theme/tone';
import { radius, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

export type IconButtonProps = {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  tone?: Tone;
  variant?: 'plain' | 'soft';
  disabled?: boolean;
  directional?: boolean;
};

export function IconButton({
  icon,
  label,
  onPress,
  tone = 'primary',
  variant = 'soft',
  disabled = false,
  directional = false,
}: IconButtonProps) {
  const { colors } = useTheme();

  return (
    <PressableScale
      haptic
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={[
        styles.base,
        {
          backgroundColor: variant === 'soft' ? colors.primarySoft : 'transparent',
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <Icon icon={icon} tone={variant === 'soft' && tone === 'primary' ? 'brand' : tone} directional={directional} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
