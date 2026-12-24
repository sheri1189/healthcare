import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { apiRequest, isApiConfigured } from '@/lib/api';

import { timelinePageSchema, type TimelinePage } from './schema';

const fetchPage = async (
  profileId: string,
  page: number,
  limit: number,
  signal?: AbortSignal,
): Promise<TimelinePage> =>
  timelinePageSchema.parse(
    await apiRequest<unknown>(`/timeline?profile_id=${profileId}&page=${page}&limit=${limit}`, {
      signal,
    }),
  );

export function useRecentTimeline(profileId: string | undefined, limit: number) {
  return useQuery<TimelinePage>({
    queryKey: ['timeline', profileId, 'recent', limit],
    enabled: isApiConfigured() && Boolean(profileId),
    queryFn: ({ signal }) => fetchPage(profileId as string, 1, limit, signal),
  });
}

export function useTimeline(profileId: string | undefined) {
  return useInfiniteQuery({
    queryKey: ['timeline', profileId, 'all'],
    enabled: isApiConfigured() && Boolean(profileId),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => fetchPage(profileId as string, pageParam, 20, signal),
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
  });
}
