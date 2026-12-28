import { z } from 'zod';

import { timesPerDay } from '@/features/medicines/dosePlan';
import {
  DEFAULT_TIMES,
  TIMINGS,
  type ConfirmableField,
  type MedicineFormValues,
  type Timing,
} from '@/features/medicines/schema';

export const extractedItemSchema = z.object({
  raw_text: z.string(),
  name: z.string().nullable(),
  strength: z.string().nullable(),
  frequency: z.string().nullable(),
  timing: z.string().nullable(),
  duration_days: z.number().nullable(),
  confidence: z.enum(['low', 'medium', 'high']),
});

export const extractionResultSchema = z.object({
  document_type: z.enum(['prescription', 'lab_report', 'unknown']),
  items: z.array(extractedItemSchema),
  unreadable_parts: z.array(z.string()),
});

export const extractionSchema = z.object({
  id: z.string(),
  document_id: z.string(),
  status: z.enum(['pending', 'done', 'failed']),
  cached: z.boolean(),
  provider: z.string(),
  result: extractionResultSchema.nullable(),
  error: z.string().nullable(),
  created_at: z.string(),
});

export const sampleSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
});

export const duplicateCheckSchema = z.object({
  alerts: z.array(z.object({ salt: z.string(), names: z.array(z.string()) })),
  unknown_names: z.array(z.string()).default([]),
  data_source: z.string(),
  message: z.string().nullable().optional(),
});

export type ExtractedItem = z.infer<typeof extractedItemSchema>;
export type Extraction = z.infer<typeof extractionSchema>;
export type Sample = z.infer<typeof sampleSchema>;
export type DuplicateCheck = z.infer<typeof duplicateCheckSchema>;

export const POLL_INTERVAL_MS = 2000;
export const POLL_TIMEOUT_MS = 60_000;

export const toReviewFormValues = (item: ExtractedItem): MedicineFormValues => {
  const timing = TIMINGS.find((value) => value === item.timing?.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  return {
    name: item.name ?? '',
    strength: item.strength ?? '',
    frequency: '',
    times: DEFAULT_TIMES[1],
    intervalHours: '8',
    weekday: '0',
    timing: (timing ?? '') as Timing | '',
    durationDays: item.duration_days ? String(item.duration_days) : '',
    quantity: '',
    confirmed: false,
  };
};

export const writtenOnPaper = (item: ExtractedItem): string | null => {
  const parts = [item.frequency, item.timing].filter(
    (value): value is string => value !== null && value.trim() !== '',
  );
  return parts.length > 0 ? parts.join(' · ') : null;
};

export const allConfirmed = (confirmed: Record<number, unknown>, kept: number[]): boolean =>
  kept.length > 0 && kept.every((index) => confirmed[index] !== undefined);

export const relevantReviewFields = (values: MedicineFormValues): ConfirmableField[] => {
  const fields: ConfirmableField[] = ['name', 'strength', 'frequency', 'timing', 'duration_days'];
  if (values.frequency !== '' && timesPerDay(values.frequency) > 0) {
    fields.push('times');
  }
  if (values.frequency === 'every_n_hours') {
    fields.push('interval_hours');
  }
  if (values.frequency === 'weekly') {
    fields.push('weekday');
  }
  return fields;
};

export const reviewFieldValue = (field: ConfirmableField, values: MedicineFormValues): string => {
  switch (field) {
    case 'name':
      return values.name.trim();
    case 'strength':
      return values.strength.trim();
    case 'frequency':
      return values.frequency;
    case 'timing':
      return values.timing;
    case 'duration_days':
      return values.durationDays.trim();
    case 'times':
      return values.times
        .slice(0, values.frequency === '' ? 0 : timesPerDay(values.frequency))
        .join(', ');
    case 'interval_hours':
      return values.intervalHours;
    case 'weekday':
      return values.weekday;
  }
};

export const allFieldsConfirmed = (
  values: MedicineFormValues,
  confirmedValues: Partial<Record<ConfirmableField, string>>,
): boolean =>
  relevantReviewFields(values).every(
    (field) => confirmedValues[field] === reviewFieldValue(field, values),
  );
