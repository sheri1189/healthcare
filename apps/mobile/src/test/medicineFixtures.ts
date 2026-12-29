import type { Frequency } from '@/features/medicines/dosePlan';
import type { MedicineEntry, PrescriptionSource, VerificationStatus } from '@/features/medicines/schema';

export const entryOf = (
  overrides: Partial<{
    frequency: Frequency;
    times: string[];
    intervalHours: number | null;
    weekday: number | null;
    startDate: string;
    endDate: string | null;
    active: boolean;
    scheduleId: string;
    name: string;
    source: PrescriptionSource;
    verificationStatus: VerificationStatus;
    isSample: boolean;
  }> = {},
): MedicineEntry => {
  const frequency = overrides.frequency ?? 'twice_daily';
  return {
    prescriptionId: 'p1',
    source: overrides.source ?? 'manual',
    verificationStatus: overrides.verificationStatus ?? 'unverified',
    reviewRequestedAt: null,
    isSample: overrides.isSample ?? false,
    item: {
      id: `i-${overrides.scheduleId ?? 's1'}`,
      name: overrides.name ?? 'Samplecillin',
      strength: '500 mg',
      frequency,
      interval_hours: overrides.intervalHours ?? null,
      weekday: overrides.weekday ?? null,
      timing: null,
      duration_days: null,
      quantity: null,
      refill_estimate_days: null,
      confirmed_at: '2026-03-01T00:00:00Z',
      schedule: {
        id: overrides.scheduleId ?? 's1',
        times: overrides.times ?? ['08:00', '20:00'],
        start_date: overrides.startDate ?? '2026-03-10',
        end_date: overrides.endDate ?? null,
        active: overrides.active ?? true,
      },
    },
  };
};
