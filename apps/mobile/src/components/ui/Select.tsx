import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { radius, spacing, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';
import { ListRow } from './ListRow';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type SelectOption<T extends string> = {
  value: T;
  label: string;
};

export type SelectProps<T extends string> = {
  label: string;
  value: T | null;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  error?: string;
};

export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder,
  error,
}: SelectProps<T>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  const shown = selected?.label ?? placeholder ?? t('select.placeholder');

  return (
    <View style={styles.container}>
      <Text variant="small" weight="semibold">
        {label}
      </Text>
      <PressableScale
        haptic
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${shown}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        pressedScale={0.99}
        style={[
          styles.field,
          { borderColor: error ? colors.danger : colors.border, backgroundColor: colors.surface },
        ]}
      >
        <Text tone={selected ? 'primary' : 'secondary'} style={styles.fieldText}>
          {shown}
        </Text>
        <Icon icon={ChevronDown} size="sm" tone="secondary" />
      </PressableScale>
      {error ? (
        <Text variant="small" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <BottomSheet visible={open} title={label} onClose={() => setOpen(false)} closeLabel={t('common.close')}>
        <ScrollView>
          {options.map((option) => (
            <ListRow
              key={option.value}
              title={option.label}
              selected={option.value === value}
              trailing={
                option.value === value ? <Icon icon={Check} size="sm" tone="brand" /> : <View />
              }
              onPress={() => {
                onChange(option.value);
                setOpen(false);
              }}
            />
          ))}
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  field: {
    minHeight: touchTarget + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderRadius: radius.input,
    paddingHorizontal: spacing.md,
  },
  fieldText: {
    flex: 1,
  },
});
