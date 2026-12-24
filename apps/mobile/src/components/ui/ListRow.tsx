import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Tone } from '@/theme/tone';
import { radius, spacing, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ListRowProps = {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  iconTone?: Tone;
  trailing?: ReactNode;
  onPress?: () => void;
  selected?: boolean;
};

export function ListRow({
  title,
  subtitle,
  icon,
  iconTone = 'brand',
  trailing,
  onPress,
  selected = false,
}: ListRowProps) {
  const { colors } = useTheme();

  const content = (
    <>
      {icon ? (
        <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
          <Icon icon={icon} size="sm" tone={iconTone} />
        </View>
      ) : null}
      <View style={styles.text}>
        <Text weight="semibold">{title}</Text>
        {subtitle ? (
          <Text variant="small" tone="secondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ?? (onPress ? <Icon icon={ChevronRight} size="sm" tone="secondary" directional /> : null)}
    </>
  );

  const rowStyle = [
    styles.row,
    { backgroundColor: selected ? colors.primarySoft : 'transparent' },
  ];

  if (!onPress) {
    return <View style={rowStyle}>{content}</View>;
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      accessibilityState={{ selected }}
      onPress={onPress}
      pressedScale={0.985}
      style={rowStyle}
    >
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.input,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
  },
});
