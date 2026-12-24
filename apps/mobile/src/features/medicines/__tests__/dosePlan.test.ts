import {
  addDays,
  endDateFor,
  karachiDateOf,
  karachiTimeOf,
  localToUtcMs,
  occurrences,
  statusFor,
  type PlanInput,
} from '../dosePlan';

const at = (day: number, hour: number, minute = 0): number =>
  Date.UTC(2026, 2, day, hour, minute);

const run = (overrides: Partial<PlanInput> = {}): number[] =>
  occurrences({
    frequency: 'twice_daily',
    times: ['08:00', '20:00'],
    intervalHours: null,
    weekday: null,
    startDate: '2026-03-10',
    endDate: null,
    fromMs: at(9, 19),
    toMs: at(11, 19),
    ...overrides,
  });

describe('dosePlan', () => {
  it('uses Karachi time for twice daily doses', () => {
    expect(run()).toEqual([at(10, 3), at(10, 15), at(11, 3), at(11, 15)]);
  });

  it('handles once and thrice daily', () => {
    expect(run({ frequency: 'once_daily', times: ['09:30'] })).toEqual([at(10, 4, 30), at(11, 4, 30)]);
    expect(run({ frequency: 'thrice_daily', times: ['08:00', '14:00', '20:00'] })).toHaveLength(6);
  });

  it('respects start and end dates', () => {
    expect(run({ startDate: '2026-03-11' })).toEqual([at(11, 3), at(11, 15)]);
    expect(run({ endDate: '2026-03-10' })).toEqual([at(10, 3), at(10, 15)]);
  });

  it('runs every N hours on a continuous timeline', () => {
    const result = run({
      frequency: 'every_n_hours',
      times: ['08:00'],
      intervalHours: 8,
      fromMs: at(10, 0),
      toMs: at(11, 3),
    });
    expect(result).toEqual([at(10, 3), at(10, 11), at(10, 19)]);
  });

  it('never schedules before the first dose', () => {
    const result = run({
      frequency: 'every_n_hours',
      times: ['08:00'],
      intervalHours: 6,
      fromMs: at(9, 0),
      toMs: at(10, 10),
    });
    expect(result[0]).toBe(at(10, 3));
  });

  it('stops every N hours after the end date', () => {
    const result = run({
      frequency: 'every_n_hours',
      times: ['08:00'],
      intervalHours: 12,
      endDate: '2026-03-10',
      fromMs: at(9, 0),
      toMs: at(14, 0),
    });
    expect(result).toEqual([at(10, 3), at(10, 15)]);
  });

  it('runs weekly only on the chosen weekday', () => {
    const result = run({
      frequency: 'weekly',
      times: ['08:00'],
      weekday: 1,
      fromMs: at(9, 0),
      toMs: at(25, 0),
    });
    expect(result).toEqual([at(10, 3), at(17, 3), at(24, 3)]);
  });

  it('creates no reminders for as needed medicines', () => {
    expect(run({ frequency: 'as_needed', times: [] })).toEqual([]);
  });

  it('returns nothing for an inverted range', () => {
    expect(run({ fromMs: at(11, 0), toMs: at(10, 0) })).toEqual([]);
  });

  it('marks a dose missed two hours after it was due', () => {
    const due = at(10, 3);
    expect(statusFor(null, due, at(10, 5))).toBe('due');
    expect(statusFor(null, due, at(10, 5, 1))).toBe('missed');
    expect(statusFor('taken', due, at(12, 0))).toBe('taken');
    expect(statusFor('skipped', due, at(10, 3))).toBe('skipped');
  });

  it('converts between Karachi and UTC', () => {
    expect(localToUtcMs('2026-03-10', '08:00')).toBe(at(10, 3));
    expect(karachiDateOf(at(10, 20))).toBe('2026-03-11');
    expect(karachiTimeOf(at(10, 3))).toBe('08:00');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(endDateFor('2026-03-10', 5)).toBe('2026-03-14');
    expect(endDateFor('2026-03-10', null)).toBeNull();
  });
});
