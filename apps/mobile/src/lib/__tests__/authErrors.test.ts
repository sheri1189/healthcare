import { authErrorKey, isEmailNotConfirmed } from '../authErrors';

describe('authErrorKey', () => {
  it('maps known Supabase codes', () => {
    expect(authErrorKey({ code: 'invalid_credentials' })).toBe('auth.errors.invalidCredentials');
    expect(authErrorKey({ code: 'user_already_exists' })).toBe('auth.errors.userExists');
    expect(authErrorKey({ code: 'otp_expired' })).toBe('auth.errors.codeExpired');
    expect(authErrorKey({ code: 'over_email_send_rate_limit' })).toBe('auth.errors.rateLimited');
    expect(authErrorKey({ code: 'not_configured' })).toBe('auth.errors.notConfigured');
  });

  it('detects network failures and rate limits by shape', () => {
    expect(authErrorKey({ name: 'AuthRetryableFetchError', status: 0 })).toBe('auth.errors.network');
    expect(authErrorKey({ status: 429 })).toBe('auth.errors.rateLimited');
  });

  it('falls back to a generic message', () => {
    expect(authErrorKey(new Error('boom'))).toBe('auth.errors.generic');
    expect(authErrorKey(null)).toBe('auth.errors.generic');
  });

  it('spots unconfirmed emails', () => {
    expect(isEmailNotConfirmed({ code: 'email_not_confirmed' })).toBe(true);
    expect(isEmailNotConfirmed({ code: 'invalid_credentials' })).toBe(false);
  });
});
