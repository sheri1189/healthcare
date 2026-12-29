import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { radius, spacing, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { ADULT_TEETH, CHILD_TEETH, type ToothEntry } from './schema';

type Props = {
  child: boolean;
  entries: ToothEntry[];
  selected: number | null;
  onSelect: (tooth: number) => void;
};

export function ToothChart({ child, entries, selected, onSelect }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const teeth = child ? CHILD_TEETH : ADULT_TEETH;
  const perRow = child ? 10 : 16;
  const rows = [teeth.slice(0, perRow), teeth.slice(perRow)];
  const byTooth = new Map(entries.map((entry) => [entry.tooth, entry]));

  const toneFor = (entry: ToothEntry | undefined): string => {
    if (!entry || entry.condition === 'healthy') return colors.surface;
    if (entry.condition === 'missing') return colors.border;
    if (entry.status === 'completed') return colors.primarySoft;
    return colors.background;
  };

  return (
    <View style={styles.chart}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((tooth) => {
            const entry = byTooth.get(tooth);
            const isSelected = selected === tooth;
            return (
              <Pressable
                key={tooth}
                accessibilityRole="button"
                accessibilityLabel={t('clinic.tooth', { number: tooth })}
                accessibilityState={{ selected: isSelected }}
                onPress={() => onSelect(tooth)}
                style={[
                  styles.tooth,
                  {
                    backgroundColor: toneFor(entry),
                    borderColor: isSelected ? colors.primary : colors.border,
                    borderWidth: isSelected ? 2 : 1,
                  },
                ]}
              >
                <Text variant="caption" weight={isSelected ? 'bold' : 'regular'}>
                  {String(tooth)}
                </Text>
                {entry && entry.condition !== 'healthy' ? (
                  <View style={[styles.dot, { backgroundColor: colors.accent }]} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tooth: {
    minWidth: touchTarget - 8,
    minHeight: touchTarget,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
    flexGrow: 1,
    flexBasis: '11%',
  },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 2 },
});
