import { useMutation } from '@tanstack/react-query';

import { apiDownload, apiRequest } from '@/lib/api';

import { shareLinkSchema, type ShareLink } from './schema';

export function useCreateShareLink() {
  return useMutation<ShareLink, Error, string>({
    mutationFn: async (profileId) =>
      shareLinkSchema.parse(
        await apiRequest<unknown>('/share-links', {
          method: 'POST',
          body: { profile_id: profileId },
        }),
      ),
  });
}

export function useRevokeShareLink() {
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiRequest<void>(`/share-links/${id}`, { method: 'DELETE' });
    },
  });
}

export const downloadProfilePdf = async (profileId: string): Promise<Uint8Array> =>
  apiDownload(`/profiles/${profileId}/export.pdf`);
