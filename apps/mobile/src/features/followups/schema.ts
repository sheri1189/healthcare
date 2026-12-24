import { z } from 'zod';

export const FOLLOWUP_ANSWERS = ['better', 'same', 'worse'] as const;
export type FollowupAnswer = (typeof FOLLOWUP_ANSWERS)[number];

export const followupSchema = z.object({
  id: z.string(),
  profile_id: z.string(),
  prescription_id: z.string(),
  day_number: z.number(),
  due_on: z.string(),
  due: z.boolean(),
  answer: z.string().nullable(),
  answered_at: z.string().nullable(),
  medicine_names: z.array(z.string()),
  contact_doctor: z.boolean(),
});

export type Followup = z.infer<typeof followupSchema>;

const NOTIFY_HOUR_UTC = 4;

export const followupNotifyMs = (dueOn: string): number => {
  const [year, month, day] = dueOn.split('-').map(Number);
  return Date.UTC(year, month - 1, day, NOTIFY_HOUR_UTC, 0, 0);
};

export const followupReminderId = (id: string): string => `followup:${id}`;

export const planFollowupReminders = (
  followups: Followup[],
  nowMs: number,
): { id: string; atMs: number }[] =>
  followups
    .filter((item) => item.answered_at === null)
    .map((item) => ({ id: followupReminderId(item.id), atMs: followupNotifyMs(item.due_on) }))
    .filter((item) => item.atMs > nowMs)
    .sort((a, b) => a.atMs - b.atMs);

export const dueFollowups = (followups: Followup[]): Followup[] =>
  followups.filter((item) => item.due && item.answered_at === null);
