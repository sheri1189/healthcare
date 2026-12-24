import { isThemePreference, useSettings } from '../settings';
import { isLanguage } from '@/i18n/languages';

describe('settings store', () => {
  it('validates language values', () => {
    expect(isLanguage('ar')).toBe(true);
    expect(isLanguage('ur')).toBe(false);
    expect(isLanguage(null)).toBe(false);
  });

  it('validates theme values', () => {
    expect(isThemePreference('dark')).toBe(true);
    expect(isThemePreference('sepia')).toBe(false);
  });

  it('stores language and marks it as chosen', () => {
    useSettings.getState().setLanguage('de');
    expect(useSettings.getState().language).toBe('de');
    expect(useSettings.getState().languageChosen).toBe(true);
    expect(globalThis.localStorage.getItem('shifora.language')).toBe('de');
  });

  it('stores theme preference', () => {
    useSettings.getState().setThemePreference('dark');
    expect(useSettings.getState().themePreference).toBe('dark');
    expect(globalThis.localStorage.getItem('shifora.theme')).toBe('dark');
  });
});
