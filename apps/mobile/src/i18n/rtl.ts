import { DevSettings, I18nManager } from 'react-native';
import * as Updates from 'expo-updates';

import type { Language } from '@/stores/settings';

const RTL_LANGUAGES: readonly Language[] = ['ur', 'pa'];

export const isRtlLanguage = (language: Language): boolean => RTL_LANGUAGES.includes(language);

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
  try {
    await Updates.reloadAsync();
  } catch {
    DevSettings.reload();
  }
};
