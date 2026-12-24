import type { TFunction } from 'i18next';

import type { MedicineItem } from './schema';

export const describeSchedule = (item: MedicineItem, t: TFunction): string => {
  const label = t(`medicines.frequency.${item.frequency}`);
  const times = item.schedule?.times.join(', ') ?? '';
  switch (item.frequency) {
    case 'every_n_hours':
      return `${t('medicines.everyHours', { count: item.interval_hours ?? 0 })} · ${times}`;
    case 'weekly':
      return `${t(`medicines.weekday.${item.weekday ?? 0}`)} · ${times}`;
    case 'as_needed':
      return label;
    default:
      return `${label} · ${times}`;
  }
};
