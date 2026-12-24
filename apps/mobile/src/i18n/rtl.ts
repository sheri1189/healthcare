import * as Updates from 'expo-updates';
import { DevSettings, I18nManager } from 'react-native';

import { readString, writeString } from '@/lib/storage';

import { LANGUAGE_INFO, type Language } from './languages';

const RELOAD_STAMP_KEY = 'shifora.directionReloadAt';
const RELOAD_GUARD_MS = 15000;

export const isRtlLanguage = (language: Language): boolean => LANGUAGE_INFO[language].rtl;

export const prepareDirection = (language: Language): boolean => {
  const rtl = isRtlLanguage(language);
  I18nManager.allowRTL(true);
  if (I18nManager.isRTL !== rtl) {
    I18nManager.forceRTL(rtl);
    return true;
  }
  return false;
};

export const reloadApp = async (): Promise<void> => {
  writeString(RELOAD_STAMP_KEY, String(Date.now()));
  try {
    await Updates.reloadAsync();
  } catch {
    DevSettings.reload();
  }
};

export const reloadAllowed = (): boolean => {
  const stamp = Number(readString(RELOAD_STAMP_KEY));
  return !Number.isFinite(stamp) || Date.now() - stamp > RELOAD_GUARD_MS;
};
