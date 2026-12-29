import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { documentSchema, type AppDocument } from '@/features/documents/schema';
import { medicinesKey } from '@/features/medicines/api';
import { replanReminders } from '@/features/medicines/engine';
import { prescriptionSchema, type MedicinePayload, type Prescription } from '@/features/medicines/schema';
import { apiRequest, isApiConfigured } from '@/lib/api';

import {
  POLL_INTERVAL_MS,
  duplicateCheckSchema,
  extractionSchema,
  sampleSchema,
  type DuplicateCheck,
  type Extraction,
  type Sample,
} from './schema';

export function useSamples() {
  return useQuery<Sample[]>({
    queryKey: ['samples'],
    enabled: isApiConfigured(),
    queryFn: async ({ signal }) => {
      const body = await apiRequest<unknown>('/samples', { signal });
      return sampleSchema.array().parse(body);
    },
  });
}

export function useCreateSampleDocument() {
  return useMutation<AppDocument, Error, { profileId: string; sampleId: string }>({
    mutationFn: async ({ profileId, sampleId }) =>
      documentSchema.parse(
        await apiRequest<unknown>('/documents/from-sample', {
          method: 'POST',
          body: { profile_id: profileId, sample_id: sampleId },
        }),
      ),
  });
}

export function useRequestExtraction() {
  const client = useQueryClient();
  return useMutation<Extraction, Error, string>({
    mutationFn: async (documentId) =>
      extractionSchema.parse(
        await apiRequest<unknown>(`/documents/${documentId}/extract`, { method: 'POST' }),
      ),
    onSuccess: (extraction) => {
      client.setQueryData(['extraction', extraction.document_id], extraction);
    },
  });
}

export function useExtraction(documentId: string | undefined) {
  return useQuery<Extraction>({
    queryKey: ['extraction', documentId],
    enabled: isApiConfigured() && Boolean(documentId),
    refetchInterval: (query) => (query.state.data?.status === 'pending' ? POLL_INTERVAL_MS : false),
    queryFn: async ({ signal }) =>
      extractionSchema.parse(
        await apiRequest<unknown>(`/documents/${documentId}/extraction`, { signal }),
      ),
  });
}

export type ConfirmedPrescription = {
  profileId: string;
  documentId: string;
  items: MedicinePayload[];
};

export function useCreateAiPrescription() {
  const client = useQueryClient();
  return useMutation<Prescription, Error, ConfirmedPrescription>({
    mutationFn: async ({ profileId, documentId, items }) =>
      prescriptionSchema.parse(
        await apiRequest<unknown>('/prescriptions', {
          method: 'POST',
          body: { profile_id: profileId, document_id: documentId, confirmed: true, items },
        }),
      ),
    onSuccess: async (_, variables) => {
      await client.invalidateQueries({ queryKey: medicinesKey(variables.profileId) });
      await replanReminders();
    },
  });
}

export function useDuplicateCheck(profileId: string | undefined, names: string[]) {
  const key = [...names].sort();
  return useQuery<DuplicateCheck>({
    queryKey: ['duplicates', profileId, key],
    enabled: isApiConfigured() && Boolean(profileId) && names.length > 0,
    queryFn: async ({ signal }) =>
      duplicateCheckSchema.parse(
        await apiRequest<unknown>('/duplicates/check', {
          method: 'POST',
          body: { profile_id: profileId, names },
          signal,
        }),
      ),
  });
}
