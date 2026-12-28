import { z } from 'zod';

export const ACCESS_SCOPES = ['view', 'manage'] as const;
export type AccessScope = (typeof ACCESS_SCOPES)[number];
export const accessScopeSchema = z.enum(ACCESS_SCOPES).catch('view');

export const inviteSchema = z.object({
  id: z.string(),
  code: z.string(),
  scope: accessScopeSchema.optional(),
  invite_expires_at: z.string(),
  expires_at: z.string().nullable(),
});

export const accessSchema = z.object({
  id: z.string(),
  accepted: z.boolean(),
  scope: accessScopeSchema,
  created_at: z.string(),
  invite_expires_at: z.string().nullable(),
  expires_at: z.string().nullable(),
});

export const sharedProfileSchema = z.object({
  access_id: z.string(),
  profile_id: z.string(),
  name: z.string(),
  relation: z.string(),
  scope: accessScopeSchema,
  expires_at: z.string().nullable(),
});

export const alertSchema = z.object({
  id: z.string(),
  profile_id: z.string(),
  profile_name: z.string(),
  medicine_name: z.string(),
  due_at: z.string(),
  kind: z.enum(['missed', 'not_synced']),
  resolved: z.boolean(),
  seen: z.boolean(),
  created_at: z.string(),
});

export type Invite = z.infer<typeof inviteSchema>;
export type Access = z.infer<typeof accessSchema>;
export type SharedProfile = z.infer<typeof sharedProfileSchema>;
export type CaregiverAlert = z.infer<typeof alertSchema>;

export const formatCode = (code: string): string =>
  code.length > 5 ? `${code.slice(0, 5)}-${code.slice(5)}` : code;

export const unseenAlerts = (alerts: CaregiverAlert[]): CaregiverAlert[] =>
  alerts.filter((alert) => !alert.seen && !alert.resolved);
