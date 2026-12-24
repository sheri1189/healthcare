import { initialsOf } from '../Avatar';
import { clampProgress } from '../ProgressRing';

describe('initialsOf', () => {
  it('uses first and last initial', () => {
    expect(initialsOf('Amna Bibi Khan')).toBe('AK');
  });

  it('handles a single name', () => {
    expect(initialsOf('Zara')).toBe('Z');
  });

  it('handles empty names', () => {
    expect(initialsOf('   ')).toBe('?');
  });
});

describe('clampProgress', () => {
  it('keeps values between 0 and 1', () => {
    expect(clampProgress(-1)).toBe(0);
    expect(clampProgress(0.4)).toBe(0.4);
    expect(clampProgress(3)).toBe(1);
    expect(clampProgress(Number.NaN)).toBe(0);
  });
});
