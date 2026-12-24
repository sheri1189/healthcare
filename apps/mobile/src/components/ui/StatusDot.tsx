import { StyleSheet, View } from 'react-native';

import { toneColor, type Tone } from '@/theme/tone';
import { useTheme } from '@/theme/useTheme';

import { Text } from './Text';

export type StatusDotProps = {
  label: string;
  tone: Extract<Tone, 'success' | 'warning' | 'danger' | 'secondary'>;
};

const DOT = 8;

export function StatusDot({ label, tone }: StatusDotProps) {
  const { colors } = useTheme();

  return (
    <View accessible accessibilityLabel={label} style={styles.row}>
      <View style={[styles.dot, { backgroundColor: toneColor(colors, tone) }]} />
      <Text variant="small" tone="secondary">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
});
