import type { TFunction } from 'i18next';

import type { Language } from '@/i18n/languages';
import type { MedicineItem } from '@/features/medicines/schema';

export const SPEECH_LOCALES: Record<Language, string> = {
  en: 'en-US',
  de: 'de-DE',
  ar: 'ar-SA',
  fr: 'fr-FR',
  es: 'es-ES',
  tr: 'tr-TR',
};

export const voiceMatches = (voiceLanguage: string, language: Language): boolean =>
  voiceLanguage.toLowerCase().replace('_', '-').split('-')[0] === language;

const howOften = (item: MedicineItem, t: TFunction): string => {
  const times = item.schedule?.times.join(', ') ?? '';
  switch (item.frequency) {
    case 'every_n_hours':
      return times
        ? t('speech.everyHoursAt', { hours: item.interval_hours ?? 0, times })
        : t('speech.everyHours', { hours: item.interval_hours ?? 0 });
    case 'weekly':
      return t('speech.weeklyAt', {
        day: t(`medicines.weekday.${item.weekday ?? 0}`),
        times,
      });
    case 'as_needed':
      return t('medicines.frequency.as_needed');
    default:
      return times
        ? t('speech.frequencyAt', { frequency: t(`medicines.frequency.${item.frequency}`), times })
        : t(`medicines.frequency.${item.frequency}`);
  }
};

export const buildSpokenText = (item: MedicineItem, t: TFunction): string => {
  const sentences = [t('speech.medicine', { name: item.name })];
  if (item.strength) {
    sentences.push(t('speech.strength', { strength: item.strength }));
  }
  sentences.push(t('speech.how', { how: howOften(item, t) }));
  if (item.timing) {
    sentences.push(t('speech.timing', { timing: t(`medicines.timing.${item.timing}`) }));
  }
  if (item.duration_days) {
    sentences.push(t('speech.duration', { days: item.duration_days }));
  }
  sentences.push(t('speech.closing'));
  return sentences.join(' ');
};
