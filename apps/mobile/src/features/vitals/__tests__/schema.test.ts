import { toVitalPayload, vitalFormSchema, type VitalFormValues } from '../schema';

const check = (values: VitalFormValues) => vitalFormSchema.safeParse(values);
const message = (values: VitalFormValues) => {
  const result = check(values);
  return result.success ? null : result.error.issues[0].message;
};

describe('vital form schema', () => {
  it('accepts valid blood pressure', () => {
    expect(check({ type: 'blood_pressure', value1: '120', value2: '80' }).success).toBe(true);
  });

  it('requires the second value for blood pressure', () => {
    expect(message({ type: 'blood_pressure', value1: '120', value2: '' })).toBe(
      'vitals.errors.valueRequired',
    );
  });

  it('requires systolic above diastolic', () => {
    expect(message({ type: 'blood_pressure', value1: '80', value2: '90' })).toBe(
      'vitals.errors.pressureOrder',
    );
  });

  it('rejects out of range values', () => {
    expect(message({ type: 'blood_pressure', value1: '500', value2: '80' })).toBe(
      'vitals.errors.systolicRange',
    );
    expect(message({ type: 'sugar', value1: '5', value2: '' })).toBe('vitals.errors.sugarRange');
    expect(message({ type: 'weight', value1: '900', value2: '' })).toBe('vitals.errors.weightRange');
  });

  it('rejects empty and non numeric input', () => {
    expect(message({ type: 'weight', value1: '', value2: '' })).toBe('vitals.errors.valueRequired');
    expect(message({ type: 'weight', value1: 'abc', value2: '' })).toBe('vitals.errors.valueRequired');
  });

  it('accepts a decimal comma', () => {
    expect(check({ type: 'weight', value1: '68,5', value2: '' }).success).toBe(true);
    expect(toVitalPayload({ type: 'weight', value1: '68,5', value2: '' })).toEqual({
      type: 'weight',
      value_1: 68.5,
    });
  });

  it('builds a blood pressure payload with both values', () => {
    expect(toVitalPayload({ type: 'blood_pressure', value1: '120', value2: '80' })).toEqual({
      type: 'blood_pressure',
      value_1: 120,
      value_2: 80,
    });
  });
});
