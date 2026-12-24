import { create } from 'zustand';

import { detectDeviceLanguage, isLanguage, type Language } from '@/i18n/languages';
import { readString, writeString } from '@/lib/storage';

export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

const LANGUAGE_KEY = 'shifora.language';
const THEME_KEY = 'shifora.theme';

export const isThemePreference = (value: string | null): value is ThemePreference =>
  value !== null && (THEME_PREFERENCES as readonly string[]).includes(value);

type SettingsState = {
  language: Language;
  languageChosen: boolean;
  detectedLanguage: Language;
  themePreference: ThemePreference;
  setLanguage: (language: Language) => void;
  setThemePreference: (preference: ThemePreference) => void;
};

const storedLanguage = readString(LANGUAGE_KEY);
const storedTheme = readString(THEME_KEY);
const detectedLanguage = detectDeviceLanguage();

export const useSettings = create<SettingsState>((set) => ({
  language: isLanguage(storedLanguage) ? storedLanguage : detectedLanguage,
  languageChosen: isLanguage(storedLanguage),
  detectedLanguage,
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
