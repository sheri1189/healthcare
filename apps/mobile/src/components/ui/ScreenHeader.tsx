import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing, touchTarget } from '@/theme/tokens';

import { IconButton } from './IconButton';
import { Text } from './Text';

export type ScreenHeaderProps = {
  title?: string;
  backLabel?: string;
  onBack?: () => void;
  actions?: ReactNode;
};

export function ScreenHeader({ title, backLabel, onBack, actions }: ScreenHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.side}>
        {onBack && backLabel ? (
          <IconButton icon={ChevronLeft} label={backLabel} onPress={onBack} directional />
        ) : null}
      </View>
      <Text variant="heading" weight="semibold" accessibilityRole="header" numberOfLines={1} style={styles.title}>
        {title ?? ''}
      </Text>
      <View style={[styles.side, styles.actions]}>{actions}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  side: {
    minWidth: touchTarget,
  },
  actions: {
    alignItems: 'flex-end',
  },
  title: {
    flex: 1,
    textAlign: 'center',
  },
});
