import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, View } from 'react-native';

import { Badge, Button, Card, Input, Screen, ScreenHeader, Text, useToast } from '@/components/ui';
import { QueryState } from '@/features/clinic/QueryState';
import { usePharmacistQueue, useSubmitReview } from '@/features/network/api';
import type { ReviewDecision, ReviewItem } from '@/features/network/schema';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function ReviewDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ prescriptionId?: string }>();
  const queue = usePharmacistQueue();
  const submit = useSubmitReview();
  const item = (queue.data ?? []).find((entry) => entry.prescription_id === params.prescriptionId);
  const [edited, setEdited] = useState<{ id: string; fields: ReviewItem[] } | null>(null);
  const [note, setNote] = useState('');
  const [imageError, setImageError] = useState(false);
  const fields = edited && item && edited.id === item.prescription_id ? edited.fields : (item?.items ?? []);
  const setFields = (next: ReviewItem[]) => {
    if (item) setEdited({ id: item.prescription_id, fields: next });
  };

  const decide = async (decision: ReviewDecision) => {
    if (!item) return;
    try {
      await submit.mutateAsync({ prescriptionId: item.prescription_id, decision, items: fields, note });
      toast.show(t('network.decisionSaved'), 'success');
      router.back();
    } catch {
      toast.show(t('network.decisionError'), 'danger');
    }
  };

  const update = (index: number, key: keyof ReviewItem, value: string) =>
    setFields(fields.map((entry, i) => (i === index ? { ...entry, [key]: value } : entry)));

  return (
    <Screen
      header={
        <ScreenHeader title={t('network.review')} backLabel={t('common.back')} onBack={() => router.back()} />
      }
    >
      <Text tone="secondary">{t('network.identityHidden')}</Text>
      {item?.is_sample ? <Badge label={t('network.sampleData')} tone="warning" /> : null}
      <QueryState
        isPending={queue.isPending}
        isError={queue.isError}
        isEmpty={!queue.isPending && !item}
        emptyTitle={t('network.noQueueTitle')}
        emptyMessage={t('network.noQueueMessage')}
        onRetry={() => void queue.refetch()}
      >
        {item ? (
          <View style={styles.columns}>
            <Card style={styles.imageCard}>
              {item.image_url && !imageError ? (
                <Image
                  source={{ uri: item.image_url }}
                  resizeMode="contain"
                  accessibilityLabel={t('network.review')}
                  onError={() => setImageError(true)}
                  style={[styles.image, { backgroundColor: colors.surface }]}
                />
              ) : (
                <Text tone="secondary">{t('network.imageError')}</Text>
              )}
            </Card>
            <View style={styles.fields}>
              {fields.map((entry, index) => (
                <Card key={entry.id ?? index}>
                  {entry.raw_text ? (
                    <Text variant="small" tone="secondary">
                      {entry.raw_text}
                    </Text>
                  ) : null}
                  <Input
                    label={t('network.medicineName')}
                    value={entry.name ?? ''}
                    onChangeText={(value) => update(index, 'name', value)}
                  />
                  <Input
                    label={t('network.strength')}
                    value={entry.strength ?? ''}
                    onChangeText={(value) => update(index, 'strength', value)}
                  />
                  <Input
                    label={t('network.frequency')}
                    value={entry.frequency ?? ''}
                    onChangeText={(value) => update(index, 'frequency', value)}
                  />
                  <Input
                    label={t('network.timing')}
                    value={entry.timing ?? ''}
                    onChangeText={(value) => update(index, 'timing', value)}
                  />
                </Card>
              ))}
              <Input label={t('network.note')} placeholder={t('network.noteHint')} value={note} onChangeText={setNote} />
              <Button label={t('network.approve')} size="lg" loading={submit.isPending} onPress={() => void decide('approve')} />
              <Button label={t('network.correct')} variant="secondary" loading={submit.isPending} onPress={() => void decide('correct')} />
              <Button label={t('network.unreadable')} variant="ghost" loading={submit.isPending} onPress={() => void decide('unreadable')} />
            </View>
          </View>
        ) : null}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  imageCard: { flexGrow: 1, flexBasis: 260 },
  image: { width: '100%', height: 360, borderRadius: radius.card },
  fields: { flexGrow: 1, flexBasis: 260, gap: spacing.md },
});
