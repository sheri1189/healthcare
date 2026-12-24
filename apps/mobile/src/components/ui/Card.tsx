import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import type { ElevationLevel } from '@/theme/elevation';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export type CardProps = ViewProps & {
  padded?: boolean;
  elevated?: ElevationLevel;
  style?: StyleProp<ViewStyle>;
};

export function Card({ padded = true, elevated = 'sm', style, ...rest }: CardProps) {
  const { colors, elevation } = useTheme();

  return (
    <View
      {...rest}
      style={[
        styles.base,
        elevation(elevated),
        { backgroundColor: colors.surface, borderColor: colors.border },
        padded ? styles.padded : null,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  padded: {
    padding: spacing.xl,
    gap: spacing.lg,
  },
});
