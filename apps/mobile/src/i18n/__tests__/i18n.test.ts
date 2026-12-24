import en from '../locales/en.json';
import pa from '../locales/pa.json';
import ur from '../locales/ur.json';
import { isRtlLanguage } from '../rtl';

const flatten = (value: unknown, prefix = ''): string[] => {
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
      flatten(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [prefix];
};

describe('i18n', () => {
  it('has the same keys in every language', () => {
    const base = flatten(en).sort();
    expect(flatten(ur).sort()).toEqual(base);
    expect(flatten(pa).sort()).toEqual(base);
  });

  it('treats Urdu and Punjabi as right to left', () => {
    expect(isRtlLanguage('ur')).toBe(true);
    expect(isRtlLanguage('pa')).toBe(true);
    expect(isRtlLanguage('en')).toBe(false);
  });
});
