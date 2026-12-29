import { z } from 'zod';

const loose = <T extends z.ZodRawShape>(shape: T) => z.object(shape).passthrough();

export const listOf = <T>(schema: z.ZodType<T>) =>
  z.union([
    z.array(schema),
    loose({ items: z.array(schema) }).transform((v) => v.items),
    loose({ results: z.array(schema) }).transform((v) => v.results),
    loose({ alerts: z.array(schema) }).transform((v) => v.alerts),
    loose({ queue: z.array(schema) }).transform((v) => v.queue),
  ]);

export const reviewItemSchema = loose({
  id: z.string().optional(),
  raw_text: z.string().nullish(),
  name: z.string().nullish(),
  strength: z.string().nullish(),
  frequency: z.string().nullish(),
  timing: z.string().nullish(),
  duration_days: z.coerce.number().nullish(),
  quantity: z.coerce.number().nullish(),
  confidence: z.string().nullish(),
});
export type ReviewItem = z.infer<typeof reviewItemSchema>;

export const pharmacistQueueItemSchema = loose({
  id: z.string().optional(),
  prescription_id: z.string().optional(),
  document_id: z.string().nullish(),
  document_url: z.string().nullish(),
  document_image_url: z.string().nullish(),
  image_url: z.string().nullish(),
  url: z.string().nullish(),
  document: loose({ url: z.string().nullish(), image_url: z.string().nullish() }).nullish(),
  is_sample: z.boolean().default(false),
  submitted_at: z.string().nullish(),
  review_requested_at: z.string().nullish(),
  created_at: z.string().nullish(),
  items: z.array(reviewItemSchema).default([]),
  decision: z.string().nullish(),
  claimed_by: z.string().nullish(),
  claimed_at: z.string().nullish(),
  claim_status: z.string().nullish(),
  reviewed_at: z.string().nullish(),
  note: z.string().nullish(),
}).transform((item) => ({
  ...item,
  prescription_id: item.prescription_id ?? item.id ?? '',
  image_url: item.image_url ?? item.document_image_url ?? item.document_url ?? item.url ?? item.document?.image_url ?? item.document?.url ?? null,
  submitted_at: item.submitted_at ?? item.review_requested_at ?? item.created_at ?? null,
}));
export type PharmacistQueueItem = z.infer<typeof pharmacistQueueItemSchema>;

export const pharmacistAnalyticsSchema = loose({
  queue_size: z.coerce.number().default(0),
  oldest_waiting_minutes: z.coerce.number().nullish(),
  oldest_submitted_at: z.string().nullish(),
  verified_today: z.coerce.number().default(0),
  reviews_per_day: z
    .array(
      loose({ day: z.string().optional(), date: z.string().optional(), count: z.coerce.number() }).transform(
        (item) => ({ day: item.day ?? item.date ?? '', count: item.count }),
      ),
    )
    .default([]),
});
export type PharmacistAnalytics = z.infer<typeof pharmacistAnalyticsSchema>;

export type ReviewDecision = 'approve' | 'correct' | 'unreadable';

export type ReviewChange = {
  item_id: string;
  name?: string;
  strength?: string | null;
  frequency?: string;
  timing?: string | null;
};

const normalized = (value: string | null | undefined): string => (value ?? '').trim();

export const changedReviewItems = (original: ReviewItem[], edited: ReviewItem[]): ReviewChange[] => {
  const changes: ReviewChange[] = [];
  edited.forEach((entry, index) => {
    const before = entry.id ? original.find((item) => item.id === entry.id) : original[index];
    if (!before?.id) return;
    const change: ReviewChange = { item_id: before.id };
    if (normalized(entry.name) !== normalized(before.name)) change.name = normalized(entry.name);
    if (normalized(entry.strength) !== normalized(before.strength)) {
      change.strength = normalized(entry.strength) || null;
    }
    if (normalized(entry.frequency) !== normalized(before.frequency)) {
      change.frequency = normalized(entry.frequency);
    }
    if (normalized(entry.timing) !== normalized(before.timing)) {
      change.timing = normalized(entry.timing) || null;
    }
    if (Object.keys(change).length > 1) changes.push(change);
  });
  return changes;
};

