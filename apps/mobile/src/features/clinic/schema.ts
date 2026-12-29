import { z } from 'zod';

const loose = <T extends z.ZodRawShape>(shape: T) => z.object(shape).passthrough();

export const professionalSchema = loose({
  id: z.string(),
  user_id: z.string().optional(),
  type: z.enum(['doctor', 'dentist', 'pharmacist', 'supervisor']).catch('doctor'),
  registration_number: z.string().default(''),
  registration_no: z.string().optional(),
  council: z.string().default(''),
  status: z.enum(['pending', 'verified', 'rejected']).catch('pending'),
  full_name: z.string().nullish(),
  specialty: z.string().nullish(),
});
export type Professional = z.infer<typeof professionalSchema>;

export const priceItemSchema = loose({
  id: z.string(),
  clinic_id: z.string().optional(),
  name: z.string(),
  amount: z.coerce.number().default(0),
  min_price: z.coerce.number().optional(),
  max_price: z.coerce.number().optional(),
  currency: z.string().default('PKR'),
});
export type PriceItem = z.infer<typeof priceItemSchema>;

export const clinicSchema = loose({
  id: z.string(),
  name: z.string(),
  city: z.string().default(''),
  address: z.string().nullish(),
  phone: z.string().nullish(),
  timings: z.union([z.string(), z.record(z.string(), z.unknown())]).nullish().transform((v) => (typeof v === 'string' ? v : v ? Object.entries(v).map(([k, val]) => `${k}: ${String(val)}`).join(', ') : v)),
  opens_at: z.string().nullish(),
  closes_at: z.string().nullish(),
  consultation_fee: z.coerce.number().nullish(),
  currency: z.string().default('PKR'),
  owner_id: z.string().optional(),
  professional_id: z.string().nullish(),
  prices: z.array(priceItemSchema).default([]),
  professionals: z.array(professionalSchema).default([]),
  staff: z.array(loose({ id: z.string(), professional_id: z.string().optional(), role: z.string().default('') })).default([]),
});
export type Clinic = z.infer<typeof clinicSchema>;

export const appointmentSchema = loose({
  id: z.string(),
  clinic_id: z.string(),
  profile_id: z.string().optional(),
  professional_id: z.string().nullish(),
  starts_at: z.string(),
  reason: z.string().nullish(),
  status: z.string().default('booked'),
  clinic_name: z.string().nullish(),
  patient_name: z.string().nullish(),
});
export type Appointment = z.infer<typeof appointmentSchema>;

export const queueTokenSchema = loose({
  id: z.string(),
  clinic_id: z.string(),
  profile_id: z.string().optional(),
  number: z.coerce.number(),
  status: z.string().default('waiting'),
  created_at: z.string().optional(),
  position: z.coerce.number().optional(),
  estimated_wait_minutes: z.coerce.number().nullish(),
});
export type QueueToken = z.infer<typeof queueTokenSchema>;

export const queueTodaySchema = loose({
  clinic_id: z.string().optional(),
  current_number: z.coerce.number().nullish(),
  waiting: z.array(z.coerce.number()).default([]),
  tokens: z.array(loose({ id: z.string().optional(), clinic_id: z.string().optional(), number: z.coerce.number(), status: z.string().default('waiting') }).transform((token) => ({ ...token, id: token.id ?? `number-${token.number}`, clinic_id: token.clinic_id ?? '' }))).default([]),
  estimated_wait_minutes: z.coerce.number().nullish(),
  average_visit_minutes: z.coerce.number().nullish(),
});
export type QueueToday = z.infer<typeof queueTodaySchema>;

export const visitSchema = loose({
  id: z.string(),
  clinic_id: z.string().optional(),
  profile_id: z.string().optional(),
  professional_id: z.string().optional(),
  appointment_id: z.string().nullish(),
  notes: z.string().nullish(),
  diagnosis: z.string().nullish(),
  created_at: z.string().optional(),
});
export type Visit = z.infer<typeof visitSchema>;

export const toothEntrySchema = loose({
  tooth: z.coerce.number().optional(),
  tooth_fdi: z.coerce.number().optional(),
  condition: z.string().default('healthy'),
  procedure: z.string().nullish(),
  status: z.string().default('none'),
  note: z.string().nullish(),
});
export type ToothEntry = {
  tooth: number;
  tooth_fdi?: number;
  condition: string;
  procedure?: string | null;
  status: string;
  note?: string | null;
};

