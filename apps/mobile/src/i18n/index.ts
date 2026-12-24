import i18n, { changeLanguage as changeI18nLanguage, use as registerPlugin } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { useSettings } from '@/stores/settings';

import { DEFAULT_LANGUAGE, type Language } from './languages';
import ar from './locales/ar.json';
import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import tr from './locales/tr.json';
import { prepareDirection, reloadAllowed, reloadApp } from './rtl';

export const resources = {
  en: { translation: en },
  de: { translation: de },
  ar: { translation: ar },
  fr: { translation: fr },
  es: { translation: es },
  tr: { translation: tr },
} as const;

if (!i18n.isInitialized) {
  void registerPlugin(initReactI18next).init({
    resources,
    lng: useSettings.getState().language,
    fallbackLng: DEFAULT_LANGUAGE,
    interpolation: { escapeValue: false },
    returnNull: false,
    react: { useSuspense: false },
  });
  if (prepareDirection(useSettings.getState().language) && reloadAllowed()) {
    void reloadApp();
  }
}

export const changeLanguage = async (language: Language): Promise<boolean> => {
  useSettings.getState().setLanguage(language);
  await changeI18nLanguage(language);
  const needsReload = prepareDirection(language);
  if (needsReload) {
    await reloadApp();
  }
  return needsReload;
};

export default i18n;
