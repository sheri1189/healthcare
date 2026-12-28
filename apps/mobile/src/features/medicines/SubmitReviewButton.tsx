import { ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Text, useToast } from '@/components/ui';

import { useSubmitReview } from './api';

type Props = {
  profileId: string;
  prescriptionId: string;
  reviewRequestedAt: string | null;
};

export function SubmitReviewButton({ profileId, prescriptionId, reviewRequestedAt }: Props) {
  const { t } = useTranslation();
  const toast = useToast();
  const submit = useSubmitReview(profileId);
  const [requested, setRequested] = useState(reviewRequestedAt !== null);

  if (requested) {
    return (
      <Text variant="small" tone="secondary" accessibilityLiveRegion="polite">
        {t('medicines.review.requested')}
      </Text>
    );
  }

  const onPress = async () => {
    try {
      await submit.mutateAsync(prescriptionId);
      setRequested(true);
      toast.show(t('medicines.review.requested'), 'success');
    } catch {
      toast.show(t('medicines.review.error'), 'danger');
    }
  };

  return (
    <>
      <Text variant="small" tone="secondary">
        {t('medicines.review.body')}
      </Text>
      <Button
        label={t('medicines.review.submit')}
        icon={ShieldCheck}
        variant="outline"
        loading={submit.isPending}
        onPress={() => void onPress()}
      />
    </>
  );
}
