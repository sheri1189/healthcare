import type { PatientAnalytics, Vital } from '@/features/vitals/schema';

export type SeriesPoint = {
  id: string;
  time: number;
  value: number;
  label: string;
};

export type TableRow = { key: string; cells: string[] };

export const orderForDirection = <T,>(items: readonly T[], isRtl: boolean): T[] =>
  isRtl ? [...items].reverse() : [...items];

export const sortByTime = (vitals: readonly Vital[]): Vital[] =>
  [...vitals].sort((a, b) => Date.parse(a.measured_at) - Date.parse(b.measured_at));

export const toSeries = (
  vitals: readonly Vital[],
  pick: (vital: Vital) => number | null,
  labelOf: (time: number) => string,
): SeriesPoint[] => {
  const points: SeriesPoint[] = [];
  for (const vital of sortByTime(vitals)) {
    const value = pick(vital);
    if (value !== null) {
      const time = Date.parse(vital.measured_at);
      points.push({ id: vital.id, time, value, label: labelOf(time) });
    }
  }
  return points;
};

export const axisBounds = (
  values: readonly number[],
): { min: number; max: number; step: number; sections: number } => {
  if (values.length === 0) {
    return { min: 0, max: 10, step: 2, sections: 5 };
  }
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = Math.max(high - low, 1);
  const rough = span / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * magnitude).find((candidate) => candidate >= rough) ?? 10 * magnitude;
  const min = Math.max(0, Math.floor((low - step * 0.5) / step) * step);
  const sections = Math.max(2, Math.ceil((high + step * 0.5 - min) / step));
  return { min, max: min + sections * step, step, sections };
};

export type StackSlice = { value: number; kind: 'taken' | 'skipped' | 'missed' };
export type StackBar = { label: string; day: string; slices: StackSlice[]; total: number };

export const toStackBars = (
  analytics: PatientAnalytics,
  labelOf: (day: string) => string,
  maxBars: number,
): StackBar[] => {
  const source = analytics.daily;
  const groupSize = Math.max(1, Math.ceil(source.length / maxBars));
  const bars: StackBar[] = [];
  for (let index = 0; index < source.length; index += groupSize) {
    const group = source.slice(index, index + groupSize);
    const taken = group.reduce((sum, entry) => sum + entry.taken, 0);
    const skipped = group.reduce((sum, entry) => sum + entry.skipped, 0);
    const missed = group.reduce((sum, entry) => sum + entry.missed, 0);
    bars.push({
      label: labelOf(group[0].day),
      day: group[0].day,
      slices: [
        { value: taken, kind: 'taken' },
        { value: skipped, kind: 'skipped' },
        { value: missed, kind: 'missed' },
      ],
      total: taken + skipped + missed,
    });
  }
  return bars;
};

export const hasResolvedDoses = (analytics: PatientAnalytics): boolean =>
  analytics.totals.taken + analytics.totals.skipped + analytics.totals.missed > 0;
