import { z } from 'zod';

import { FREQUENCIES, INTERVAL_HOURS, timesPerDay, type Frequency } from './dosePlan';

export const TIMINGS = ['before_food', 'after_food', 'with_food', 'any'] as const;
export type Timing = (typeof TIMINGS)[number];
export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;
export const DEFAULT_TIMES: Record<number, string[]> = {
  1: ['08:00'],
  2: ['08:00', '20:00'],
  3: ['08:00', '14:00', '20:00'],
};

const scheduleSchema = z.object({
  id: z.string(),
  times: z.array(z.string()),
  start_date: z.string(),
  end_date: z.string().nullable(),
  active: z.boolean(),
});

export const itemSchema = z.object({
  id: z.string(),
  name: z.string(),
  strength: z.string().nullable(),
  frequency: z.enum(FREQUENCIES),
  interval_hours: z.number().nullable(),
  weekday: z.number().nullable(),
  timing: z.enum(TIMINGS).nullable(),
  duration_days: z.number().nullable(),
  quantity: z.number().nullable().optional(),
  refill_estimate_days: z.number().nullable().optional(),
  confirmed_at: z.string().nullable(),
  schedule: scheduleSchema.nullable(),
});

export const prescriptionSchema = z.object({
  id: z.string(),
  profile_id: z.string(),
  document_id: z.string().nullable(),
  source: z.enum(['manual', 'ai']),
  verification_status: z.enum(['unverified', 'verified']),
  review_requested_at: z.string().nullable().optional(),
  is_sample: z.boolean().optional().default(false),
  created_at: z.string(),
  items: z.array(itemSchema),
});

export const prescriptionPageSchema = z.object({
  items: z.array(prescriptionSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

export const doseResultSchema = z.object({
  client_id: z.string(),
  result: z.enum(['created', 'duplicate', 'rejected']),
  code: z.string().nullable().optional(),
});

export const doseSyncSchema = z.object({ results: z.array(doseResultSchema) });

export const doseSchema = z.object({
  schedule_id: z.string(),
  item_id: z.string(),
  name: z.string(),
  strength: z.string().nullable(),
  due_at: z.string(),
  status: z.enum(['due', 'taken', 'skipped', 'missed']),
  acted_at: z.string().nullable(),
});

export type MedicineItem = z.infer<typeof itemSchema>;
export type Prescription = z.infer<typeof prescriptionSchema>;
export type ServerDose = z.infer<typeof doseSchema>;

export type VerificationStatus = Prescription['verification_status'];
export type PrescriptionSource = Prescription['source'];

export type MedicineEntry = {
  prescriptionId: string;
  source: PrescriptionSource;
  verificationStatus: VerificationStatus;
  reviewRequestedAt: string | null;
  isSample: boolean;
  item: MedicineItem;
};

export const flattenMedicines = (prescriptions: Prescription[]): MedicineEntry[] =>
  prescriptions.flatMap((prescription) =>
    prescription.items.map((item) => ({
      prescriptionId: prescription.id,
      source: prescription.source,
      verificationStatus: prescription.verification_status,
      reviewRequestedAt: prescription.review_requested_at ?? null,
      isSample: prescription.is_sample,
      item,
    })),
  );

export const normalizeTime = (value: string): string | null => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) {
    return null;
  }
  return `${String(hours).padStart(2, '0')}:${match[2]}`;
};

export type MedicineFormValues = {
  name: string;
  strength: string;
  frequency: Frequency | '';
  times: string[];
  intervalHours: string;
  weekday: string;
  timing: Timing | '';
  durationDays: string;
  quantity: string;
  confirmed: boolean;
};

export const emptyMedicineForm: MedicineFormValues = {
  name: '',
  strength: '',
  frequency: 'once_daily',
  times: DEFAULT_TIMES[1],
  intervalHours: '8',
  weekday: '0',
  timing: '',
  durationDays: '',
  quantity: '',
  confirmed: false,
};

export const medicineFormSchema = z
  .object({
    name: z.string().trim().min(1, 'medicines.errors.nameRequired').max(120, 'medicines.errors.nameRequired'),
    strength: z.string().trim().max(40, 'medicines.errors.strengthLong'),
    frequency: z.enum([...FREQUENCIES, '']),
    times: z.array(z.string()),
    intervalHours: z.string(),
    weekday: z.string(),
    timing: z.enum([...TIMINGS, '']),
    durationDays: z.string().trim(),
    quantity: z.string().trim(),
    confirmed: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (value.frequency === '') {
      ctx.addIssue({ code: 'custom', path: ['frequency'], message: 'medicines.errors.frequencyRequired' });
      return;
    }
    const needed = timesPerDay(value.frequency);
    const normalized = value.times.slice(0, needed).map(normalizeTime);
    if (normalized.length < needed || normalized.some((time) => time === null)) {
      ctx.addIssue({ code: 'custom', path: ['times'], message: 'medicines.errors.timeInvalid' });
    } else if (new Set(normalized).size !== normalized.length) {
      ctx.addIssue({ code: 'custom', path: ['times'], message: 'medicines.errors.timesSame' });
    }
    if (value.durationDays) {
      const days = Number(value.durationDays);
      if (!Number.isInteger(days) || days < 1 || days > 365) {
        ctx.addIssue({ code: 'custom', path: ['durationDays'], message: 'medicines.errors.durationInvalid' });
      }
    }
    if (value.quantity) {
      const quantity = Number(value.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
        ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'medicines.errors.quantityInvalid' });
      }
    }
    if (!value.confirmed) {
      ctx.addIssue({ code: 'custom', path: ['confirmed'], message: 'medicines.errors.confirmRequired' });
    }
  });

