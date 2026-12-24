import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest, isApiConfigured } from '@/lib/api';

import { consentPageSchema, consentSchema, type Consent, type ConsentType } from './schema';

export const CONSENTS_KEY = ['consents'] as const;

export function useConsents() {
  return useQuery<Consent[]>({
    queryKey: CONSENTS_KEY,
    enabled: isApiConfigured(),
    queryFn: async ({ signal }) => {
      const body = await apiRequest<unknown>('/consents?limit=100', { signal });
      return consentPageSchema.parse(body).items;
    },
  });
}

export function useGrantConsent() {
  const client = useQueryClient();
  return useMutation<Consent, Error, ConsentType>({
    mutationFn: async (type) =>
      consentSchema.parse(await apiRequest<unknown>('/consents', { method: 'POST', body: { type } })),
    onSuccess: () => client.invalidateQueries({ queryKey: CONSENTS_KEY }),
  });
}

export function useRevokeConsent() {
  const client = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiRequest<void>(`/consents/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: CONSENTS_KEY }),
  });
}
