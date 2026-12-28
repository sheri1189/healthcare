import { useMutation } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';
import { useSession, type Me } from '@/stores/session';

const LONG_TIMEOUT_MS = 30000;

export function useExportData() {
  return useMutation<string, Error, void>({
    mutationFn: async () => {
      const data = await apiRequest<unknown>('/me/export', { timeoutMs: LONG_TIMEOUT_MS });
      return JSON.stringify(data, null, 2);
    },
  });
}

export function useDeleteAccount() {
  return useMutation<void, Error, void>({
    mutationFn: async () => {
      await apiRequest<void>('/me', { method: 'DELETE', timeoutMs: LONG_TIMEOUT_MS });
    },
  });
}

export function useUpdateCaregiverDelay() {
  const setMe = useSession((state) => state.setMe);
  return useMutation<Me, Error, number>({
    mutationFn: async (minutes) =>
      apiRequest<Me>('/me', {
        method: 'PATCH',
        body: { caregiver_alert_delay_minutes: minutes },
      }),
    onSuccess: (me) => setMe(me),
  });
}
