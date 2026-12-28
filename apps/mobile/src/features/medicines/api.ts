import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError, apiRequest, isApiConfigured } from '@/lib/api';

import { parseCachedMedicines, replanReminders } from './engine';
import {
  prescriptionPageSchema,
  prescriptionSchema,
  type MedicinePayload,
  type Prescription,
} from './schema';
import { getLocalStore } from './store';

export const medicinesKey = (profileId: string | undefined) => ['medicines', profileId] as const;

export async function fetchPrescriptions(
  profileId: string,
  signal?: AbortSignal,
): Promise<Prescription[]> {
  const store = getLocalStore();
  try {
    const body = await apiRequest<unknown>(`/prescriptions?profile_id=${profileId}&limit=100`, {
      signal,
    });
    const items = prescriptionPageSchema.parse(body).items;
    await store.saveMedicines(profileId, JSON.stringify(items));
    return items;
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 0) {
      const cached = await store.loadMedicines(profileId);
      if (cached) {
        return parseCachedMedicines(cached);
      }
    }
    throw caught;
  }
}

export function useMedicines(profileId: string | undefined) {
  return useQuery<Prescription[]>({
    queryKey: medicinesKey(profileId),
    enabled: isApiConfigured() && Boolean(profileId),
    queryFn: ({ signal }) => fetchPrescriptions(profileId as string, signal),
  });
}

const refresh = async (profileId: string, client: ReturnType<typeof useQueryClient>) => {
  await client.invalidateQueries({ queryKey: medicinesKey(profileId) });
  await client.fetchQuery({
    queryKey: medicinesKey(profileId),
    queryFn: () => fetchPrescriptions(profileId),
    staleTime: 0,
  });
  await replanReminders();
};

export function useCreateMedicine(profileId: string) {
  const client = useQueryClient();
  return useMutation<Prescription, Error, MedicinePayload>({
    mutationFn: async (payload) =>
      prescriptionSchema.parse(
        await apiRequest<unknown>('/prescriptions', {
          method: 'POST',
          body: { profile_id: profileId, items: [payload] },
        }),
      ),
    onSuccess: () => refresh(profileId, client),
  });
}

export type UpdateInput = {
  prescriptionId: string;
  itemId: string;
  changes: Partial<MedicinePayload> & { active?: boolean };
};

export function useUpdateMedicine(profileId: string) {
  const client = useQueryClient();
  return useMutation<Prescription, Error, UpdateInput>({
    mutationFn: async ({ prescriptionId, itemId, changes }) =>
      prescriptionSchema.parse(
        await apiRequest<unknown>(`/prescriptions/${prescriptionId}/items/${itemId}`, {
          method: 'PATCH',
          body: changes,
        }),
      ),
    onSuccess: () => refresh(profileId, client),
  });
}

export function useDeleteMedicine(profileId: string) {
  const client = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (prescriptionId) => {
      await apiRequest<void>(`/prescriptions/${prescriptionId}`, { method: 'DELETE' });
    },
    onSuccess: () => refresh(profileId, client),
  });
}

export function useSubmitReview(profileId: string) {
  const client = useQueryClient();
  return useMutation<Prescription, Error, string>({
    mutationFn: async (prescriptionId) =>
      prescriptionSchema.parse(
        await apiRequest<unknown>(`/prescriptions/${prescriptionId}/submit-review`, {
          method: 'POST',
        }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: medicinesKey(profileId) }),
  });
}
