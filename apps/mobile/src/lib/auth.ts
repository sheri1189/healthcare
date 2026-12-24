import type { Session } from '@supabase/supabase-js';

import { getSupabase } from '@/lib/supabase';

export type CodeKind = 'signup' | 'recovery';

export const isCodeKind = (value: unknown): value is CodeKind =>
  value === 'signup' || value === 'recovery';

export class AuthNotConfiguredError extends Error {
  readonly code = 'not_configured';

  constructor() {
    super('Supabase is not configured');
    this.name = 'AuthNotConfiguredError';
  }
}

const client = () => {
  const supabase = getSupabase();
  if (!supabase) {
    throw new AuthNotConfiguredError();
  }
  return supabase;
};

export async function signUp(email: string, password: string): Promise<Session | null> {
  const { data, error } = await client().auth.signUp({ email, password });
  if (error) {
    throw error;
  }
  return data.session;
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await client().auth.signInWithPassword({ email, password });
  if (error) {
    throw error;
  }
}

export async function verifyCode(email: string, token: string, kind: CodeKind): Promise<void> {
  const { error } = await client().auth.verifyOtp({ email, token, type: kind });
  if (error) {
    throw error;
  }
}

export async function resendCode(email: string, kind: CodeKind): Promise<void> {
  if (kind === 'signup') {
    const { error } = await client().auth.resend({ type: 'signup', email });
    if (error) {
      throw error;
    }
    return;
  }
  await requestPasswordReset(email);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await client().auth.resetPasswordForEmail(email);
  if (error) {
    throw error;
  }
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await client().auth.updateUser({ password });
  if (error) {
    throw error;
  }
}
