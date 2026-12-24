import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { spacing } from '@/theme/tokens';

export type AuthFooterProps = {
  prompt: string;
  actionLabel: string;
  onAction: () => void;
};

export function AuthFooter({ prompt, actionLabel, onAction }: AuthFooterProps) {
  return (
    <View style={styles.row}>
      <Text tone="secondary">{prompt}</Text>
      <Button label={actionLabel} onPress={onAction} variant="ghost" size="sm" fullWidth={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
});
