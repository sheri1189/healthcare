const KEYS: Record<string, string> = {
  invalid_credentials: 'auth.errors.invalidCredentials',
  email_not_confirmed: 'auth.errors.emailNotConfirmed',
  user_already_exists: 'auth.errors.userExists',
  email_exists: 'auth.errors.userExists',
  otp_expired: 'auth.errors.codeExpired',
  weak_password: 'auth.errors.passwordWeak',
  same_password: 'auth.errors.passwordSame',
  over_request_rate_limit: 'auth.errors.rateLimited',
  over_email_send_rate_limit: 'auth.errors.rateLimited',
  signup_disabled: 'auth.errors.signupDisabled',
  not_configured: 'auth.errors.notConfigured',
};

const readField = (error: unknown, field: string): unknown =>
  error && typeof error === 'object' ? (error as Record<string, unknown>)[field] : undefined;

export const authErrorKey = (error: unknown): string => {
  const code = readField(error, 'code');
  if (typeof code === 'string' && KEYS[code]) {
    return KEYS[code];
  }
  const name = readField(error, 'name');
  const status = readField(error, 'status');
  if (name === 'AuthRetryableFetchError' || status === 0) {
    return 'auth.errors.network';
  }
  if (status === 429) {
    return 'auth.errors.rateLimited';
  }
  return 'auth.errors.generic';
};

export const isEmailNotConfirmed = (error: unknown): boolean =>
  readField(error, 'code') === 'email_not_confirmed';
