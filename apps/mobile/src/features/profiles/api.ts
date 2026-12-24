import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest, isApiConfigured } from '@/lib/api';

import {
  profilePageSchema,
  profileSchema,
  type Profile,
  type ProfilePayload,
} from './schema';

export const PROFILES_KEY = ['profiles'] as const;

export function useProfiles() {
  return useQuery<Profile[]>({
    queryKey: PROFILES_KEY,
    enabled: isApiConfigured(),
    queryFn: async ({ signal }) => {
      const body = await apiRequest<unknown>('/profiles?limit=100', { signal });
      return profilePageSchema.parse(body).items;
    },
  });
}

export function useSaveProfile(id: string | undefined) {
  const client = useQueryClient();
  return useMutation<Profile, Error, ProfilePayload>({
    mutationFn: async (payload) => {
      const body = id
        ? await apiRequest<unknown>(`/profiles/${id}`, { method: 'PATCH', body: payload })
        : await apiRequest<unknown>('/profiles', { method: 'POST', body: payload });
      return profileSchema.parse(body);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: PROFILES_KEY }),
  });
}

export function useDeleteProfile() {
  const client = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiRequest<void>(`/profiles/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: PROFILES_KEY }),
  });
}
