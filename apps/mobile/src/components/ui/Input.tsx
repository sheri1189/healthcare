import type { LucideIcon } from 'lucide-react-native';
import { useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { announceInputFocus } from '@/lib/focusBus';
import { inputPresets, type InputPresetName } from '@/theme/inputPresets';
import { control, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Icon } from './Icon';
import { Text } from './Text';

export type InputRef = RefObject<ComponentRef<typeof TextInput> | null>;

export type InputProps = TextInputProps & {
  label: string;
  error?: string;
  helper?: string;
  leadingIcon?: LucideIcon;
  trailing?: ReactNode;
  preset?: InputPresetName;
  inputRef?: InputRef;
};

export function Input({
  label,
  error,
  helper,
  leadingIcon,
  trailing,
  preset,
  inputRef,
  style,
  onFocus,
  onBlur,
  ...rest
}: InputProps) {
  const { colors, type } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;
  const body = type('body');

  return (
    <View style={styles.container}>
      <Text variant="small" weight="semibold">
        {label}
      </Text>
      <View
        style={[
          styles.field,
          { borderColor, backgroundColor: colors.surface, borderWidth: focused ? 2 : 1.5 },
        ]}
      >
        {leadingIcon ? <Icon icon={leadingIcon} size="sm" tone="secondary" /> : null}
        <TextInput
          {...(preset ? inputPresets[preset] : null)}
          {...rest}
          ref={inputRef}
          accessibilityLabel={label}
          accessibilityHint={error ?? helper}
          placeholderTextColor={colors.textSecondary}
          selectionColor={colors.primary}
          onFocus={(event) => {
            setFocused(true);
            announceInputFocus();
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            {
              color: colors.textPrimary,
              fontFamily: body.fontFamily,
              fontSize: body.fontSize,
              lineHeight: body.lineHeight,
            },
            style,
          ]}
        />
        {trailing}
      </View>
      {error ? (
        <Text variant="small" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : helper ? (
        <Text variant="small" tone="secondary">
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  field: {
    minHeight: control.md + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.input,
    paddingHorizontal: spacing.md,
  },
  input: {
    flex: 1,
    minHeight: control.md,
    paddingVertical: spacing.sm,
  },
});
