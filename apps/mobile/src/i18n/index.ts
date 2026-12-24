import i18n, { changeLanguage as changeI18nLanguage, use as registerPlugin } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { useSettings, type Language } from '@/stores/settings';

import { prepareDirection, reloadApp } from './rtl';
import en from './locales/en.json';
import pa from './locales/pa.json';
import ur from './locales/ur.json';

export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  ur: 'اردو',
  pa: 'پنجابی',
};

if (!i18n.isInitialized) {
  void registerPlugin(initReactI18next).init({
    resources: {
      en: { translation: en },
      ur: { translation: ur },
      pa: { translation: pa },
    },
    lng: useSettings.getState().language,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    returnNull: false,
    react: { useSuspense: false },
  });
  prepareDirection(useSettings.getState().language);
}

export const changeLanguage = async (language: Language): Promise<void> => {
  useSettings.getState().setLanguage(language);
  await changeI18nLanguage(language);
  const needsReload = prepareDirection(language);
  if (needsReload) {
    await reloadApp();
  }
};

export default i18n;
