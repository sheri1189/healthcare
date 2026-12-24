export const FREQUENCIES = [
  'once_daily',
  'twice_daily',
  'thrice_daily',
  'every_n_hours',
  'weekly',
  'as_needed',
] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export const INTERVAL_HOURS = [1, 2, 3, 4, 6, 8, 12] as const;
export const KARACHI_OFFSET_MS = 5 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;
export const MISSED_AFTER_MS = 2 * HOUR_MS;

export type DoseState = 'due' | 'taken' | 'skipped' | 'missed';

export type PlanInput = {
  frequency: Frequency;
  times: string[];
  intervalHours: number | null;
  weekday: number | null;
  startDate: string;
  endDate: string | null;
  fromMs: number;
  toMs: number;
};

const pad = (value: number): string => String(value).padStart(2, '0');

export const timesPerDay = (frequency: Frequency): number => {
  switch (frequency) {
    case 'once_daily':
    case 'every_n_hours':
    case 'weekly':
      return 1;
    case 'twice_daily':
      return 2;
    case 'thrice_daily':
      return 3;
    default:
      return 0;
  }
};

export const karachiDateOf = (ms: number): string => {
  const shifted = new Date(ms + KARACHI_OFFSET_MS);
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
};

export const karachiWeekday = (dateString: string): number => {
  const [year, month, day] = dateString.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return (weekday + 6) % 7;
};

export const addDays = (dateString: string, days: number): string => {
  const [year, month, day] = dateString.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
};

export const localToUtcMs = (dateString: string, time: string): number => {
  const [year, month, day] = dateString.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  return Date.UTC(year, month - 1, day, hours, minutes) - KARACHI_OFFSET_MS;
};

export const karachiTimeOf = (ms: number): string => {
  const shifted = new Date(ms + KARACHI_OFFSET_MS);
  return `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
};

export const endDateFor = (startDate: string, durationDays: number | null): string | null =>
  durationDays === null ? null : addDays(startDate, durationDays - 1);

export function occurrences(input: PlanInput): number[] {
  const { frequency, times, intervalHours, weekday, startDate, endDate, fromMs, toMs } = input;
  if (frequency === 'as_needed' || times.length === 0 || toMs <= fromMs) {
    return [];
  }
  const result: number[] = [];

  if (frequency === 'every_n_hours') {
    if (intervalHours === null) {
      return [];
    }
    const step = intervalHours * HOUR_MS;
    const first = localToUtcMs(startDate, times[0]);
    let due = first;
    if (fromMs > first) {
      due = first + Math.floor((fromMs - first) / step) * step;
    }
    while (due < toMs) {
      if (endDate !== null && karachiDateOf(due) > endDate) {
        break;
      }
      if (due >= fromMs && due >= first) {
        result.push(due);
      }
      due += step;
    }
    return result;
  }

  const sorted = [...times].sort();
  const fromDay = addDays(karachiDateOf(fromMs), -1);
  let day = fromDay > startDate ? fromDay : startDate;
  let lastDay = karachiDateOf(toMs);
  if (endDate !== null && endDate < lastDay) {
    lastDay = endDate;
  }
  while (day <= lastDay) {
    if (frequency !== 'weekly' || karachiWeekday(day) === weekday) {
      for (const time of sorted) {
        const due = localToUtcMs(day, time);
        if (due >= fromMs && due < toMs) {
          result.push(due);
        }
      }
    }
    day = addDays(day, 1);
  }
  return result;
}

export const statusFor = (logged: DoseState | null, dueMs: number, nowMs: number): DoseState => {
  if (logged === 'taken' || logged === 'skipped') {
    return logged;
  }
  return nowMs > dueMs + MISSED_AFTER_MS ? 'missed' : 'due';
};

export const dayRange = (dateString: string): { fromMs: number; toMs: number } => ({
  fromMs: localToUtcMs(dateString, '00:00'),
  toMs: localToUtcMs(addDays(dateString, 1), '00:00'),
});
