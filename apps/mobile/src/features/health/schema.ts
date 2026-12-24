import { z } from 'zod';

export const probeSchema = z.enum(['ok', 'unavailable', 'not_configured']);

export const healthSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  app: z.string(),
  version: z.string(),
  database: probeSchema,
  supabase: probeSchema,
});

export type Health = z.infer<typeof healthSchema>;
export type Probe = z.infer<typeof probeSchema>;
