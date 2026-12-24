export type StrengthLevel = 0 | 1 | 2 | 3 | 4;

const MIN_LENGTH = 8;
const STRONG_LENGTH = 12;

export const passwordStrength = (password: string): StrengthLevel => {
  if (password.length === 0) {
    return 0;
  }
  if (password.length < MIN_LENGTH) {
    return 1;
  }
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) =>
    pattern.test(password),
  ).length;
  const long = password.length >= STRONG_LENGTH;
  const score = classes + (long ? 1 : 0);
  if (score <= 2) {
    return 2;
  }
  if (score === 3) {
    return 3;
  }
  return 4;
};

export const STRENGTH_KEYS = ['', 'weak', 'fair', 'good', 'strong'] as const;
