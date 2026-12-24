import ar from '../locales/ar.json';
import de from '../locales/de.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import tr from '../locales/tr.json';
import { LANGUAGES } from '../languages';
import { isRtlLanguage } from '../rtl';

const flatten = (value: unknown, prefix = ''): string[] => {
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
      flatten(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [prefix];
};

const locales = { en, de, ar, fr, es, tr };

describe('i18n', () => {
  it('has the same keys in every language', () => {
    const base = flatten(en).sort();
    for (const language of LANGUAGES) {
      expect(flatten(locales[language]).sort()).toEqual(base);
    }
  });

  it('has no empty translations', () => {
    for (const language of LANGUAGES) {
      const values = JSON.stringify(locales[language]);
      expect(values).not.toContain('""');
    }
  });

  it('treats only Arabic as right to left', () => {
    expect(isRtlLanguage('ar')).toBe(true);
    for (const language of LANGUAGES.filter((item) => item !== 'ar')) {
      expect(isRtlLanguage(language)).toBe(false);
    }
  });
});
