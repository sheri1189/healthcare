import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { applyFollowupReminders } from '@/features/medicines/reminders';
import i18n from '@/i18n';
import { apiRequest, isApiConfigured } from '@/lib/api';

import {
  followupSchema,
  planFollowupReminders,
  type Followup,
  type FollowupAnswer,
} from './schema';

export const followupsKey = (profileId: string | undefined) => ['followups', profileId] as const;

export async function fetchFollowups(profileId: string, signal?: AbortSignal): Promise<Followup[]> {
  const body = await apiRequest<unknown>(`/followups?profile_id=${profileId}`, { signal });
  return followupSchema.array().parse(body);
}

export async function syncFollowupReminders(profileIds: string[]): Promise<void> {
  const all: Followup[] = [];
  for (const profileId of profileIds) {
    try {
      all.push(...(await fetchFollowups(profileId)));
    } catch {
      return;
    }
  }
  await applyFollowupReminders(planFollowupReminders(all, Date.now()), {
    title: i18n.t('followups.notification.title'),
    body: i18n.t('followups.notification.body'),
  });
}

export function useFollowups(profileId: string | undefined) {
  return useQuery<Followup[]>({
    queryKey: followupsKey(profileId),
    enabled: isApiConfigured() && Boolean(profileId),
    queryFn: ({ signal }) => fetchFollowups(profileId as string, signal),
  });
}

export function useAnswerFollowup(profileId: string) {
  const client = useQueryClient();
  return useMutation<Followup, Error, { id: string; answer: FollowupAnswer }>({
    mutationFn: async ({ id, answer }) =>
      followupSchema.parse(
        await apiRequest<unknown>(`/followups/${id}/answer`, { method: 'POST', body: { answer } }),
      ),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: followupsKey(profileId) });
      await syncFollowupReminders([profileId]);
    },
  });
}