export const dentalChartSchema = loose({
  profile_id: z.string().optional(),
  entries: z.array(toothEntrySchema).default([]),
  teeth: z.array(toothEntrySchema).optional(),
  records: z.array(toothEntrySchema).optional(),
}).transform((chart) => ({
  ...chart,
  entries: (chart.records ?? chart.entries ?? chart.teeth ?? []).map((entry) => ({
    ...entry,
    tooth: entry.tooth ?? entry.tooth_fdi ?? 0,
  })),
}));
export type DentalChart = Omit<z.infer<typeof dentalChartSchema>, 'entries'> & { entries: ToothEntry[] };

export const planItemSchema = loose({
  tooth: z.coerce.number().nullish(),
  procedure: z.string(),
  sittings: z.coerce.number().default(1),
  estimated_cost: z.coerce.number().default(0),
});
export type PlanItem = z.infer<typeof planItemSchema>;

export const sittingSchema = loose({
  id: z.string().optional(),
  sequence: z.coerce.number().default(1),
  procedure: z.string().default(''),
  teeth: z.array(z.coerce.number()).default([]),
  status: z.string().default('scheduled'),
  scheduled_at: z.string().nullish(),
});

export const dentalPlanSchema = loose({
  id: z.string(),
  profile_id: z.string().optional(),
  clinic_id: z.string().nullish(),
  title: z.string().default(''),
  status: z.string().default('active'),
  items: z.array(planItemSchema).default([]),
  sittings: z.array(sittingSchema).default([]),
  estimate: z.coerce.number().nullish(),
  total_sittings: z.coerce.number().nullish(),
  estimated_cost: z.coerce.number().nullish(),
  created_at: z.string().optional(),
});
export type DentalPlan = z.infer<typeof dentalPlanSchema> & { items: PlanItem[] };

export const recallSchema = loose({
  id: z.string().optional(),
  plan_id: z.string().optional(),
  sitting_id: z.string().optional(),
  title: z.string().optional(),
  procedure: z.string().optional(),
  scheduled_at: z.string().optional(),
  profile_id: z.string().optional(),
  due_on: z.string().optional(),
  due_at: z.string().optional(),
  reason: z.string().nullish(),
  clinic_name: z.string().nullish(),
  status: z.string().default('due'),
});
export type Recall = z.infer<typeof recallSchema>;

export const clinicianAlertSchema = loose({
  id: z.string(),
  kind: z.string().default('followup'),
  profile_id: z.string().optional(),
  patient_name: z.string().nullish(),
  outcome: z.string().nullish(),
  created_at: z.string().optional(),
  seen: z.boolean().default(false),
});
export type ClinicianAlert = z.infer<typeof clinicianAlertSchema>;

export const clinicAnalyticsSchema = loose({
  waiting: z.coerce.number().default(0),
  waiting_count: z.coerce.number().optional(),
  average_wait_minutes: z.coerce.number().nullish(),
  avg_wait_minutes: z.coerce.number().nullish(),
  seen_today: z.coerce.number().default(0),
  no_shows: z.coerce.number().default(0),
  followups_due: z.coerce.number().default(0),
  patients_per_day: z.array(loose({ day: z.string().optional(), date: z.string().optional(), count: z.coerce.number() }).transform((item) => ({ day: item.day ?? item.date ?? '', count: item.count }))).default([]),
  peak_hours: z.array(loose({ hour: z.coerce.number(), count: z.coerce.number() })).default([]),
  visit_types: z.array(loose({ type: z.string(), count: z.coerce.number() })).default([]),
}).transform((data) => ({
  ...data,
  waiting: data.waiting_count ?? data.waiting,
  average_wait_minutes: data.avg_wait_minutes ?? data.average_wait_minutes,
}));
export type ClinicAnalytics = z.infer<typeof clinicAnalyticsSchema>;

export const listOf = <T>(schema: z.ZodType<T>) =>
  z.union([z.array(schema), loose({ items: z.array(schema) }).transform((v) => v.items)]);

export type PatientOption = {
  profileId: string;
  patientName: string | null;
  startsAt: string;
  reason: string | null;
};

