import {
  emptyMedicineForm,
  medicineFormSchema,
  normalizeTime,
  toMedicineFormValues,
  toMedicinePayload,
} from '../schema';

import { entryOf } from '@/test/medicineFixtures';

const valid = { ...emptyMedicineForm, name: 'Samplecillin', confirmed: true };

const issues = (values: object): string[] => {
  const result = medicineFormSchema.safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('medicine form', () => {
  it('normalizes times', () => {
    expect(normalizeTime('8:05')).toBe('08:05');
    expect(normalizeTime('08:00')).toBe('08:00');
    expect(normalizeTime('24:00')).toBeNull();
    expect(normalizeTime('8:5')).toBeNull();
    expect(normalizeTime('abc')).toBeNull();
  });

  it('accepts a valid form', () => {
    expect(issues(valid)).toEqual([]);
  });

  it('requires a name and the confirmation', () => {
    expect(issues({ ...valid, name: ' ' })).toContain('medicines.errors.nameRequired');
    expect(issues({ ...valid, confirmed: false })).toContain('medicines.errors.confirmRequired');
  });

  it('validates the number and shape of times', () => {
    expect(issues({ ...valid, frequency: 'twice_daily', times: ['08:00'] })).toContain(
      'medicines.errors.timeInvalid',
    );
    expect(issues({ ...valid, frequency: 'twice_daily', times: ['08:00', '8:00'] })).toContain(
      'medicines.errors.timesSame',
    );
    expect(issues({ ...valid, times: ['25:00'] })).toContain('medicines.errors.timeInvalid');
    expect(issues({ ...valid, frequency: 'as_needed', times: [] })).toEqual([]);
  });

  it('validates the duration', () => {
    expect(issues({ ...valid, durationDays: '0' })).toContain('medicines.errors.durationInvalid');
    expect(issues({ ...valid, durationDays: '400' })).toContain('medicines.errors.durationInvalid');
    expect(issues({ ...valid, durationDays: '2.5' })).toContain('medicines.errors.durationInvalid');
    expect(issues({ ...valid, durationDays: '7' })).toEqual([]);
  });

  it('validates and carries the quantity', () => {
    expect(issues({ ...valid, quantity: '0' })).toContain('medicines.errors.quantityInvalid');
    expect(issues({ ...valid, quantity: '2.5' })).toContain('medicines.errors.quantityInvalid');
    expect(toMedicinePayload({ ...valid, quantity: '30' }).quantity).toBe(30);
  });

  it('builds payloads per frequency', () => {
    expect(toMedicinePayload({ ...valid, strength: ' 500 mg ', durationDays: '5' })).toEqual({
      name: 'Samplecillin',
      strength: '500 mg',
      frequency: 'once_daily',
      times: ['08:00'],
      interval_hours: null,
      weekday: null,
      timing: null,
      duration_days: 5,
      quantity: null,
    });
    const interval = toMedicinePayload({
      ...valid,
      frequency: 'every_n_hours',
      times: ['6:30'],
      intervalHours: '6',
    });
    expect(interval.interval_hours).toBe(6);
    expect(interval.times).toEqual(['06:30']);
    const weekly = toMedicinePayload({ ...valid, frequency: 'weekly', weekday: '3' });
    expect(weekly.weekday).toBe(3);
    const asNeeded = toMedicinePayload({ ...valid, frequency: 'as_needed', times: ['08:00'] });
    expect(asNeeded.times).toEqual([]);
  });

  it('loads an existing item into the form without the confirmation', () => {
    const values = toMedicineFormValues(entryOf().item);
    expect(values.times).toEqual(['08:00', '20:00']);
    expect(values.confirmed).toBe(false);
  });
});
