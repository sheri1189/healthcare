import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest, isApiConfigured } from '@/lib/api';

import {
  analyticsSchema,
  vitalPageSchema,
  vitalSchema,
  type PatientAnalytics,
  type Vital,
  type VitalPayload,
  type VitalType,
} from './schema';

export type TrendRange = 7 | 30 | 90;

export const vitalsKey = (profileId: string | undefined, type?: VitalType) =>
  ['vitals', profileId, type ?? 'all'] as const;
export const analyticsKey = (profileId: string | undefined, days: TrendRange) =>
  ['analytics', profileId, days] as const;

const isoDay = (date: Date): string => {
  const karachi = new Date(date.getTime() + 5 * 3600 * 1000);
  return karachi.toISOString().slice(0, 10);
};

export const rangeStart = (days: TrendRange, now: number): string =>
  isoDay(new Date(now - (days - 1) * 86400000));

export function useVitals(
  profileId: string | undefined,
  type: VitalType | undefined,
  days: TrendRange,
  now: number,
) {
  return useQuery<Vital[]>({
    queryKey: [...vitalsKey(profileId, type), days],
    enabled: isApiConfigured() && Boolean(profileId),
    queryFn: async ({ signal }) => {
      const query = new URLSearchParams({
        profile_id: profileId as string,
        from_date: rangeStart(days, now),
        limit: '500',
      });
      if (type) {
        query.set('type', type);
      }
      const body = await apiRequest<unknown>(`/vitals?${query.toString()}`, { signal });
      return vitalPageSchema.parse(body).items;
    },
  });
}

export function usePatientAnalytics(profileId: string | undefined, days: TrendRange) {
  return useQuery<PatientAnalytics>({
    queryKey: analyticsKey(profileId, days),
    enabled: isApiConfigured() && Boolean(profileId),
    queryFn: async ({ signal }) =>
      analyticsSchema.parse(
        await apiRequest<unknown>(`/analytics/patient?profile_id=${profileId}&days=${days}`, {
          signal,
        }),
      ),
  });
}

export function useCreateVital(profileId: string) {
  const client = useQueryClient();
  return useMutation<Vital, Error, VitalPayload>({
    mutationFn: async (payload) =>
      vitalSchema.parse(
        await apiRequest<unknown>('/vitals', {
          method: 'POST',
          body: { profile_id: profileId, ...payload },
        }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: ['vitals', profileId] }),
  });
}

export function useDeleteVital(profileId: string) {
  const client = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiRequest<unknown>(`/vitals/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['vitals', profileId] }),
  });
}
