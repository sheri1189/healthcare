import { isLanguage, isThemePreference, useSettings } from '../settings';

describe('settings store', () => {
  it('validates language values', () => {
    expect(isLanguage('ur')).toBe(true);
    expect(isLanguage('fr')).toBe(false);
    expect(isLanguage(null)).toBe(false);
  });

  it('validates theme values', () => {
    expect(isThemePreference('dark')).toBe(true);
    expect(isThemePreference('sepia')).toBe(false);
  });

  it('stores language and marks it as chosen', () => {
    useSettings.getState().setLanguage('pa');
    expect(useSettings.getState().language).toBe('pa');
    expect(useSettings.getState().languageChosen).toBe(true);
    expect(globalThis.localStorage.getItem('shifora.language')).toBe('pa');
  });

  it('stores theme preference', () => {
    useSettings.getState().setThemePreference('dark');
    expect(useSettings.getState().themePreference).toBe('dark');
    expect(globalThis.localStorage.getItem('shifora.theme')).toBe('dark');
  });
});
