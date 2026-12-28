import { CircleAlert, Save, TriangleAlert } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  PressableScale,
  Reveal,
  Screen,
  ScreenHeader,
  SkeletonCard,
  Text,
  useToast,
} from '@/components/ui';
import { useDocument } from '@/features/documents/api';
import type { MedicinePayload, Prescription } from '@/features/medicines/schema';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { useCreateAiPrescription, useDuplicateCheck, useExtraction } from '@/features/scan/api';
import { ReviewCard } from '@/features/scan/ReviewCard';
import { SavedMedicines } from '@/features/scan/SavedMedicines';
import { allConfirmed } from '@/features/scan/schema';
import { ApiError } from '@/lib/api';
import { useNetwork } from '@/lib/useNetwork';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function ReviewScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const { isOffline } = useNetwork();
  const { documentId } = useLocalSearchParams<{ documentId?: string }>();
  const { profile } = useActiveProfile();
  const extraction = useExtraction(documentId);
  const document = useDocument(documentId);
  const create = useCreateAiPrescription();
  const [confirmed, setConfirmed] = useState<Record<number, MedicinePayload>>({});
  const [removed, setRemoved] = useState<number[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Prescription | null>(null);

  const items = extraction.data?.result?.items ?? [];
  const kept = items.map((_, index) => index).filter((index) => !removed.includes(index));
  const names = kept.flatMap((index) => (confirmed[index] ? [confirmed[index].name] : []));
  const duplicates = useDuplicateCheck(profile?.id, names);
  const ready = allConfirmed(confirmed, kept) && !isOffline;

  const save = async () => {
    if (!profile || !documentId) {
      return;
    }
    setError(null);
    try {
      const prescription = await create.mutateAsync({
        profileId: profile.id,
        documentId,
        items: kept.map((index) => confirmed[index]),
      });
      toast.show(t('scan.review.saved'), 'success');
      setSaved(prescription);
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.status === 0
          ? t('scan.review.offlineSave')
          : t('scan.review.saveError'),
      );
    }
  };

  const renderBody = () => {
    if (saved && profile) {
      return (
        <SavedMedicines
          items={saved.items}
          profileId={profile.id}
          prescriptionId={saved.id}
          reviewRequestedAt={saved.review_requested_at ?? null}
          onDone={() => router.replace('/medicines')}
        />
      );
    }
    if (extraction.isPending || !profile) {
      return <SkeletonCard />;
    }
    if (extraction.isError || !extraction.data || extraction.data.status !== 'done') {
      return (
        <ErrorState
          offline={isOffline}
          title={t('scan.failedTitle')}
          message={t('scan.failedMessage')}
          onRetry={() => void extraction.refetch()}
        />
      );
    }
    if (items.length === 0) {
      return (
        <Card>
          <EmptyState
            title={t('scan.review.noneTitle')}
            message={t('scan.review.noneMessage')}
            actionLabel={t('scan.manualEntry')}
            onAction={() => router.replace('/medicine-form')}
          />
        </Card>
      );
    }
    return (
      <>
        <Text tone="secondary">{t('scan.review.intro')}</Text>
        <Reveal index={0}>
          <PressableScale
            accessibilityRole="imagebutton"
            accessibilityLabel={t('scan.review.imageToggle')}
            onPress={() => setExpanded((value) => !value)}
            style={[styles.imageWrap, { borderColor: colors.border, backgroundColor: colors.surface }]}
          >
            {document.data ? (
              <Image
                source={{ uri: document.data.url }}
                resizeMode="contain"
                accessibilityLabel={t('scan.review.imageLabel')}
                style={[styles.image, expanded && styles.imageLarge]}
              />
            ) : (
              <View style={styles.image} />
            )}
          </PressableScale>
          <Text variant="caption" tone="secondary" style={styles.imageHint}>
            {t('scan.review.imageHint')}
          </Text>
        </Reveal>
        {extraction.data.result?.unreadable_parts.length ? (
          <Card>
            <View style={styles.row}>
              <TriangleAlert size={20} color={colors.warning} />
              <Text weight="semibold" style={styles.flex}>
                {t('scan.review.unreadable')}
              </Text>
            </View>
            {extraction.data.result.unreadable_parts.map((part) => (
              <Text key={part} variant="small" tone="secondary">
                {part}
              </Text>
            ))}
          </Card>
        ) : null}
        {items.map((item, index) =>
          removed.includes(index) ? null : (
            <ReviewCard
              key={index}
              item={item}
              number={kept.indexOf(index) + 1}
              confirmed={confirmed[index] !== undefined}
              onConfirm={(payload) => setConfirmed((current) => ({ ...current, [index]: payload }))}
              onEdit={() =>
                setConfirmed((current) => {
                  const next = { ...current };
                  delete next[index];
                  return next;
                })
              }
              onRemove={() => setRemoved((current) => [...current, index])}
            />
          ),
        )}
        {duplicates.data?.alerts.map((alert) => (
          <Card key={alert.salt}>
            <View style={styles.row}>
              <CircleAlert size={24} color={colors.warning} />
              <Text weight="semibold" style={styles.flex}>
                {t('scan.review.duplicateTitle', { salt: alert.salt })}
              </Text>
            </View>
            <Text tone="secondary">
              {t('scan.review.duplicateBody', { names: alert.names.join(', ') })}
            </Text>
            <Text variant="caption" tone="secondary">
              {t('scan.review.duplicateSample')}
            </Text>
          </Card>
        ))}
        {error ? (
          <Text style={{ color: colors.danger }} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button
          label={t('scan.review.save')}
          icon={Save}
          size="lg"
          loading={create.isPending}
          disabled={!ready}
          onPress={() => void save()}
        />
        {!ready ? (
          <Text variant="small" tone="secondary" style={styles.center}>
            {isOffline ? t('scan.offlineMessage') : t('scan.review.saveHint')}
          </Text>
        ) : null}
      </>
    );
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader
          title={t('scan.review.title')}
          backLabel={t('common.back')}
          onBack={() => router.back()}
        />
      }
    >
      {renderBody()}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  center: { textAlign: 'center' },
  imageWrap: { borderWidth: 1, borderRadius: radius.card, overflow: 'hidden' },
  image: { width: '100%', height: 200 },
  imageLarge: { height: 460 },
  imageHint: { marginTop: spacing.xs },
});
