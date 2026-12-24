import { getLocales } from 'expo-localization';

import {
  detectDeviceLanguage,
  isLanguage,
  LANGUAGES,
  normalizeForSearch,
  searchLanguages,
} from '../languages';

const mockedLocales = getLocales as jest.Mock;

describe('languages', () => {
  it('supports the six languages and rejects removed ones', () => {
    expect(LANGUAGES).toEqual(['en', 'de', 'ar', 'fr', 'es', 'tr']);
    expect(isLanguage('ur')).toBe(false);
    expect(isLanguage('pa')).toBe(false);
  });

  it('finds languages by native name, English name, code and without diacritics', () => {
    expect(searchLanguages('turk').map((item) => item.code)).toEqual(['tr']);
    expect(searchLanguages('Türkçe').map((item) => item.code)).toEqual(['tr']);
    expect(searchLanguages('german').map((item) => item.code)).toEqual(['de']);
    expect(searchLanguages('francais').map((item) => item.code)).toEqual(['fr']);
    expect(searchLanguages('espanol').map((item) => item.code)).toEqual(['es']);
    expect(searchLanguages('العربية').map((item) => item.code)).toEqual(['ar']);
    expect(searchLanguages('').length).toBe(6);
    expect(searchLanguages('zzz')).toEqual([]);
  });

  it('normalizes diacritics', () => {
    expect(normalizeForSearch('  Français ')).toBe('francais');
  });

  it('detects the device language and falls back to English', () => {
    mockedLocales.mockReturnValueOnce([{ languageCode: 'de', languageTag: 'de-DE' }]);
    expect(detectDeviceLanguage()).toBe('de');
    mockedLocales.mockReturnValueOnce([
      { languageCode: 'ja', languageTag: 'ja-JP' },
      { languageCode: 'ar', languageTag: 'ar-SA' },
    ]);
    expect(detectDeviceLanguage()).toBe('ar');
    mockedLocales.mockReturnValueOnce([{ languageCode: 'ja', languageTag: 'ja-JP' }]);
    expect(detectDeviceLanguage()).toBe('en');
    mockedLocales.mockImplementationOnce(() => {
      throw new Error('unavailable');
    });
    expect(detectDeviceLanguage()).toBe('en');
  });
});
