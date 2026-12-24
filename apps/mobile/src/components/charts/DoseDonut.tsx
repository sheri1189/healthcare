import { PieChart } from 'react-native-gifted-charts';

import { Text } from '@/components/ui/Text';
import { chartSeries } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { SLICE_COLOR_SLOT } from './AdherenceBars';

export type DonutValues = { taken: number; skipped: number; missed: number };

export type DoseDonutProps = {
  values: DonutValues;
  centerLabel: string;
  centerCaption: string;
};

export function DoseDonut({ values, centerLabel, centerCaption }: DoseDonutProps) {
  const { colors, scheme } = useTheme();
  const palette = chartSeries[scheme];
  const data = (['taken', 'skipped', 'missed'] as const)
    .filter((kind) => values[kind] > 0)
    .map((kind) => ({ value: values[kind], color: palette[SLICE_COLOR_SLOT[kind]] }));

  return (
    <PieChart
      data={data}
      donut
      radius={80}
      innerRadius={54}
      innerCircleColor={colors.surface}
      isAnimated
      animationDuration={250}
      centerLabelComponent={() => (
        <>
          <Text variant="title">{centerLabel}</Text>
          <Text variant="caption" tone="secondary">
            {centerCaption}
          </Text>
        </>
      )}
    />
  );
}
