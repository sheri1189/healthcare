import {
  availabilityFrom,
  canEnableBiometric,
  outcomeFromResult,
  shouldLock,
} from '../biometric';

describe('shouldLock', () => {
  const base = { enabled: true, signedIn: true, pathname: '/', unlockedForSession: false };

  it('locks when enabled and signed in', () => {
    expect(shouldLock(base)).toBe(true);
  });

  it('does not lock when disabled or signed out or already unlocked', () => {
    expect(shouldLock({ ...base, enabled: false })).toBe(false);
    expect(shouldLock({ ...base, signedIn: false })).toBe(false);
    expect(shouldLock({ ...base, unlockedForSession: true })).toBe(false);
  });

  it('never blocks the emergency screen', () => {
    expect(shouldLock({ ...base, pathname: '/emergency' })).toBe(false);
    expect(shouldLock({ ...base, pathname: '/emergency-card' })).toBe(false);
  });
});

describe('toggle availability', () => {
  it('requires hardware and enrollment', () => {
    expect(availabilityFrom(false, false)).toBe('no_hardware');
    expect(availabilityFrom(true, false)).toBe('not_enrolled');
    expect(availabilityFrom(true, true)).toBe('available');
    expect(canEnableBiometric('available')).toBe(true);
    expect(canEnableBiometric('not_enrolled')).toBe(false);
    expect(canEnableBiometric('unavailable')).toBe(false);
  });
});

describe('unlock outcome', () => {
  it('maps success, cancel, unavailable and failure', () => {
    expect(outcomeFromResult({ success: true })).toBe('unlocked');
    expect(outcomeFromResult({ success: false, error: 'user_cancel' })).toBe('cancelled');
    expect(outcomeFromResult({ success: false, error: 'not_enrolled' })).toBe('unavailable');
    expect(outcomeFromResult({ success: false, error: 'passcode_not_set' })).toBe('unavailable');
    expect(outcomeFromResult({ success: false, error: 'authentication_failed' })).toBe('failed');
  });
});
