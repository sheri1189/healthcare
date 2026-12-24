import { z } from 'zod';

export const VITAL_TYPES = ['blood_pressure', 'sugar', 'weight'] as const;
export type VitalType = (typeof VITAL_TYPES)[number];

export const VITAL_UNITS: Record<VitalType, string> = {
  blood_pressure: 'mmHg',
  sugar: 'mg/dL',
  weight: 'kg',
};

export const RANGES = {
  systolic: [50, 300],
  diastolic: [30, 200],
  sugar: [20, 800],
  weight: [1, 400],
} as const;

export const vitalSchema = z.object({
  id: z.string(),
  profile_id: z.string(),
  type: z.enum(VITAL_TYPES),
  value_1: z.number(),
  value_2: z.number().nullable(),
  unit: z.string(),
  measured_at: z.string(),
});

export const vitalPageSchema = z.object({
  items: z.array(vitalSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

export const analyticsSchema = z.object({
  days: z.number(),
  from_date: z.string(),
  to_date: z.string(),
  daily: z.array(
    z.object({
      day: z.string(),
      taken: z.number(),
      skipped: z.number(),
      missed: z.number(),
      due: z.number(),
    }),
  ),
  totals: z.object({
    taken: z.number(),
    skipped: z.number(),
    missed: z.number(),
    due: z.number(),
  }),
  adherence_percent: z.number().nullable(),
  streak_days: z.number(),
});

export type Vital = z.infer<typeof vitalSchema>;
export type PatientAnalytics = z.infer<typeof analyticsSchema>;

const parseNumber = (value: string): number => Number(value.trim().replace(',', '.'));

const inRange = (value: number, range: readonly [number, number]): boolean =>
  Number.isFinite(value) && value >= range[0] && value <= range[1];

export const vitalFormSchema = z
  .object({
    type: z.enum(VITAL_TYPES),
    value1: z.string(),
    value2: z.string(),
  })
  .superRefine((values, ctx) => {
    const first = parseNumber(values.value1);
    if (values.value1.trim() === '' || Number.isNaN(first)) {
      ctx.addIssue({ code: 'custom', path: ['value1'], message: 'vitals.errors.valueRequired' });
      return;
    }
    if (values.type === 'blood_pressure') {
      if (!inRange(first, RANGES.systolic)) {
        ctx.addIssue({ code: 'custom', path: ['value1'], message: 'vitals.errors.systolicRange' });
      }
      const second = parseNumber(values.value2);
      if (values.value2.trim() === '' || Number.isNaN(second)) {
        ctx.addIssue({ code: 'custom', path: ['value2'], message: 'vitals.errors.valueRequired' });
        return;
      }
      if (!inRange(second, RANGES.diastolic)) {
        ctx.addIssue({ code: 'custom', path: ['value2'], message: 'vitals.errors.diastolicRange' });
      } else if (second >= first) {
        ctx.addIssue({ code: 'custom', path: ['value2'], message: 'vitals.errors.pressureOrder' });
      }
      return;
    }
    const range = values.type === 'sugar' ? RANGES.sugar : RANGES.weight;
    if (!inRange(first, range)) {
      ctx.addIssue({
        code: 'custom',
        path: ['value1'],
        message: values.type === 'sugar' ? 'vitals.errors.sugarRange' : 'vitals.errors.weightRange',
      });
    }
  });

export type VitalFormValues = z.infer<typeof vitalFormSchema>;

export const emptyVitalForm: VitalFormValues = { type: 'blood_pressure', value1: '', value2: '' };

export type VitalPayload = {
  type: VitalType;
  value_1: number;
  value_2?: number;
};

export const toVitalPayload = (values: VitalFormValues): VitalPayload => {
  const payload: VitalPayload = { type: values.type, value_1: parseNumber(values.value1) };
  if (values.type === 'blood_pressure') {
    payload.value_2 = parseNumber(values.value2);
  }
  return payload;
};
