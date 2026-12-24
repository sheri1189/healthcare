import { useMutation } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';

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
