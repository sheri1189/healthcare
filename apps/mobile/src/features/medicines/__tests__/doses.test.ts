import { localToUtcMs } from '../dosePlan';
import type { LocalDoseLog } from '../localStore';
import { buildDoses } from '../useTodayDoses';

import { entryOf } from '@/test/medicineFixtures';

const from = localToUtcMs('2026-03-10', '00:00');
const to = localToUtcMs('2026-03-11', '00:00');

describe('buildDoses', () => {
  it('lists the doses of the day with statuses', () => {
    const morning = localToUtcMs('2026-03-10', '08:00');
    const logs: LocalDoseLog[] = [
      { clientId: 'a', scheduleId: 's1', dueMs: morning, status: 'taken', actedMs: morning, synced: false },
    ];
    const now = localToUtcMs('2026-03-10', '23:00');
    const doses = buildDoses([entryOf()], logs, from, to, now);
    expect(doses.map((dose) => dose.status)).toEqual(['taken', 'missed']);
    expect(doses[0].synced).toBe(false);
    expect(doses[1].synced).toBe(true);
  });

  it('marks a dose due until two hours have passed', () => {
    const now = localToUtcMs('2026-03-10', '09:30');
    const doses = buildDoses([entryOf()], [], from, to, now);
    expect(doses[0].status).toBe('due');
    expect(doses[1].status).toBe('due');
    const later = localToUtcMs('2026-03-10', '10:01');
    expect(buildDoses([entryOf()], [], from, to, later)[0].status).toBe('missed');
  });

  it('ignores stopped and as needed medicines', () => {
    expect(buildDoses([entryOf({ active: false })], [], from, to, from)).toEqual([]);
    expect(buildDoses([entryOf({ frequency: 'as_needed', times: [] })], [], from, to, from)).toEqual([]);
  });
});
