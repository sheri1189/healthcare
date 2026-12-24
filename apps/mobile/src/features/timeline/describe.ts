import type { LucideIcon } from 'lucide-react-native';
import { FileText, HeartPulse, Pill } from 'lucide-react-native';
import type { TFunction } from 'i18next';

import type { TimelineEvent } from './schema';

export const iconFor = (event: TimelineEvent): LucideIcon => {
  if (event.kind === 'document') return FileText;
  if (event.kind === 'vital') return HeartPulse;
  return Pill;
};

export const titleFor = (event: TimelineEvent, t: TFunction): string => {
  if (event.kind === 'document') {
    return t(`timeline.document.${event.title}`, { defaultValue: t('timeline.document.other') });
  }
  if (event.kind === 'vital') {
    return t(`vitals.types.${event.title}`, { defaultValue: event.title });
  }
  return t('timeline.medicine');
};

export const routeFor = (event: TimelineEvent): { pathname: string; params?: Record<string, string> } => {
  if (event.kind === 'document') {
    return { pathname: '/document', params: { id: event.id } };
  }
  if (event.kind === 'vital') {
    return { pathname: '/vitals' };
  }
  return { pathname: '/medicines' };
};
