import { passwordStrength } from '../passwordStrength';

describe('passwordStrength', () => {
  it('scores empty and short passwords low', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('abc12')).toBe(1);
  });

  it('scores by length and variety', () => {
    expect(passwordStrength('abcdefgh')).toBe(2);
    expect(passwordStrength('Abcdefgh1')).toBe(3);
    expect(passwordStrength('Abcdefgh1!')).toBe(4);
    expect(passwordStrength('abcdefghijkl')).toBe(2);
  });
});
