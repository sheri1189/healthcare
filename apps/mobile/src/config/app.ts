export const APP_NAME = 'Shifora';
export const APP_TAGLINE = 'Care that continues after the clinic.';
export const API_PREFIX = '/api/v1';

const stripTrailingSlash = (value: string | undefined): string => (value ?? '').trim().replace(/\/+$/, '');

export const API_BASE_URL = stripTrailingSlash(process.env.EXPO_PUBLIC_API_URL);
export const SUPABASE_URL = stripTrailingSlash(process.env.EXPO_PUBLIC_SUPABASE_URL);
export const SUPABASE_PUBLISHABLE_KEY = (process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '').trim();

export const EMERGENCY_NUMBERS = { rescue: '1122', edhi: '115' } as const;
