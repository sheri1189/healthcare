import { CircleCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Button, Reveal, Text } from '@/components/ui';
import type { MedicineItem } from '@/features/medicines/schema';
import { SubmitReviewButton } from '@/features/medicines/SubmitReviewButton';
import { VerificationBadge } from '@/features/medicines/VerificationBadge';
import { ReadAloud } from '@/features/speech/ReadAloud';

import { SampleBanner } from './SampleBanner';

type Props = {
  items: MedicineItem[];
  profileId?: string;
  prescriptionId?: string;
  reviewRequestedAt?: string | null;
  isSample?: boolean;
  onDone: () => void;
};

export function SavedMedicines({
  items,
  profileId,
  prescriptionId,
  reviewRequestedAt = null,
  isSample = false,
  onDone,
}: Props) {
  const { t } = useTranslation();
  return (
    <>
      <Text variant="title" weight="bold" accessibilityRole="header">
        {t('scan.review.savedTitle')}
      </Text>
      <Text tone="secondary">{t('scan.review.savedBody')}</Text>
      {isSample ? <SampleBanner /> : null}
      <VerificationBadge source="ai" verificationStatus="unverified" />
      {items.map((item, index) => (
        <Reveal key={item.id} index={index}>
          <ReadAloud item={item} />
        </Reveal>
      ))}
      {profileId && prescriptionId ? (
        <SubmitReviewButton
          profileId={profileId}
          prescriptionId={prescriptionId}
          reviewRequestedAt={reviewRequestedAt}
        />
      ) : null}
      <Button label={t('scan.review.done')} icon={CircleCheck} size="lg" onPress={onDone} />
    </>
  );
}
