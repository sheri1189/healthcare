import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api';

import {
  aidProgramSchema,
  bloodRequestSchema,
  donorSchema,
  drugAlertSchema,
  listOf,
  pharmacistAnalyticsSchema,
  pharmacistQueueItemSchema,
  type AidProgram,
  type BloodRequest,
  type Donor,
  type DrugAlert,
  type PharmacistAnalytics,
  type PharmacistQueueItem,
  type ReviewChange,
  type ReviewDecision,
} from './schema';
import { buildReviewPayload } from './schema';

const get = async <T>(path: string, parse: (value: unknown) => T): Promise<T> =>
  parse(await apiRequest<unknown>(path));

export function usePharmacistQueue() {
  return useQuery<PharmacistQueueItem[]>({
    queryKey: ['pharmacist', 'queue'],
    queryFn: () => get('/pharmacist/queue', (v) => listOf(pharmacistQueueItemSchema).parse(v)),
  });
}

export function usePharmacistHistory() {
  return useQuery<PharmacistQueueItem[]>({
    queryKey: ['pharmacist', 'history'],
    queryFn: () => get('/pharmacist/history', (v) => listOf(pharmacistQueueItemSchema).parse(v)),
  });
}

export function usePharmacistAnalytics() {
  return useQuery<PharmacistAnalytics>({
    queryKey: ['pharmacist', 'analytics'],
    queryFn: () => get('/analytics/pharmacist', (v) => pharmacistAnalyticsSchema.parse(v)),
  });
}

export function useClaimReview() {
  const client = useQueryClient();
  return useMutation<unknown, Error, string>({
    mutationFn: async (prescriptionId) =>
      apiRequest<unknown>(`/pharmacist/queue/${prescriptionId}/claim`, { method: 'POST' }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['pharmacist'] }),
  });
}

export function useSubmitReview() {
  const client = useQueryClient();
  return useMutation<unknown, Error, { prescriptionId: string; decision: ReviewDecision; changes: ReviewChange[]; note: string }>({
    mutationFn: async ({ prescriptionId, decision, changes, note }) =>
      apiRequest<unknown>('/pharmacist/reviews', {
        method: 'POST',
        body: buildReviewPayload(prescriptionId, decision, changes, note),
      }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['pharmacist'] }),
  });
}

export function useAlertSearch(product: string, batch: string, enabled: boolean) {
  const params = new URLSearchParams();
  if (product.trim()) params.set('product', product.trim());
  if (batch.trim()) params.set('batch', batch.trim());
  return useQuery<DrugAlert[]>({
    queryKey: ['alerts', product.trim(), batch.trim()],
    enabled,
    queryFn: () => get(`/alerts?${params.toString()}`, (v) => listOf(drugAlertSchema).parse(v)),
  });
}

export function useReportAlert() {
  return useMutation<unknown, Error, { product: string; batch: string; city: string; note: string }>({
    mutationFn: async (body) => apiRequest<unknown>('/alerts/reports', { method: 'POST', body }),
  });
}

export function useMyDonor() {
  return useQuery<Donor | null>({
    queryKey: ['donors', 'me'],
    queryFn: async () => {
      try {
        return donorSchema.parse(await apiRequest<unknown>('/donors/me'));
      } catch {
        return null;
      }
    },
  });
}

export function useSaveDonor() {
  const client = useQueryClient();
  return useMutation<Donor, Error, { blood_group: string; city: string; available: boolean; last_donated_on?: string }>({
    mutationFn: async (body) =>
      donorSchema.parse(await apiRequest<unknown>('/donors/me', { method: 'PUT', body })),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['donors'] }),
  });
}

export function useDeleteDonor() {
  const client = useQueryClient();
  return useMutation<void, Error, void>({
    mutationFn: async () => {
      await apiRequest<void>('/donors/me', { method: 'DELETE' });
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: ['donors'] }),
  });
}

export function useDonorSearch(bloodGroup: string, city: string, enabled: boolean) {
  const params = new URLSearchParams();
  if (bloodGroup) params.set('blood_group', bloodGroup);
  if (city.trim()) params.set('city', city.trim());
  return useQuery<Donor[]>({
    queryKey: ['donors', 'search', bloodGroup, city.trim()],
    enabled,
    queryFn: () => get(`/donors/search?${params.toString()}`, (v) => listOf(donorSchema).parse(v)),
  });
}

export function useCreateBloodRequest() {
  const client = useQueryClient();
  return useMutation<BloodRequest, Error, { donor_id: string; blood_group: string; city: string; hospital: string }>({
    mutationFn: async (body) =>
      bloodRequestSchema.parse(await apiRequest<unknown>('/blood-requests', { method: 'POST', body })),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['blood-requests'] }),
  });
}

export function useMyBloodRequests() {
  return useQuery<BloodRequest[]>({
    queryKey: ['blood-requests', 'mine'],
    queryFn: () => get('/blood-requests/mine', (v) => listOf(bloodRequestSchema).parse(v)),
  });
}

export function useIncomingBloodRequests() {
  return useQuery<BloodRequest[]>({
    queryKey: ['blood-requests', 'incoming'],
    queryFn: () => get('/blood-requests/incoming', (v) => listOf(bloodRequestSchema).parse(v)),
  });
}

export function useUpdateBloodRequest() {
  const client = useQueryClient();
  return useMutation<BloodRequest, Error, { id: string; status: 'accepted' | 'declined' | 'cancelled' }>({
    mutationFn: async ({ id, status }) =>
      bloodRequestSchema.parse(
        await apiRequest<unknown>(`/blood-requests/${id}`, { method: 'PATCH', body: { status } }),
      ),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['blood-requests'] }),
  });
}

export function useDonorAction() {
  const client = useQueryClient();
  return useMutation<unknown, Error, { donorId: string; action: 'block' | 'report'; note?: string }>({
    mutationFn: async ({ donorId, action, note }) =>
      apiRequest<unknown>(`/donors/${donorId}/${action}`, { method: 'POST', body: action === 'report' ? { reason: note?.trim() ?? '' } : {} }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['donors'] }),
  });
}

export function useAid(query: string, city: string) {
  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  if (city.trim()) params.set('city', city.trim());
  const suffix = params.toString();
  return useQuery<AidProgram[]>({
    queryKey: ['aid', query.trim(), city.trim()],
    queryFn: () => get(`/aid${suffix ? `?${suffix}` : ''}`, (v) => listOf(aidProgramSchema).parse(v)),
  });
}
