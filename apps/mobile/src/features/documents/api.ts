import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest, isApiConfigured } from '@/lib/api';

import {
  documentDetailSchema,
  documentPageSchema,
  documentSchema,
  type AppDocument,
  type AppDocumentDetail,
  type DocumentType,
  type PickedFile,
} from './schema';

const UPLOAD_TIMEOUT_MS = 60_000;

export const documentsKey = (profileId: string | undefined) => ['documents', profileId] as const;

export function useDocuments(profileId: string | undefined, query = '') {
  const search = query.trim();
  return useQuery<AppDocument[]>({
    queryKey: [...documentsKey(profileId), search],
    enabled: isApiConfigured() && Boolean(profileId),
    queryFn: async ({ signal }) => {
      const suffix = search ? `&q=${encodeURIComponent(search)}` : '';
      const body = await apiRequest<unknown>(`/documents?profile_id=${profileId}&limit=100${suffix}`, {
        signal,
      });
      return documentPageSchema.parse(body).items;
    },
  });
}

export function useDocument(id: string | undefined) {
  return useQuery<AppDocumentDetail>({
    queryKey: ['document', id],
    enabled: isApiConfigured() && Boolean(id),
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) =>
      documentDetailSchema.parse(await apiRequest<unknown>(`/documents/${id}`, { signal })),
  });
}

export type UploadInput = {
  profileId: string;
  type: DocumentType;
  file: PickedFile;
};

export function useUploadDocument() {
  const client = useQueryClient();
  return useMutation<AppDocument, Error, UploadInput>({
    mutationFn: async ({ profileId, type, file }) => {
      const form = new FormData();
      form.append('profile_id', profileId);
      form.append('type', type);
      form.append('file', { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
      const body = await apiRequest<unknown>('/documents', {
        method: 'POST',
        form,
        timeoutMs: UPLOAD_TIMEOUT_MS,
      });
      return documentSchema.parse(body);
    },
    onSuccess: (_, variables) =>
      client.invalidateQueries({ queryKey: documentsKey(variables.profileId) }),
  });
}

export function useDeleteDocument(profileId: string | undefined) {
  const client = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiRequest<void>(`/documents/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: documentsKey(profileId) }),
  });
}
