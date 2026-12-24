import { useCallback, useMemo } from 'react';

import { DISPLAY_TIME_ZONE } from '@/config/app';
import { useSettings } from '@/stores/settings';

import { LANGUAGE_INFO, type Language } from './languages';

export const localeTagOf = (language: Language): string => LANGUAGE_INFO[language].localeTag;

export const formatNumber = (
  value: number,
  language: Language,
  options?: Intl.NumberFormatOptions,
): string => new Intl.NumberFormat(localeTagOf(language), options).format(value);

export const formatDate = (
  value: Date | number,
  language: Language,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
): string =>
  new Intl.DateTimeFormat(localeTagOf(language), {
    timeZone: DISPLAY_TIME_ZONE,
    ...options,
  }).format(value);

export const formatTime = (
  value: Date | number,
  language: Language,
  options: Intl.DateTimeFormatOptions = { timeStyle: 'short' },
): string => formatDate(value, language, options);

export const formatDateTime = (value: Date | number, language: Language): string =>
  formatDate(value, language, { dateStyle: 'medium', timeStyle: 'short' });

export function useFormat() {
  const language = useSettings((state) => state.language);

  const number = useCallback(
    (value: number, options?: Intl.NumberFormatOptions) => formatNumber(value, language, options),
    [language],
  );
  const date = useCallback(
    (value: Date | number, options?: Intl.DateTimeFormatOptions) =>
      formatDate(value, language, options),
    [language],
  );
  const time = useCallback(
    (value: Date | number, options?: Intl.DateTimeFormatOptions) =>
      formatTime(value, language, options),
    [language],
  );
  const dateTime = useCallback(
    (value: Date | number) => formatDateTime(value, language),
    [language],
  );

  return useMemo(() => ({ language, number, date, time, dateTime }), [language, number, date, time, dateTime]);
}
