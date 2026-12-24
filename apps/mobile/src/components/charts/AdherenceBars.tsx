import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { BarChart, type stackDataItem } from 'react-native-gifted-charts';

import { chartSeries, fontSizes, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { orderForDirection, type StackBar } from './chartData';

export const SLICE_COLOR_SLOT = { taken: 0, skipped: 2, missed: 1 } as const;

export type AdherenceBarsProps = {
  bars: StackBar[];
  onSelect: (bar: StackBar) => void;
};

const Y_AXIS_WIDTH = 36;
const CHART_PADDING = spacing.xl * 2 + spacing.lg * 2;

export function AdherenceBars({ bars, onSelect }: AdherenceBarsProps) {
  const { colors, isRtl, scheme } = useTheme();
  const { width } = useWindowDimensions();

  const prepared = useMemo(() => {
    const palette = chartSeries[scheme];
    const area = Math.max(width - CHART_PADDING - Y_AXIS_WIDTH, 120);
    const count = Math.max(bars.length, 1);
    const slot = area / count;
    const barWidth = Math.max(Math.min(slot * 0.6, 32), 8);
    const top = Math.max(...bars.map((bar) => bar.total), 1);
    const step = top <= 4 ? 1 : top <= 10 ? 2 : Math.ceil(top / 5);
    const sections = Math.ceil(top / step);
    const stack: stackDataItem[] = orderForDirection(bars, isRtl).map((bar) => ({
      label: bar.label,
      onPress: () => onSelect(bar),
      stacks: bar.slices
        .filter((slice) => slice.value > 0)
        .map((slice) => ({ value: slice.value, color: palette[SLICE_COLOR_SLOT[slice.kind]] })),
    }));
    return { stack, barWidth, spacingX: Math.max(slot - barWidth, 4), step, sections };
  }, [bars, width, isRtl, scheme, onSelect]);

  const labelStyle = { color: colors.textSecondary, fontSize: fontSizes.xs };

  return (
    <BarChart
      stackData={prepared.stack}
      barWidth={prepared.barWidth}
      spacing={prepared.spacingX}
      initialSpacing={prepared.spacingX / 2}
      noOfSections={prepared.sections}
      maxValue={prepared.sections * prepared.step}
      stepValue={prepared.step}
      yAxisLabelWidth={Y_AXIS_WIDTH}
      yAxisSide={(isRtl ? 1 : 0) as never}
      yAxisTextStyle={labelStyle}
      xAxisLabelTextStyle={labelStyle}
      yAxisColor={colors.border}
      xAxisColor={colors.border}
      rulesColor={colors.border}
      backgroundColor={colors.surface}
      isAnimated
      animationDuration={250}
      disableScroll
      height={180}
    />
  );
}
