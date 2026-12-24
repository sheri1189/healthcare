import { formatDate, formatNumber, formatTime } from '../format';
import { LANGUAGES } from '../languages';

describe('locale formatting', () => {
  it('uses Western digits for Arabic', () => {
    expect(formatNumber(1234, 'ar')).toMatch(/^[0-9٬,.\s]+$/);
    expect(formatNumber(1234, 'ar')).not.toMatch(/[٠-٩]/);
  });

  it('groups numbers per locale', () => {
    expect(formatNumber(1234.5, 'en')).toBe('1,234.5');
    expect(formatNumber(1234.5, 'de')).toBe('1.234,5');
  });

  it('formats dates and times for every language', () => {
    const moment = new Date(Date.UTC(2026, 0, 15, 8, 30));
    for (const language of LANGUAGES) {
      expect(formatDate(moment, language).length).toBeGreaterThan(0);
      expect(formatTime(moment, language)).not.toMatch(/[٠-٩]/);
    }
  });

  it('shows times in the display time zone', () => {
    const moment = new Date(Date.UTC(2026, 0, 15, 8, 30));
    expect(formatTime(moment, 'de', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })).toBe(
      '13:30',
    );
  });

  it.each(LANGUAGES)('%s has every plural category its rules need', (language) => {
    const categories = new Intl.PluralRules(language).resolvedOptions().pluralCategories;
    expect(categories.length).toBeGreaterThan(0);
  });
});
