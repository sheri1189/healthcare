import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { announceInputFocus } from '@/lib/focusBus';
import { control, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Text } from './Text';

export type CodeInputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  length?: number;
  error?: string;
  autoFocus?: boolean;
  onComplete?: (value: string) => void;
};

export const sanitizeCode = (raw: string, length: number): string =>
  raw.replace(/\D/g, '').slice(0, length);

export function CodeInput({
  label,
  value,
  onChange,
  length = 6,
  error,
  autoFocus = false,
  onComplete,
}: CodeInputProps) {
  const { colors, type } = useTheme();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const digits = Array.from({ length }, (_, index) => value[index] ?? '');
  const activeIndex = Math.min(value.length, length - 1);
  const display = type('title', 'bold');

  const handleChange = (raw: string) => {
    const next = sanitizeCode(raw, length);
    onChange(next);
    if (next.length === length && next !== value) {
      onComplete?.(next);
    }
  };

  return (
    <View style={styles.container}>
      <Text variant="small" weight="semibold">
        {label}
      </Text>
      <Pressable
        accessible={false}
        onPress={() => inputRef.current?.focus()}
        style={styles.row}
      >
        {digits.map((digit, index) => {
          const active = focused && index === activeIndex;
          return (
            <View
              key={index}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
              style={[
                styles.box,
                {
                  backgroundColor: colors.surface,
                  borderColor: error ? colors.danger : active ? colors.primary : colors.border,
                  borderWidth: active ? 2 : 1.5,
                },
              ]}
            >
              <Text
                weight="bold"
                style={{
                  fontFamily: display.fontFamily,
                  fontSize: display.fontSize,
                  lineHeight: display.lineHeight,
                }}
              >
                {digit}
              </Text>
            </View>
          );
        })}
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={handleChange}
          onFocus={() => {
            setFocused(true);
            announceInputFocus();
          }}
          onBlur={() => setFocused(false)}
          autoFocus={autoFocus}
          maxLength={length * 2}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          autoCorrect={false}
          caretHidden
          contextMenuHidden={false}
          accessibilityLabel={label}
          accessibilityHint={error}
          selectionColor={colors.primary}
          style={styles.hidden}
        />
      </Pressable>
      {error ? (
        <Text variant="small" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const BOX_GAP = spacing.sm;

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    direction: 'ltr',
    gap: BOX_GAP,
    justifyContent: 'space-between',
  },
  box: {
    flex: 1,
    minHeight: control.lg,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hidden: {
    ...StyleSheet.absoluteFill,
    opacity: 0.02,
    color: 'transparent',
  },
});
