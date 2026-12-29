import {
  ADULT_TEETH,
  CHILD_TEETH,
  isValidTooth,
  liveTokenReducer,
  patientOptions,
  planTotals,
  professionalGate,
  queuePosition,
  validateBooking,
  type QueueToday,
} from '../schema';

const today: QueueToday = {
  current_number: 4,
  waiting: [5, 6, 7, 8, 9],
  tokens: [],
  average_visit_minutes: 10,
};

describe('queue position', () => {
  it('counts ahead and estimates wait', () => {
    expect(queuePosition(today, 8)).toEqual({
      ahead: 3,
      estimatedWaitMinutes: 30,
      yourTurn: false,
      soon: true,
    });
  });
  it('detects your turn', () => {
    expect(queuePosition(today, 4).yourTurn).toBe(true);
    expect(queuePosition(today, 4).estimatedWaitMinutes).toBe(0);
  });
  it('handles missing data', () => {
    expect(queuePosition(undefined, 8).ahead).toBe(0);
    expect(queuePosition(today, null).soon).toBe(false);
  });
});

describe('live token reducer', () => {
  it('applies broadcast and ignores stale events', () => {
    const first = liveTokenReducer(
      { currentNumber: null, waiting: [], lastEventAt: null },
      { type: 'broadcast', currentNumber: 5, waiting: [6, 7], at: 100 },
    );
    expect(first.currentNumber).toBe(5);
    const stale = liveTokenReducer(first, { type: 'broadcast', currentNumber: 4, at: 50 });
    expect(stale.currentNumber).toBe(5);
    const next = liveTokenReducer(first, { type: 'snapshot', currentNumber: 6, waiting: [7], at: 200 });
    expect(next.waiting).toEqual([7]);
  });
});

describe('FDI teeth', () => {
  it('has 32 adult and 20 child teeth, unique', () => {
    expect(ADULT_TEETH).toHaveLength(32);
    expect(new Set(ADULT_TEETH).size).toBe(32);
    expect(CHILD_TEETH).toHaveLength(20);
    expect(new Set(CHILD_TEETH).size).toBe(20);
  });
  it('validates quadrants', () => {
    expect(isValidTooth(11, false)).toBe(true);
    expect(isValidTooth(51, true)).toBe(true);
    expect(isValidTooth(51, false)).toBe(false);
    expect(isValidTooth(19, false)).toBe(false);
  });
});

describe('booking validation', () => {
  const now = new Date('2026-12-29T10:00:00');
  const base = { profileId: 'p1', professionalId: null, date: '2026-12-30', time: '09:30', reason: '' };
  it('accepts a future booking', () => {
    expect(validateBooking(base, now)).toBeNull();
  });
  it('rejects missing profile, bad formats and past time', () => {
    expect(validateBooking({ ...base, profileId: null }, now)).toBe('profileRequired');
    expect(validateBooking({ ...base, date: '30/12/2026' }, now)).toBe('dateInvalid');
    expect(validateBooking({ ...base, time: '25:00' }, now)).toBe('timeInvalid');
    expect(validateBooking({ ...base, date: '2026-12-29', time: '09:00' }, now)).toBe('pastTime');
  });
});

describe('professional gate and plan totals', () => {
  it('gates by status', () => {
    expect(professionalGate(null)).toBe('none');
    expect(
      professionalGate({ id: '1', type: 'dentist', registration_number: 'R', council: 'C', status: 'pending' }),
    ).toBe('pending');
    expect(
      professionalGate({ id: '1', type: 'doctor', registration_number: 'R', council: 'C', status: 'verified' }),
    ).toBe('verified');
  });
  it('totals sittings and cost', () => {
    expect(
      planTotals([
        { procedure: 'a', sittings: 2, estimated_cost: 100 },
        { procedure: 'b', sittings: 1, estimated_cost: 50 },
      ]),
    ).toEqual({ sittings: 3, cost: 150 });
  });
});

describe('patient picker options', () => {
  it('dedupes by profile keeping the latest appointment and skips missing profiles', () => {
    const options = patientOptions([
      { id: 'a1', clinic_id: 'c1', profile_id: 'p1', starts_at: '2026-12-28T09:00:00Z', status: 'booked', patient_name: 'Old Name' },
      { id: 'a2', clinic_id: 'c1', profile_id: 'p2', starts_at: '2026-12-29T10:00:00Z', status: 'booked', reason: 'Checkup' },
      { id: 'a3', clinic_id: 'c1', profile_id: 'p1', starts_at: '2026-12-30T09:00:00Z', status: 'booked', patient_name: 'New Name' },
      { id: 'a4', clinic_id: 'c1', starts_at: '2026-12-31T09:00:00Z', status: 'booked' },
    ]);
    expect(options).toEqual([
      { profileId: 'p1', patientName: 'New Name', startsAt: '2026-12-30T09:00:00Z', reason: null },
      { profileId: 'p2', patientName: null, startsAt: '2026-12-29T10:00:00Z', reason: 'Checkup' },
    ]);
  });
  it('returns nothing without appointments', () => {
    expect(patientOptions([])).toEqual([]);
  });
});