export const patientOptions = (appointments: Appointment[]): PatientOption[] => {
  const seen = new Set<string>();
  const options: PatientOption[] = [];
  const sorted = [...appointments].sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  for (const appointment of sorted) {
    if (!appointment.profile_id || seen.has(appointment.profile_id)) continue;
    seen.add(appointment.profile_id);
    options.push({
      profileId: appointment.profile_id,
      patientName: appointment.patient_name ?? null,
      startsAt: appointment.starts_at,
      reason: appointment.reason ?? null,
    });
  }
  return options;
};

export type ProfessionalGate = 'none' | 'pending' | 'rejected' | 'verified';
export const professionalGate = (professional: Professional | null | undefined): ProfessionalGate =>
  professional ? professional.status : 'none';

export type QueuePosition = {
  ahead: number;
  estimatedWaitMinutes: number | null;
  yourTurn: boolean;
  soon: boolean;
};

export const queuePosition = (
  today: QueueToday | undefined,
  myNumber: number | null | undefined,
): QueuePosition => {
  if (!today || myNumber == null) {
    return { ahead: 0, estimatedWaitMinutes: null, yourTurn: false, soon: false };
  }
  const waiting = today.waiting.length > 0
    ? today.waiting
    : today.tokens.filter((token) => token.status === 'waiting').map((token) => token.number);
  const ahead = waiting.filter((number) => number < myNumber).length;
  const current = today.current_number ?? null;
  const yourTurn = current === myNumber;
  const perVisit = today.average_visit_minutes ?? null;
  const estimatedWaitMinutes = yourTurn
    ? 0
    : today.estimated_wait_minutes != null && ahead === 0
      ? today.estimated_wait_minutes
      : perVisit != null
        ? Math.round(ahead * perVisit)
        : null;
  return { ahead, estimatedWaitMinutes, yourTurn, soon: !yourTurn && ahead <= 3 };
};

export type LiveTokenState = {
  currentNumber: number | null;
  waiting: number[];
  lastEventAt: number | null;
};

export type LiveTokenAction =
  | { type: 'snapshot'; currentNumber: number | null; waiting: number[]; at: number }
  | { type: 'broadcast'; currentNumber: number | null; waiting?: number[]; at: number };

export const liveTokenReducer = (state: LiveTokenState, action: LiveTokenAction): LiveTokenState => {
  if (state.lastEventAt !== null && action.at < state.lastEventAt) {
    return state;
  }
  return {
    currentNumber: action.currentNumber,
    waiting: action.waiting ?? state.waiting,
    lastEventAt: action.at,
  };
};

export const ADULT_TEETH: readonly number[] = [
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28,
  48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38,
];
export const CHILD_TEETH: readonly number[] = [
  55, 54, 53, 52, 51, 61, 62, 63, 64, 65,
  85, 84, 83, 82, 81, 71, 72, 73, 74, 75,
];

export const isValidTooth = (tooth: number, child: boolean): boolean =>
  (child ? CHILD_TEETH : ADULT_TEETH).includes(tooth);

export type BookingInput = {
  profileId: string | null;
  professionalId: string | null;
  date: string;
  time: string;
  reason: string;
};

export const validateBooking = (input: BookingInput, now: Date): string | null => {
  if (!input.profileId) return 'profileRequired';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return 'dateInvalid';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) return 'timeInvalid';
  const starts = new Date(`${input.date}T${input.time}:00`);
  if (Number.isNaN(starts.getTime())) return 'dateInvalid';
  if (starts.getTime() <= now.getTime()) return 'pastTime';
  return null;
};

export const bookingStartsAt = (input: BookingInput): string =>
  new Date(`${input.date}T${input.time}:00`).toISOString();

export const planTotals = (items: PlanItem[]): { sittings: number; cost: number } => ({
  sittings: items.reduce((sum, item) => sum + Math.max(0, item.sittings), 0),
  cost: items.reduce((sum, item) => sum + Math.max(0, item.estimated_cost), 0),
});

export const planItems = (plan: DentalPlan): PlanItem[] =>
  plan.items.length > 0
    ? plan.items
    : plan.sittings.map((sitting) => ({
        tooth: sitting.teeth[0] ?? null,
        procedure: sitting.procedure,
        sittings: 1,
        estimated_cost: 0,
      }));
