import { z } from 'zod';

const loose = <T extends z.ZodRawShape>(shape: T) => z.looseObject(shape);
export const listOf = <T extends z.ZodTypeAny>(item: T) => z.array(item).catch([]);

export const collegeSchema = loose({
  id: z.string(),
  name: z.string().default(''),
  city: z.string().nullish(),
  verified: z.boolean().default(false),
});
export type College = z.infer<typeof collegeSchema>;

export const studentMeSchema = loose({
  id: z.string().optional(),
  user_id: z.string().optional(),
  college_id: z.string().nullish(),
  college_name: z.string().nullish(),
  year: z.coerce.number().nullish(),
  status: z.string().default('active'),
});
export type StudentMe = z.infer<typeof studentMeSchema>;

export const quotaItemSchema = loose({
  id: z.string().optional(),
  requirement_id: z.string().optional(),
  department: z.string().default(''),
  procedure: z.string().nullish(),
  required_count: z.coerce.number().default(0),
  required: z.coerce.number().optional(),
  done_count: z.coerce.number().default(0),
  done: z.coerce.number().optional(),
  approved_count: z.coerce.number().optional(),
});
export type QuotaItem = z.infer<typeof quotaItemSchema>;

export const quotaRequired = (item: QuotaItem): number => item.required ?? item.required_count;
export const quotaDone = (item: QuotaItem): number =>
  item.approved_count ?? item.done ?? item.done_count;
export const quotaProgress = (item: QuotaItem): number => {
  const required = quotaRequired(item);
  if (required <= 0) return 0;
  return Math.min(1, Math.max(0, quotaDone(item) / required));
};
export const quotaRemaining = (item: QuotaItem): number =>
  Math.max(0, quotaRequired(item) - quotaDone(item));

export const studentCaseSchema = loose({
  id: z.string(),
  department: z.string().default(''),
  procedure: z.string().default(''),
  anonymized_ref: z.string().default(''),
  date: z.string().default(''),
  status: z.string().default('draft'),
  supervisor_id: z.string().nullish(),
  requirement_id: z.string().nullish(),
  remarks: z.string().nullish(),
  notes: z.string().nullish(),
  student_name: z.string().nullish(),
});
export type StudentCase = z.infer<typeof studentCaseSchema>;

export const isAnonymizedRef = (value: string): boolean =>
  /^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/.test(value.trim()) && !/\d{7,}/.test(value);

export const matchSchema = loose({
  id: z.string(),
  status: z.string().default('requested'),
  college_id: z.string().nullish(),
  college_name: z.string().nullish(),
  city: z.string().nullish(),
  need: z.string().nullish(),
  procedure: z.string().nullish(),
  treatment_need: z.string().nullish(),
  supervisor_id: z.string().nullish(),
  created_at: z.string().nullish(),
});
export type StudentMatch = z.infer<typeof matchSchema>;


export type MatchAction = 'accept' | 'confirm' | 'cancel';
export const matchActions = (status: string, side: 'student' | 'patient'): MatchAction[] => {
  if (status === 'requested' || status === 'pending') {
    return side === 'student' ? ['accept', 'cancel'] : ['cancel'];
  }
  if (status === 'accepted') return ['confirm', 'cancel'];
  return [];
};

export const studentAnalyticsSchema = loose({
  total_cases: z.coerce.number().default(0),
  approved_cases: z.coerce.number().default(0),
  pending_cases: z.coerce.number().default(0),
  pending_approvals: z.coerce.number().default(0),
  upcoming_cases: z.union([z.coerce.number(), z.array(z.unknown()).transform((v) => v.length)]).default(0),
  quota: listOf(quotaItemSchema).default([]),
  rings: listOf(quotaItemSchema).default([]),
  cases_per_week: z
    .array(loose({ week: z.string().default(''), count: z.coerce.number().default(0) }))
    .catch([])
    .default([]),
});
export type StudentAnalytics = z.infer<typeof studentAnalyticsSchema>;

export const supervisorSchema = loose({
  id: z.string(),
  name: z.string().default(''),
  registration_no: z.string().default(''),
  college_id: z.string().nullish(),
});
export type Supervisor = z.infer<typeof supervisorSchema>;
