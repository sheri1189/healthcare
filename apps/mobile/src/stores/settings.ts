import { create } from 'zustand';

import { readString, writeString } from '@/lib/storage';

export type Language = 'en' | 'ur' | 'pa';
export type ThemePreference = 'system' | 'light' | 'dark';

export const LANGUAGES: readonly Language[] = ['en', 'ur', 'pa'];
export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

const LANGUAGE_KEY = 'shifora.language';
const THEME_KEY = 'shifora.theme';

export const isLanguage = (value: string | null): value is Language =>
  value !== null && (LANGUAGES as readonly string[]).includes(value);

export const isThemePreference = (value: string | null): value is ThemePreference =>
  value !== null && (THEME_PREFERENCES as readonly string[]).includes(value);

type SettingsState = {
  language: Language;
  languageChosen: boolean;
  themePreference: ThemePreference;
  setLanguage: (language: Language) => void;
  setThemePreference: (preference: ThemePreference) => void;
};

const storedLanguage = readString(LANGUAGE_KEY);
const storedTheme = readString(THEME_KEY);

export const useSettings = create<SettingsState>((set) => ({
  language: isLanguage(storedLanguage) ? storedLanguage : 'en',
  languageChosen: isLanguage(storedLanguage),
  themePreference: isThemePreference(storedTheme) ? storedTheme : 'system',
  setLanguage: (language) => {
    writeString(LANGUAGE_KEY, language);
    set({ language, languageChosen: true });
  },
  setThemePreference: (themePreference) => {
    writeString(THEME_KEY, themePreference);
    set({ themePreference });
  },
}));
