import { getLocales } from 'expo-localization';

export const LANGUAGES = ['en', 'de', 'ar', 'fr', 'es', 'tr'] as const;

export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = 'en';

export type LanguageInfo = {
  code: Language;
  nativeName: string;
  englishName: string;
  localeTag: string;
  rtl: boolean;
};

export const LANGUAGE_INFO: Record<Language, LanguageInfo> = {
  en: { code: 'en', nativeName: 'English', englishName: 'English', localeTag: 'en', rtl: false },
  de: { code: 'de', nativeName: 'Deutsch', englishName: 'German', localeTag: 'de', rtl: false },
  ar: {
    code: 'ar',
    nativeName: 'العربية',
    englishName: 'Arabic',
    localeTag: 'ar-u-nu-latn',
    rtl: true,
  },
  fr: { code: 'fr', nativeName: 'Français', englishName: 'French', localeTag: 'fr', rtl: false },
  es: { code: 'es', nativeName: 'Español', englishName: 'Spanish', localeTag: 'es', rtl: false },
  tr: { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', localeTag: 'tr', rtl: false },
};

export const isLanguage = (value: string | null | undefined): value is Language =>
  typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);

export const detectDeviceLanguage = (): Language => {
  try {
    for (const locale of getLocales()) {
      const code = locale.languageCode?.toLowerCase() ?? null;
      if (isLanguage(code)) {
        return code;
      }
    }
  } catch {
    return DEFAULT_LANGUAGE;
  }
  return DEFAULT_LANGUAGE;
};

export const normalizeForSearch = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u065f]/g, '')
    .toLowerCase()
    .trim();

export const searchLanguages = (query: string): LanguageInfo[] => {
  const needle = normalizeForSearch(query);
  const all = LANGUAGES.map((code) => LANGUAGE_INFO[code]);
  if (needle.length === 0) {
    return all;
  }
  return all.filter((info) =>
    [info.nativeName, info.englishName, info.code].some((field) =>
      normalizeForSearch(field).includes(needle),
    ),
  );
};
