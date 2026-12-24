import { CircleAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export type FormErrorProps = {
  message: string | null;
};

export function FormError({ message }: FormErrorProps) {
  const { colors } = useTheme();

  if (!message) {
    return null;
  }

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={[styles.row, { borderColor: colors.danger, backgroundColor: colors.surface }]}
    >
      <Icon icon={CircleAlert} size="sm" tone="danger" />
      <Text variant="small" tone="danger" style={styles.text}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderRadius: radius.input,
    padding: spacing.md,
  },
  text: {
    flex: 1,
  },
});
