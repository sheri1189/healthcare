import { useQuery } from '@tanstack/react-query';

import { apiGet, isApiConfigured } from '@/lib/api';

import { healthSchema, type Health } from './schema';

export function useHealth() {
  return useQuery<Health>({
    queryKey: ['health'],
    enabled: isApiConfigured(),
    queryFn: async ({ signal }) => healthSchema.parse(await apiGet('/health', { signal })),
  });
}
