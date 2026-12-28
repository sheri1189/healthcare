import { CircleCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Button, Reveal, Text } from '@/components/ui';
import type { MedicineItem } from '@/features/medicines/schema';
import { VerificationBadge } from '@/features/medicines/VerificationBadge';
import { ReadAloud } from '@/features/speech/ReadAloud';

type Props = {
  items: MedicineItem[];
  onDone: () => void;
};

export function SavedMedicines({ items, onDone }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <Text variant="title" weight="bold" accessibilityRole="header">
        {t('scan.review.savedTitle')}
      </Text>
      <Text tone="secondary">{t('scan.review.savedBody')}</Text>
      <VerificationBadge source="ai" verificationStatus="unverified" />
      {items.map((item, index) => (
        <Reveal key={item.id} index={index}>
          <ReadAloud item={item} />
        </Reveal>
      ))}
      <Button label={t('scan.review.done')} icon={CircleCheck} size="lg" onPress={onDone} />
    </>
  );
}