export const buildReviewPayload = (
  prescriptionId: string,
  decision: ReviewDecision,
  changes: ReviewChange[],
  note: string,
) => ({
  prescription_id: prescriptionId,
  decision,
  changes: decision === 'correct' ? changes : undefined,
  note: note.trim() || undefined,
});

export const sortQueueOldest = <T extends { submitted_at?: string | null }>(items: T[]): T[] =>
  [...items].sort((a, b) => (a.submitted_at ?? '').localeCompare(b.submitted_at ?? ''));

export const drugAlertSchema = loose({
  id: z.string().optional(),
  product: z.string().default(''),
  batch: z.string().nullish(),
  manufacturer: z.string().nullish(),
  reason: z.string().nullish(),
  source_url: z.string().nullish(),
  alert_date: z.string().nullish(),
});
export type DrugAlert = z.infer<typeof drugAlertSchema>;

export type AlertSearchState = 'idle' | 'alert' | 'noAlert';
export const alertSearchState = (searched: boolean, alerts: DrugAlert[] | undefined): AlertSearchState =>
  !searched ? 'idle' : alerts && alerts.length > 0 ? 'alert' : 'noAlert';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

export const donorSchema = loose({
  id: z.string().optional(),
  user_id: z.string().optional(),
  blood_group: z.string().default(''),
  city: z.string().default(''),
  available: z.boolean().default(true),
  last_donated_on: z.string().nullish(),
  phone: z.string().nullish(),
}).transform((donor) => ({ ...donor, id: donor.id ?? donor.user_id ?? '' }));
export type Donor = z.infer<typeof donorSchema>;

export const bloodRequestSchema = loose({
  id: z.string(),
  donor_id: z.string().optional(),
  requester_id: z.string().optional(),
  blood_group: z.string().default(''),
  city: z.string().default(''),
  status: z.string().default('pending'),
  phone: z.string().nullish(),
  donor_phone: z.string().nullish(),
  contact_phone: z.string().nullish(),
  created_at: z.string().nullish(),
  note: z.string().nullish(),
});
export type BloodRequest = z.infer<typeof bloodRequestSchema>;

export const visiblePhone = (request: BloodRequest): string | null =>
  request.status === 'accepted'
    ? (request.donor_phone ?? request.contact_phone ?? request.phone ?? null)
    : null;

export const aidProgramSchema = loose({
  id: z.string().optional(),
  name: z.string().default(''),
  city: z.string().nullish(),
  description: z.string().nullish(),
  eligibility: z.string().nullish(),
  documents: z.union([z.string(), z.array(z.string())]).nullish(),
  contact: z.string().nullish(),
  source_url: z.string().nullish(),
  verified_on: z.string().nullish(),
});
export type AidProgram = z.infer<typeof aidProgramSchema>;

export const filterAid = (programs: AidProgram[], query: string, city: string): AidProgram[] => {
  const q = query.trim().toLowerCase();
  const c = city.trim().toLowerCase();
  return programs.filter((program) => {
    const matchesQuery =
      !q ||
      [program.name, program.description ?? '', program.eligibility ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q);
    const matchesCity = !c || (program.city ?? '').toLowerCase().includes(c);
    return matchesQuery && matchesCity;
  });
};

export const reviewsChartData = (
  rows: { day: string; count: number }[],
): { label: string; count: number }[] =>
  [...rows]
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((row) => ({ label: row.day.length >= 10 ? row.day.slice(5, 10) : row.day, count: row.count }));

export const isClaimed = (item: PharmacistQueueItem): boolean =>
  Boolean(item.claimed_by || item.claimed_at || item.claim_status === 'claimed');

export const parseScannedCode = (raw: string): { product?: string; batch?: string } => {
  const value = raw.trim();
  if (!value) return {};
  if (value.includes('|')) {
    const [product, batch] = value.split('|').map((part) => part.trim());
    return { product: product || undefined, batch: batch || undefined };
  }
  if (/^[A-Za-z][A-Za-z ]{2,}$/.test(value)) return { product: value };
  return { batch: value };
};

export const donorReportReason = (reason: string): string | null => {
  const trimmed = reason.trim();
  return trimmed.length >= 3 ? trimmed : null;
};
