import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { cancelAllReminders } from '@/features/medicines/reminders';
import { unregisterCaregiverPush } from '@/features/push/pushRegistration';
import { getLocalStore } from '@/features/medicines/store';
import { ApiError, apiRequest } from '@/lib/api';
import { readString, writeString } from '@/lib/storage';
import { getSupabase } from '@/lib/supabase';
import type { Language } from '@/i18n/languages';
import type { ThemePreference } from '@/stores/settings';
import { useSettings } from '@/stores/settings';

export type AccountStatus = 'loading' | 'signedOut' | 'needsOnboarding' | 'ready' | 'unreachable';

export type Me = {
  id: string;
  email: string | null;
  role: string;
  language: Language;
  theme: ThemePreference;
  status: string;
  age_confirmed_at: string | null;
  caregiver_alert_delay_minutes?: number;
};

const ME_CACHE_KEY = 'shifora.me';
const AGE_KEY = 'shifora.ageConfirmed';

export const readAgeConfirmed = (): boolean => readString(AGE_KEY) === 'yes';

export const writeAgeConfirmed = (): void => writeString(AGE_KEY, 'yes');

const readCachedMe = (userId: string): Me | null => {
  const raw = readString(ME_CACHE_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Me;
    return parsed.id === userId ? parsed : null;
  } catch {
    return null;
  }
};

const clearCachedMe = (): void => writeString(ME_CACHE_KEY, '');

type SessionState = {
  status: AccountStatus;
  session: Session | null;
  me: Me | null;
  pendingEmail: string | null;
  start: () => () => void;
  refreshMe: () => Promise<void>;
  completeOnboarding: (role?: string) => Promise<void>;
  signOut: () => Promise<void>;
  setPendingEmail: (email: string | null) => void;
  setMe: (me: Me) => void;
};

const wipeLocalCareData = async (): Promise<void> => {
  try {
    await getLocalStore().clearAll();
    await cancelAllReminders();
  } catch {
    return;
  }
};

export const useSession = create<SessionState>((set, get) => ({
  status: 'loading',
  session: null,
  me: null,
  pendingEmail: null,

  start: () => {
    const supabase = getSupabase();
    if (!supabase) {
      set({ status: 'signedOut', session: null, me: null });
      return () => undefined;
    }
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        clearCachedMe();
        set({ status: 'signedOut', session: null, me: null });
        return;
      }
      set({ session });
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        setTimeout(() => {
          void get().refreshMe();
        }, 0);
      }
    });
    return () => data.subscription.unsubscribe();
  },

  refreshMe: async () => {
    const session = get().session;
    if (!session) {
      return;
    }
    try {
      const me = await apiRequest<Me>('/me');
      writeString(ME_CACHE_KEY, JSON.stringify(me));
      set({ me, status: 'ready' });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404 && error.code === 'not_onboarded') {
        set({ me: null, status: 'needsOnboarding' });
        return;
      }
      if (error instanceof ApiError && error.status === 401) {
        await get().signOut();
        return;
      }
      const cached = readCachedMe(session.user.id);
      if (cached) {
        set({ me: cached, status: 'ready' });
        return;
      }
      set({ status: 'unreachable' });
    }
  },

  completeOnboarding: async (role = 'patient') => {
    const settings = useSettings.getState();
    const me = await apiRequest<Me>('/me/onboard', {
      method: 'POST',
      body: {
        age_confirmed: true,
        role,
        language: settings.language,
        theme: settings.themePreference,
      },
    });
    writeString(ME_CACHE_KEY, JSON.stringify(me));
    set({ me, status: 'ready' });
  },

  signOut: async () => {
    const supabase = getSupabase();
    await unregisterCaregiverPush();
    clearCachedMe();
    await wipeLocalCareData();
    set({ status: 'signedOut', session: null, me: null });
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        return;
      }
    }
  },

  setPendingEmail: (pendingEmail) => set({ pendingEmail }),
  setMe: (me) => {
    writeString(ME_CACHE_KEY, JSON.stringify(me));
    set({ me });
  },
}));
