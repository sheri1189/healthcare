import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { applyFollowupReminders, getReminderPermission } from '@/features/medicines/reminders';
import { useReminderStatus } from '@/features/medicines/reminderStatus';
import { PROFILES_KEY } from '@/features/profiles/api';
import type { Profile } from '@/features/profiles/schema';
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

export async function syncFollowupReminders(profileIds: string[]): Promise<boolean> {
  const permission = await getReminderPermission();
  if (permission !== 'granted') {
    useReminderStatus
      .getState()
      .setProblem('followup', permission === 'unavailable' ? 'failed' : 'denied');
    return false;
  }
  const all: Followup[] = [];
  for (const profileId of profileIds) {
    try {
      all.push(...(await fetchFollowups(profileId)));
    } catch {
      useReminderStatus.getState().setProblem('followup', 'failed');
      return false;
    }
  }
  return applyFollowupReminders(planFollowupReminders(all, Date.now()), {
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
      const profiles = client.getQueryData<Profile[]>(PROFILES_KEY);
      const ids = profiles?.map((profile) => profile.id) ?? [];
      await syncFollowupReminders(ids.includes(profileId) ? ids : [profileId, ...ids]);
    },
  });
}
