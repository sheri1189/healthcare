const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const TOKEN_KEY = "shifora-admin-token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
  else window.sessionStorage.removeItem(TOKEN_KEY);
}

export async function login(email: string, password: string): Promise<string> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local");
  }
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify({ email, password }),
  });
  const data = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    error_description?: string;
    msg?: string;
  };
  if (!response.ok || !data.access_token) {
    throw new Error(data.error_description ?? data.msg ?? "Login failed");
  }
  setToken(data.access_token);
  return data.access_token;
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });
  const data = (await response.json().catch(() => ({}))) as T & { message?: string; code?: string };
  if (!response.ok) {
    throw new Error(data.message ?? data.code ?? `Request failed (${response.status})`);
  }
  return data;
}

export type Me = { id: string; email: string | null; role: string; status: string };
export type Professional = {
  id: string;
  user_id: string;
  type: string;
  registration_no: string;
  council: string;
  status: string;
  created_at: string;
};
export type Overview = Record<string, number>;
export type AlertReport = {
  id: string;
  product: string;
  batch: string;
  city: string | null;
  note: string | null;
  status: string;
  created_at: string;
};
export type AidProgram = {
  id: string;
  name: string;
  city: string | null;
  eligibility: string;
  documents: string;
  contact: string;
  source_url: string;
  verified_on: string;
};

export type Medicine = {
  id: string;
  brand_name: string;
  salt: string;
  strength: string | null;
  form: string | null;
  source: string;
  source_name: string | null;
  verified_on: string | null;
};
export type DonorReport = {
  id: string;
  donor_user_id: string;
  reporter_user_id: string;
  reason: string;
  status: string;
  created_at: string;
};

export type College = { id: string; name: string; city: string | null; verified: boolean };
export type Quota = {
  id: string;
  college_id: string;
  year: number;
  department: string;
  procedure: string;
  required_count: number;
};
