import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export type GradientCardProps = ViewProps & {
  variant?: 'hero' | 'emergency';
  style?: StyleProp<ViewStyle>;
};

export function GradientCard({ variant = 'hero', style, children, ...rest }: GradientCardProps) {
  const { gradients, elevation, isRtl } = useTheme();

  return (
    <LinearGradient
      {...rest}
      colors={gradients[variant]}
      start={{ x: isRtl ? 1 : 0, y: 0 }}
      end={{ x: isRtl ? 0 : 1, y: 1 }}
      style={[styles.base, elevation('md'), style]}
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.card,
    padding: spacing.xl,
    gap: spacing.md,
    overflow: 'hidden',
  },
});