export const CONFIRMABLE_FIELDS = [
  'name',
  'strength',
  'frequency',
  'timing',
  'duration_days',
  'times',
  'interval_hours',
  'weekday',
] as const;
export type ConfirmableField = (typeof CONFIRMABLE_FIELDS)[number];

export type MedicinePayload = {
  name: string;
  strength: string | null;
  frequency: Frequency;
  times: string[];
  interval_hours: number | null;
  weekday: number | null;
  timing: Timing | null;
  duration_days: number | null;
  quantity: number | null;
  confirmed_fields?: ConfirmableField[];
};

export const toMedicinePayload = (values: MedicineFormValues): MedicinePayload => {
  const frequency: Frequency = values.frequency === '' ? 'as_needed' : values.frequency;
  const needed = timesPerDay(frequency);
  const times = values.times
    .slice(0, needed)
    .map((time) => normalizeTime(time))
    .filter((time): time is string => time !== null);
  return {
    name: values.name.trim(),
    strength: values.strength.trim() || null,
    frequency,
    times,
    interval_hours: frequency === 'every_n_hours' ? Number(values.intervalHours) : null,
    weekday: frequency === 'weekly' ? Number(values.weekday) : null,
    timing: values.timing || null,
    duration_days: values.durationDays ? Number(values.durationDays) : null,
    quantity: values.quantity ? Number(values.quantity) : null,
  };
};

export const toMedicineFormValues = (item: MedicineItem): MedicineFormValues => ({
  name: item.name,
  strength: item.strength ?? '',
  frequency: item.frequency,
  times: item.schedule?.times.length ? item.schedule.times : DEFAULT_TIMES[1],
  intervalHours: String(item.interval_hours ?? 8),
  weekday: String(item.weekday ?? 0),
  timing: item.timing ?? '',
  durationDays: item.duration_days ? String(item.duration_days) : '',
  quantity: item.quantity ? String(item.quantity) : '',
  confirmed: false,
});

export const isIntervalAllowed = (value: number): boolean =>
  (INTERVAL_HOURS as readonly number[]).includes(value);
