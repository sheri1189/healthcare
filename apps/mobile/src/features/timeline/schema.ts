import { z } from 'zod';

export const timelineEventSchema = z.object({
  kind: z.enum(['document', 'vital', 'medicine']),
  id: z.string(),
  occurred_at: z.string(),
  title: z.string(),
  detail: z.string().nullable(),
  ref_id: z.string().nullable(),
});

export const timelinePageSchema = z.object({
  items: z.array(timelineEventSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

export type TimelineEvent = z.infer<typeof timelineEventSchema>;
export type TimelinePage = z.infer<typeof timelinePageSchema>;
