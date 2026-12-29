import { useEffect, useRef } from 'react';

import { useConsents } from '@/features/consents/api';
import { useSession } from '@/stores/session';

import { registerCaregiverPush, storedPushToken, unregisterCaregiverPush } from './pushRegistration';

export function PushRegistrationSync() {
  const status = useSession((state) => state.status);
  const consents = useConsents();
  const attemptedFor = useRef<string | null>(null);

  const consentGranted = Boolean(
    consents.data?.some((item) => item.type === 'caregiver_alerts' && item.profile_id === null),
  );
  const consentsReady = consents.data !== undefined;

  useEffect(() => {
    if (status !== 'ready' || !consentsReady) {
      return;
    }
    if (!consentGranted) {
      attemptedFor.current = null;
      if (storedPushToken()) {
        void unregisterCaregiverPush();
      }
      return;
    }
    if (attemptedFor.current === 'granted') {
      return;
    }
    attemptedFor.current = 'granted';
    void registerCaregiverPush(true);
  }, [status, consentsReady, consentGranted]);

  return null;
}
