import { isAnonymizedRef, matchActions, quotaProgress, quotaRemaining } from '../schema';

describe('student logic', () => {
  it('calculates quota ring progress and remaining', () => {
    const item = { department: 'Operative', required_count: 10, done_count: 4 };
    expect(quotaProgress(item as never)).toBe(0.4);
    expect(quotaRemaining(item as never)).toBe(6);
    expect(quotaProgress({ department: 'X', required_count: 0, done_count: 3 } as never)).toBe(0);
    expect(quotaProgress({ department: 'X', required_count: 5, done_count: 9 } as never)).toBe(1);
  });

  it('rejects patient names and phone-like references', () => {
    expect(isAnonymizedRef('CASE-1042')).toBe(true);
    expect(isAnonymizedRef('Ahmed Khan')).toBe(false);
    expect(isAnonymizedRef('03001234567')).toBe(false);
    expect(isAnonymizedRef('ab')).toBe(false);
  });

  it('gates match actions by state and side', () => {
    expect(matchActions('requested', 'student')).toEqual(['accept', 'cancel']);
    expect(matchActions('requested', 'patient')).toEqual(['cancel']);
    expect(matchActions('accepted', 'patient')).toEqual(['confirm', 'cancel']);
    expect(matchActions('confirmed', 'student')).toEqual([]);
    expect(matchActions('cancelled', 'patient')).toEqual([]);
  });
});
