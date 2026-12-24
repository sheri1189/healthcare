import { formatCode, unseenAlerts, type CaregiverAlert } from '../schema';

const alert = (overrides: Partial<CaregiverAlert>): CaregiverAlert => ({
  id: 'a1',
  profile_id: 'p1',
  profile_name: 'Parent',
  medicine_name: 'Examplefen',
  due_at: '2026-02-10T04:00:00Z',
  kind: 'missed',
  resolved: false,
  seen: false,
  created_at: '2026-02-10T05:00:00Z',
  ...overrides,
});

describe('formatCode', () => {
  it('splits the code in two halves', () => {
    expect(formatCode('ABCDE23456')).toBe('ABCDE-23456');
  });
});

describe('unseenAlerts', () => {
  it('keeps only unseen and unresolved alerts', () => {
    const list = [
      alert({ id: 'a' }),
      alert({ id: 'b', seen: true }),
      alert({ id: 'c', resolved: true }),
    ];
    expect(unseenAlerts(list).map((item) => item.id)).toEqual(['a']);
  });
});
