import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { LineChart, type lineDataItem } from 'react-native-gifted-charts';

import { fontSizes, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { axisBounds, orderForDirection, type SeriesPoint } from './chartData';

export type TrendSeries = {
  key: string;
  color: string;
  points: SeriesPoint[];
};

export type TrendChartProps = {
  series: TrendSeries[];
  unit: string;
  onSelect: (seriesKey: string, point: SeriesPoint) => void;
};

const Y_AXIS_WIDTH = 52;
const CHART_PADDING = spacing.xl * 2 + spacing.lg * 2;

export function TrendChart({ series, unit, onSelect }: TrendChartProps) {
  const { colors, isRtl } = useTheme();
  const { width } = useWindowDimensions();

  const prepared = useMemo(() => {
    const all = series.flatMap((entry) => entry.points.map((point) => point.value));
    const bounds = axisBounds(all);
    const longest = Math.max(...series.map((entry) => entry.points.length), 1);
    const area = Math.max(width - CHART_PADDING - Y_AXIS_WIDTH, 120);
    const spacingX = longest > 1 ? Math.min(Math.max(area / (longest - 1), 36), 96) : area / 2;
    const toData = (entry: TrendSeries): lineDataItem[] =>
      orderForDirection(entry.points, isRtl).map((point) => ({
        value: point.value - bounds.min,
        label: point.label,
        onPress: () => onSelect(entry.key, point),
      }));
    return { bounds, spacingX, data: series.map(toData) };
  }, [series, width, isRtl, onSelect]);

  const [first, second] = series;
  const labelStyle = { color: colors.textSecondary, fontSize: fontSizes.xs };

  return (
    <LineChart
      data={prepared.data[0]}
      data2={second ? prepared.data[1] : undefined}
      color1={first.color}
      color2={second?.color}
      dataPointsColor1={first.color}
      dataPointsColor2={second?.color}
      thickness={3}
      dataPointsRadius={5}
      spacing={prepared.spacingX}
      initialSpacing={spacing.lg}
      endSpacing={spacing.lg}
      noOfSections={prepared.bounds.sections}
      maxValue={prepared.bounds.max - prepared.bounds.min}
      stepValue={prepared.bounds.step}
      yAxisOffset={prepared.bounds.min}
      yAxisLabelSuffix={` ${unit}`}
      yAxisLabelWidth={Y_AXIS_WIDTH + 24}
      yAxisSide={(isRtl ? 1 : 0) as never}
      yAxisTextStyle={labelStyle}
      xAxisLabelTextStyle={labelStyle}
      yAxisColor={colors.border}
      xAxisColor={colors.border}
      rulesColor={colors.border}
      backgroundColor={colors.surface}
      isAnimated
      animationDuration={250}
      scrollToEnd={!isRtl}
      height={200}
    />
  );
}
