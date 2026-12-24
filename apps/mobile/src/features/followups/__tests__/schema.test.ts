import { dueFollowups, followupNotifyMs, planFollowupReminders, type Followup } from '../schema';

const make = (overrides: Partial<Followup>): Followup => ({
  id: 'f1',
  profile_id: 'p1',
  prescription_id: 'r1',
  day_number: 3,
  due_on: '2026-02-10',
  due: false,
  answer: null,
  answered_at: null,
  medicine_names: ['Examplefen'],
  contact_doctor: false,
  ...overrides,
});

describe('followup planning', () => {
  it('notifies at 09:00 Karachi on the due date', () => {
    expect(followupNotifyMs('2026-02-10')).toBe(Date.UTC(2026, 1, 10, 4, 0, 0));
  });

  it('plans only unanswered future check-ins in time order', () => {
    const now = Date.UTC(2026, 1, 8);
    const planned = planFollowupReminders(
      [
        make({ id: 'late', due_on: '2026-02-20' }),
        make({ id: 'soon', due_on: '2026-02-10' }),
        make({ id: 'past', due_on: '2026-02-01' }),
        make({ id: 'done', due_on: '2026-02-12', answered_at: '2026-02-12T05:00:00Z' }),
      ],
      now,
    );
    expect(planned.map((item) => item.id)).toEqual(['followup:soon', 'followup:late']);
  });

  it('keeps only due unanswered check-ins for the home card', () => {
    const list = [
      make({ id: 'a', due: true }),
      make({ id: 'b', due: false }),
      make({ id: 'c', due: true, answered_at: '2026-02-12T05:00:00Z' }),
    ];
    expect(dueFollowups(list).map((item) => item.id)).toEqual(['a']);
  });
});
