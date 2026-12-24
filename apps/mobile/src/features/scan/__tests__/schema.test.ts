import { medicineFormSchema } from '@/features/medicines/schema';

import {
  allConfirmed,
  extractionSchema,
  toReviewFormValues,
  writtenOnPaper,
  type ExtractedItem,
} from '../schema';

const item = (overrides: Partial<ExtractedItem>): ExtractedItem => ({
  raw_text: 'Examplefen 200 mg twice a day after food 5 days',
  name: 'Examplefen',
  strength: '200 mg',
  frequency: 'twice a day',
  timing: 'after food',
  duration_days: 5,
  confidence: 'high',
  ...overrides,
});

describe('toReviewFormValues', () => {
  it('prefills read fields and never guesses the frequency', () => {
    const values = toReviewFormValues(item({}));
    expect(values.name).toBe('Examplefen');
    expect(values.strength).toBe('200 mg');
    expect(values.durationDays).toBe('5');
    expect(values.timing).toBe('after_food');
    expect(values.frequency).toBe('');
    expect(values.confirmed).toBe(false);
  });

  it('leaves unreadable fields empty', () => {
    const values = toReviewFormValues(
      item({ name: null, strength: null, timing: null, duration_days: null, frequency: null }),
    );
    expect(values.name).toBe('');
    expect(values.strength).toBe('');
    expect(values.timing).toBe('');
    expect(values.durationDays).toBe('');
  });

  it('does not accept a form with an empty frequency', () => {
    const result = medicineFormSchema.safeParse({ ...toReviewFormValues(item({})), confirmed: true });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('medicines.errors.frequencyRequired');
  });

  it('accepts the form once the frequency is chosen and confirmed', () => {
    const result = medicineFormSchema.safeParse({
      ...toReviewFormValues(item({})),
      frequency: 'twice_daily',
      times: ['08:00', '20:00'],
      confirmed: true,
    });
    expect(result.success).toBe(true);
  });
});

describe('writtenOnPaper', () => {
  it('joins the raw frequency and timing', () => {
    expect(writtenOnPaper(item({}))).toBe('twice a day · after food');
  });

  it('is null when neither was read', () => {
    expect(writtenOnPaper(item({ frequency: null, timing: null }))).toBeNull();
  });
});

describe('allConfirmed', () => {
  it('needs every kept medicine confirmed', () => {
    expect(allConfirmed({ 0: {} }, [0, 1])).toBe(false);
    expect(allConfirmed({ 0: {}, 1: {} }, [0, 1])).toBe(true);
    expect(allConfirmed({}, [])).toBe(false);
  });
});

describe('extractionSchema', () => {
  it('parses a pending extraction without a result', () => {
    const parsed = extractionSchema.parse({
      id: 'e1',
      document_id: 'd1',
      status: 'pending',
      cached: false,
      provider: 'mock',
      result: null,
      error: null,
      created_at: '2026-01-01T00:00:00Z',
    });
    expect(parsed.status).toBe('pending');
  });
});
