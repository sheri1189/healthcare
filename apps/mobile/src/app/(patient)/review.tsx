import { Save, TriangleAlert } from 'lucide-react-native';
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
import { DuplicateAlert } from '@/features/scan/DuplicateAlert';
import { ReviewCard } from '@/features/scan/ReviewCard';
import { SampleBanner } from '@/features/scan/SampleBanner';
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
  const { profile, isPending: profilesPending } = useActiveProfile();
  const extraction = useExtraction(documentId);
  const document = useDocument(documentId);
  const create = useCreateAiPrescription();
  const [confirmed, setConfirmed] = useState<Record<number, MedicinePayload>>({});
  const [removed, setRemoved] = useState<number[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Prescription | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [imageError, setImageError] = useState(false);

  const items = extraction.data?.result?.items ?? [];
  const kept = items.map((_, index) => index).filter((index) => !removed.includes(index));
  const names = kept.flatMap((index) => {
    const name = confirmed[index]?.name ?? items[index]?.name ?? '';
    return name.trim() ? [name.trim()] : [];
  });
  const duplicates = useDuplicateCheck(profile?.id, names);
  const hasAlerts = (duplicates.data?.alerts.length ?? 0) > 0;
  const ready =
    allConfirmed(confirmed, kept) &&
    !isOffline &&
    !duplicates.isError &&
    (!hasAlerts || acknowledged);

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
          isSample={saved.is_sample || document.data?.is_sample === true || extraction.data?.provider === 'mock'}
          onDone={() => router.replace('/medicines')}
        />
      );
    }
    if (!profile && !profilesPending) {
      return (
        <Card>
          <EmptyState
            title={t('scan.noProfileTitle')}
            message={t('scan.noProfileMessage')}
            actionLabel={t('scan.openFamily')}
            onAction={() => router.push('/family')}
          />
        </Card>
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
        {document.data?.is_sample || extraction.data.provider === 'mock' ? <SampleBanner /> : null}
        <Reveal index={0}>
          <PressableScale
            accessibilityRole="imagebutton"
            accessibilityLabel={t('scan.review.imageToggle')}
            onPress={() => setExpanded((value) => !value)}
            style={[styles.imageWrap, { borderColor: colors.border, backgroundColor: colors.surface }]}
          >
            {document.data && !imageError ? (
              <Image
                source={{ uri: document.data.url }}
                resizeMode="contain"
                accessibilityLabel={t('scan.review.imageLabel')}
                onError={() => setImageError(true)}
                style={[styles.image, expanded && styles.imageLarge]}
              />
            ) : (
              <View style={styles.image} />
            )}
          </PressableScale>
          <Text variant="caption" tone="secondary" style={styles.imageHint}>
            {t('scan.review.imageHint')}
          </Text>
          {document.isError || imageError ? (
            <ErrorState
              title={t('scan.review.imageErrorTitle')}
              message={t('scan.review.imageErrorMessage')}
              onRetry={() => {
                setImageError(false);
                void document.refetch();
              }}
            />
          ) : null}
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
        <DuplicateAlert
          data={duplicates.data}
          isError={duplicates.isError}
          onRetry={() => void duplicates.refetch()}
          acknowledged={acknowledged}
          onAcknowledge={setAcknowledged}
        />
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
            {isOffline
              ? t('scan.offlineMessage')
              : hasAlerts && !acknowledged
                ? t('scan.review.duplicateAckRequired')
                : t('scan.review.saveHint')}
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
