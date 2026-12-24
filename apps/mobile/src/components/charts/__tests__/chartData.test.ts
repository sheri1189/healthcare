import type { PatientAnalytics, Vital } from '@/features/vitals/schema';

import {
  axisBounds,
  hasResolvedDoses,
  orderForDirection,
  toSeries,
  toStackBars,
} from '../chartData';

const vital = (id: string, at: string, v1: number, v2: number | null = null): Vital => ({
  id,
  profile_id: 'p',
  type: v2 === null ? 'weight' : 'blood_pressure',
  value_1: v1,
  value_2: v2,
  unit: v2 === null ? 'kg' : 'mmHg',
  measured_at: at,
});

const analytics = (days: number): PatientAnalytics => ({
  days,
  from_date: '2026-01-01',
  to_date: '2026-01-07',
  daily: Array.from({ length: days }, (_, index) => ({
    day: `2026-01-${String(index + 1).padStart(2, '0')}`,
    taken: 2,
    skipped: 1,
    missed: index === 0 ? 1 : 0,
    due: 0,
  })),
  totals: { taken: 2 * days, skipped: days, missed: 1, due: 0 },
  adherence_percent: 60,
  streak_days: 0,
});

describe('chartData', () => {
  it('reverses order only for right-to-left', () => {
    expect(orderForDirection([1, 2, 3], false)).toEqual([1, 2, 3]);
    expect(orderForDirection([1, 2, 3], true)).toEqual([3, 2, 1]);
  });

  it('builds series sorted by time and skips missing values', () => {
    const items = [
      vital('b', '2026-01-02T08:00:00Z', 122, 82),
      vital('a', '2026-01-01T08:00:00Z', 118, 78),
      vital('c', '2026-01-03T08:00:00Z', 121),
    ];
    const systolic = toSeries(items, (entry) => entry.value_1, (time) => String(time));
    expect(systolic.map((point) => point.id)).toEqual(['a', 'b', 'c']);
    const diastolic = toSeries(items, (entry) => entry.value_2, (time) => String(time));
    expect(diastolic.map((point) => point.value)).toEqual([78, 82]);
  });

  it('chooses an axis that contains all values', () => {
    const bounds = axisBounds([118, 122, 130]);
    expect(bounds.min).toBeLessThanOrEqual(118);
    expect(bounds.max).toBeGreaterThanOrEqual(130);
    expect(bounds.max - bounds.min).toBe(bounds.step * bounds.sections);
  });

  it('handles empty and flat series', () => {
    expect(axisBounds([]).sections).toBeGreaterThan(0);
    const flat = axisBounds([70]);
    expect(flat.min).toBeLessThanOrEqual(70);
    expect(flat.max).toBeGreaterThan(70);
  });

  it('groups long ranges into at most the requested bars and keeps totals', () => {
    const bars = toStackBars(analytics(30), (day) => day, 15);
    expect(bars.length).toBeLessThanOrEqual(15);
    const taken = bars.reduce((sum, bar) => sum + bar.slices[0].value, 0);
    expect(taken).toBe(60);
  });

  it('keeps one bar per day for a week', () => {
    expect(toStackBars(analytics(7), (day) => day, 15)).toHaveLength(7);
  });

  it('detects whether any dose was resolved', () => {
    expect(hasResolvedDoses(analytics(7))).toBe(true);
    const empty = analytics(7);
    empty.totals = { taken: 0, skipped: 0, missed: 0, due: 3 };
    expect(hasResolvedDoses(empty)).toBe(false);
  });
});
