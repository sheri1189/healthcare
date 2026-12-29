import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest, isApiConfigured } from '@/lib/api';

import {
  accessSchema,
  alertSchema,
  inviteSchema,
  sharedProfileSchema,
  type Access,
  type CaregiverAlert,
  type AccessScope,
  type Invite,
  type SharedProfile,
} from './schema';

export const ALERT_POLL_MS = 60_000;

export const accessKey = (profileId: string | undefined) => ['access', profileId] as const;
export const SHARED_KEY = ['shared-profiles'] as const;
export const ALERTS_KEY = ['caregiver-alerts'] as const;

export function useAccessList(profileId: string | undefined) {
  return useQuery<Access[]>({
    queryKey: accessKey(profileId),
    enabled: isApiConfigured() && Boolean(profileId),
    queryFn: async ({ signal }) =>
      accessSchema.array().parse(await apiRequest<unknown>(`/profiles/${profileId}/access`, { signal })),
  });
}

export function useCreateInvite(profileId: string) {
  const client = useQueryClient();
  return useMutation<Invite, Error, { days: number | null; scope: AccessScope }>({
    mutationFn: async ({ days, scope }) =>
      inviteSchema.parse(
        await apiRequest<unknown>(`/profiles/${profileId}/access`, {
          method: 'POST',
          body: { expires_in_days: days, scope },
        }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: accessKey(profileId) }),
  });
}

export function useRevokeAccess(profileId: string) {
  const client = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (accessId) => {
      await apiRequest<void>(`/profiles/${profileId}/access/${accessId}`, { method: 'DELETE' });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: accessKey(profileId) }),
  });
}

export function useSharedProfiles() {
  return useQuery<SharedProfile[]>({
    queryKey: SHARED_KEY,
    enabled: isApiConfigured(),
    queryFn: async ({ signal }) =>
      sharedProfileSchema.array().parse(await apiRequest<unknown>('/access/shared', { signal })),
  });
}

export function useAcceptInvite() {
  const client = useQueryClient();
  return useMutation<SharedProfile, Error, string>({
    mutationFn: async (code) =>
      sharedProfileSchema.parse(
        await apiRequest<unknown>('/access/accept', { method: 'POST', body: { code } }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: SHARED_KEY }),
  });
}

export function useLeaveShared() {
  const client = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (accessId) => {
      await apiRequest<void>(`/access/shared/${accessId}`, { method: 'DELETE' });
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: SHARED_KEY });
      await client.invalidateQueries({ queryKey: ALERTS_KEY });
    },
  });
}

export function useCaregiverAlerts(enabled: boolean = true) {
  return useQuery<CaregiverAlert[]>({
    queryKey: ALERTS_KEY,
    enabled: isApiConfigured() && enabled,
    refetchInterval: ALERT_POLL_MS,
    queryFn: async ({ signal }) =>
      alertSchema.array().parse(await apiRequest<unknown>('/caregiver/alerts', { signal })),
  });
}

export function useMarkAlertsSeen() {
  const client = useQueryClient();
  return useMutation<void, Error, void>({
    mutationFn: async () => {
      await apiRequest<void>('/caregiver/alerts/seen', { method: 'POST' });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ALERTS_KEY }),
  });
}
