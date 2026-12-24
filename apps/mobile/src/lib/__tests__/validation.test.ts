import { codeSchema, forgotSchema, loginSchema, registerSchema, resetSchema } from '../validation';

const messages = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map((issue) => issue.message) ?? [];

describe('auth validation', () => {
  it('accepts a valid registration', () => {
    const result = registerSchema.safeParse({
      email: ' person@example.com ',
      password: 'longenough1',
      confirmPassword: 'longenough1',
    });
    expect(result.success).toBe(true);
    expect(result.data?.email).toBe('person@example.com');
  });

  it('rejects short passwords, mismatches and bad emails with translation keys', () => {
    expect(
      messages(registerSchema.safeParse({ email: 'x', password: 'short', confirmPassword: 'other' })),
    ).toEqual(expect.arrayContaining(['auth.errors.emailInvalid', 'auth.errors.passwordShort']));
    expect(
      messages(
        registerSchema.safeParse({
          email: 'a@b.co',
          password: 'longenough1',
          confirmPassword: 'different11',
        }),
      ),
    ).toEqual(['auth.errors.passwordMismatch']);
  });

  it('requires an email and password to log in', () => {
    expect(messages(loginSchema.safeParse({ email: '', password: '' }))).toEqual(
      expect.arrayContaining(['auth.errors.emailRequired', 'auth.errors.passwordRequired']),
    );
  });

  it('accepts only six digit codes', () => {
    expect(codeSchema.safeParse({ code: '123456' }).success).toBe(true);
    expect(codeSchema.safeParse({ code: '12345' }).success).toBe(false);
    expect(codeSchema.safeParse({ code: '12345a' }).success).toBe(false);
  });

  it('validates forgot and reset forms', () => {
    expect(forgotSchema.safeParse({ email: 'a@b.co' }).success).toBe(true);
    expect(forgotSchema.safeParse({ email: '' }).success).toBe(false);
    expect(
      resetSchema.safeParse({ password: 'longenough1', confirmPassword: 'longenough1' }).success,
    ).toBe(true);
    expect(resetSchema.safeParse({ password: 'longenough1', confirmPassword: 'x' }).success).toBe(
      false,
    );
  });
});
