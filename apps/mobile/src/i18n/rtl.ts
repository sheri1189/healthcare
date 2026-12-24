import * as Updates from 'expo-updates';
import { DevSettings, I18nManager } from 'react-native';

import { readString, writeString } from '@/lib/storage';

import { LANGUAGE_INFO, type Language } from './languages';

const RELOAD_ATTEMPT_KEY = 'shifora.directionReloadFor';

export const isRtlLanguage = (language: Language): boolean => LANGUAGE_INFO[language].rtl;

const directionOf = (language: Language): 'rtl' | 'ltr' => (isRtlLanguage(language) ? 'rtl' : 'ltr');

export const prepareDirection = (language: Language): boolean => {
  const rtl = isRtlLanguage(language);
  I18nManager.allowRTL(true);
  if (I18nManager.isRTL !== rtl) {
    I18nManager.forceRTL(rtl);
    return true;
  }
  return false;
};

export const directionMatches = (language: Language): boolean =>
  I18nManager.isRTL === isRtlLanguage(language);

export const startupReloadAllowed = (language: Language): boolean => {
  if (directionMatches(language)) {
    writeString(RELOAD_ATTEMPT_KEY, '');
    return false;
  }
  return readString(RELOAD_ATTEMPT_KEY) !== directionOf(language);
};

export const reloadApp = async (language: Language): Promise<void> => {
  writeString(RELOAD_ATTEMPT_KEY, directionOf(language));
  try {
    await Updates.reloadAsync();
  } catch {
    DevSettings.reload();
  }
};

export const resetReloadAttempt = (): void => writeString(RELOAD_ATTEMPT_KEY, '');
