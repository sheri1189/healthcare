import { z } from 'zod';

export const CONSENT_TYPES = [
  'terms',
  'privacy',
  'upload_documents',
  'share_record',
  'caregiver_alerts',
  'ai_extraction',
] as const;

export type ConsentType = (typeof CONSENT_TYPES)[number];

export const consentSchema = z.object({
  id: z.string(),
  type: z.enum(CONSENT_TYPES),
  version: z.string(),
  profile_id: z.string().nullable(),
  granted_at: z.string(),
  revoked_at: z.string().nullable(),
});

export const consentPageSchema = z.object({
  items: z.array(consentSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

export type Consent = z.infer<typeof consentSchema>;
