import { z } from 'zod';

export const shareLinkSchema = z.object({
  id: z.string(),
  token: z.string(),
  expires_at: z.string(),
  scope: z.string(),
});

export type ShareLink = z.infer<typeof shareLinkSchema>;
