import { changeLanguage, t } from 'i18next';

import '@/i18n';
import type { MedicineItem } from '@/features/medicines/schema';

import { buildSpokenText, voiceMatches } from '../spoken';

const item: MedicineItem = {
  id: 'i1',
  name: 'Examplefen',
  strength: '200 mg',
  frequency: 'twice_daily',
  interval_hours: null,
  weekday: null,
  timing: 'after_food',
  duration_days: 5,
  confirmed_at: '2026-01-01T00:00:00Z',
  schedule: { id: 's1', times: ['08:00', '20:00'], start_date: '2026-01-01', end_date: null, active: true },
};

describe('buildSpokenText', () => {
  it('uses only the confirmed fields in English', async () => {
    await changeLanguage('en');
    const text = buildSpokenText(item, t);
    expect(text).toBe(
      'Medicine: Examplefen. Strength: 200 mg. As you entered it: Twice a day, at 08:00, 20:00. Timing: After food. For 5 days. Please check this against your paper prescription.',
    );
  });

  it('omits fields that are empty', async () => {
    await changeLanguage('en');
    const text = buildSpokenText(
      { ...item, strength: null, timing: null, duration_days: null, frequency: 'as_needed', schedule: null },
      t,
    );
    expect(text).not.toContain('Strength');
    expect(text).not.toContain('Timing');
    expect(text).not.toContain('For ');
    expect(text).toContain('Only when needed');
  });

  it('builds a sentence in every language without leftover placeholders', async () => {
    for (const language of ['en', 'de', 'ar', 'fr', 'es', 'tr']) {
      await changeLanguage(language);
      const text = buildSpokenText(item, t);
      expect(text).toContain('Examplefen');
      expect(text).toContain('200 mg');
      expect(text).not.toContain('{{');
      expect(text).toContain('08:00');
    }
    await changeLanguage('en');
  });
});

describe('voiceMatches', () => {
  it('matches by language prefix', () => {
    expect(voiceMatches('en-US', 'en')).toBe(true);
    expect(voiceMatches('ar_SA', 'ar')).toBe(true);
    expect(voiceMatches('de-DE', 'fr')).toBe(false);
  });
});
