import { DAY_MS, localToUtcMs } from '../dosePlan';
import type { LocalDoseLog } from '../localStore';
import { MAX_REMINDERS, planReminders, reminderIdFor } from '../reminders';

import { entryOf } from '@/test/medicineFixtures';

const now = localToUtcMs('2026-03-10', '07:00');

describe('planReminders', () => {
  it('plans a rolling seven day window', () => {
    const planned = planReminders([entryOf({ times: ['08:00'], frequency: 'once_daily' })], [], now);
    expect(planned).toHaveLength(7);
    expect(planned[0].atMs).toBe(localToUtcMs('2026-03-10', '08:00'));
    expect(planned[6].atMs).toBeLessThan(now + 7 * DAY_MS);
    expect(planned[0].id).toBe(reminderIdFor(planned[0].atMs));
  });

  it('caps the number of reminders', () => {
    const entries = [
      entryOf({
        frequency: 'every_n_hours',
        times: ['00:00'],
        intervalHours: 1,
        startDate: '2026-03-10',
      }),
    ];
    const planned = planReminders(entries, [], now);
    expect(planned).toHaveLength(MAX_REMINDERS);
    for (let index = 1; index < planned.length; index += 1) {
      expect(planned[index].atMs).toBeGreaterThan(planned[index - 1].atMs);
    }
  });

  it('skips doses that are already logged', () => {
    const due = localToUtcMs('2026-03-10', '08:00');
    const logs: LocalDoseLog[] = [
      { clientId: 'c1', scheduleId: 's1', dueMs: due, status: 'taken', actedMs: due, synced: false },
    ];
    const planned = planReminders([entryOf({ times: ['08:00'], frequency: 'once_daily' })], logs, now);
    expect(planned.some((item) => item.atMs === due)).toBe(false);
    expect(planned).toHaveLength(6);
  });

  it('creates nothing for as needed or stopped medicines', () => {
    expect(planReminders([entryOf({ frequency: 'as_needed', times: [] })], [], now)).toEqual([]);
    expect(planReminders([entryOf({ active: false })], [], now)).toEqual([]);
  });

  it('merges medicines due at the same time into one reminder', () => {
    const entries = [
      entryOf({ scheduleId: 'a', times: ['08:00'], frequency: 'once_daily' }),
      entryOf({ scheduleId: 'b', times: ['08:00'], frequency: 'once_daily' }),
    ];
    expect(planReminders(entries, [], now)).toHaveLength(7);
  });

  it('never plans doses in the past', () => {
    const late = localToUtcMs('2026-03-10', '21:00');
    const planned = planReminders([entryOf()], [], late);
    expect(planned.every((item) => item.atMs >= late)).toBe(true);
  });
});
