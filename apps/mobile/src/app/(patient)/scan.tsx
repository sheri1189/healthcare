import { Camera, FileText, Images, ScanLine, ShieldCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import {
  Badge,
  Button,
  Card,
  ConsentDialog,
  EmptyState,
  ErrorState,
  Reveal,
  Screen,
  ScreenHeader,
  SkeletonRow,
  Text,
  useToast,
} from '@/components/ui';
import { useConsents, useGrantConsent } from '@/features/consents/api';
import { useUploadDocument } from '@/features/documents/api';
import { choosePhoto, takePhoto, type PickResult } from '@/features/documents/pick';
import { checkPicked, type PickedFile } from '@/features/documents/schema';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { ProfileSwitcher } from '@/features/profiles/ProfileSwitcher';
import {
  useCreateSampleDocument,
  useExtraction,
  useRequestExtraction,
  useSamples,
} from '@/features/scan/api';
import { POLL_TIMEOUT_MS } from '@/features/scan/schema';
import { ApiError } from '@/lib/api';
import { useNetwork } from '@/lib/useNetwork';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const clockNow = (): number => Date.now();

const errorKey = (caught: unknown): string => {
  if (caught instanceof ApiError) {
    switch (caught.code) {
      case 'ai_blocked_free_tier':
        return 'scan.errors.freeTier';
      case 'consent_required':
        return 'scan.errors.consentRequired';
      case 'ai_daily_cap':
        return 'scan.errors.dailyCap';
      case 'ai_unavailable':
        return 'scan.errors.unavailable';
      case 'blurry_image':
        return 'scan.errors.blurry';
      case 'upload_rate_limited':
        return 'documents.errors.rateLimited';
      case 'file_too_large':
        return 'documents.errors.tooLarge';
      case 'unsupported_type':
      case 'unsupported_document':
        return 'documents.errors.unsupported';
      default:
        return 'scan.errors.generic';
    }
  }
  return 'scan.errors.generic';
};

export default function ScanScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const { isOffline } = useNetwork();
  const { profile, isPending: profilesPending } = useActiveProfile();
  const consents = useConsents();
  const grant = useGrantConsent();
  const samples = useSamples();
  const upload = useUploadDocument();
  const fromSample = useCreateSampleDocument();
  const requestExtraction = useRequestExtraction();
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [pending, setPending] = useState<(() => Promise<void>) | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isBlurry, setIsBlurry] = useState(false);
  const [lastSource, setLastSource] = useState<'camera' | 'gallery'>('camera');
  const [pollStartedAt, setPollStartedAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(clockNow);
  const extraction = useExtraction(documentId ?? undefined);

  const granted = (type: string) =>
    Boolean(consents.data?.some((item) => item.type === type && item.profile_id === null));
  const missingConsents = (['upload_documents', 'ai_extraction'] as const).filter(
    (type) => !granted(type),
  );
  const hasConsent = missingConsents.length === 0;
  const status = extraction.data?.status;

  useEffect(() => {
    if (documentId && status === 'done') {
      router.replace({ pathname: '/review', params: { documentId } });
    }
  }, [documentId, status, router]);

  useEffect(() => {
    if (!documentId || status !== 'pending') {
      return;
    }
    const timer = setInterval(() => setNowMs(clockNow()), 5000);
    return () => clearInterval(timer);
  }, [documentId, status]);

  const stuck =
    documentId !== null &&
    status === 'pending' &&
    pollStartedAt !== null &&
    nowMs - pollStartedAt > POLL_TIMEOUT_MS;

  const busy =
    upload.isPending ||
    fromSample.isPending ||
    requestExtraction.isPending ||
    (documentId !== null && status !== 'failed' && !extraction.isError && !stuck);

  const begin = async (create: () => Promise<string>) => {
    setMessage(null);
    setIsBlurry(false);
    setDocumentId(null);
    try {
      const id = await create();
      await requestExtraction.mutateAsync(id);
      const startedAt = clockNow();
      setPollStartedAt(startedAt);
      setNowMs(startedAt);
      setDocumentId(id);
    } catch (caught) {
      setIsBlurry(caught instanceof ApiError && caught.code === 'blurry_image');
      setMessage(t(errorKey(caught)));
    }
  };

  const guarded = (action: () => Promise<void>) => {
    if (!hasConsent) {
      setPending(() => action);
      return;
    }
    void action();
  };

  const startWithFile = (file: PickedFile) => {
    if (!profile) {
      return;
    }
    const problem = checkPicked(file);
    if (problem || file.mimeType === 'application/pdf') {
      toast.show(t(problem ? `documents.errors.${problem}` : 'scan.errors.imageOnly'), 'danger');
      return;
    }
    guarded(() =>
      begin(async () => {
        const created = await upload.mutateAsync({
          profileId: profile.id,
          type: 'prescription',
          file,
        });
        return created.id;
      }),
    );
  };

  const startWithSample = (sampleId: string) => {
    if (!profile) {
      return;
    }
    guarded(() =>
      begin(async () => {
        const created = await fromSample.mutateAsync({ profileId: profile.id, sampleId });
        return created.id;
      }),
    );
  };

  const run = async (pick: () => Promise<PickResult>, source: 'camera' | 'gallery') => {
    setLastSource(source);
    const result = await pick();
    if (result.status === 'denied') {
      toast.show(
        t(result.source === 'camera' ? 'documents.errors.permissionCamera' : 'documents.errors.permissionPhotos'),
        'warning',
      );
      return;
    }
    if (result.status === 'picked') {
      startWithFile(result.file);
    }
  };

  const onConsent = async () => {
    const action = pending;
    setPending(null);
    if (!action) {
      return;
    }
    try {
      for (const type of missingConsents) {
        await grant.mutateAsync(type);
      }
    } catch {
      toast.show(t('consents.updateError'), 'danger');
      return;
    }
    await action();
  };

  const canStart = Boolean(profile) && !isOffline && !busy && !consents.isPending && !consents.isError;
  const failed = status === 'failed' || extraction.isError;

  const retryExtraction = async () => {
    if (!documentId) {
      return;
    }
    setMessage(null);
    try {
      await requestExtraction.mutateAsync(documentId);
      const startedAt = clockNow();
      setPollStartedAt(startedAt);
      setNowMs(startedAt);
      await extraction.refetch();
    } catch (caught) {
      setMessage(t(errorKey(caught)));
    }
  };

  const renderStatus = () => {
    if (busy && documentId) {
      return (
        <Card>
          <View style={styles.progress} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.primary} />
            <Text weight="semibold">{t('scan.reading')}</Text>
          </View>
          <Text variant="small" tone="secondary">
            {t('scan.readingHint')}
          </Text>
        </Card>
      );
    }
    if (failed || stuck) {
      return (
        <ErrorState
          title={t(stuck ? 'scan.stuckTitle' : 'scan.failedTitle')}
          message={
            stuck
              ? t('scan.stuckMessage')
              : `${t('scan.failedMessage')}${extraction.data?.error ? ` (${extraction.data.error})` : ''}`
          }
          onRetry={() => void retryExtraction()}
          retryLabel={t('scan.tryAgain')}
        />
      );
    }
    return null;
  };

  const renderSamples = () => {
    if (samples.isPending) {
      return <SkeletonRow />;
    }
    if (samples.isError || !samples.data) {
      return (
        <ErrorState
          title={t('scan.samplesError')}
          message={t('scan.samplesErrorMessage')}
          onRetry={() => void samples.refetch()}
        />
      );
    }
    if (samples.data.length === 0) {
      return <EmptyState title={t('scan.samplesEmptyTitle')} message={t('scan.samplesEmptyMessage')} />;
    }
    return samples.data.map((sample) => (
      <Button
        key={sample.id}
        label={sample.title}
        icon={FileText}
        variant="secondary"
        disabled={!canStart}
        onPress={() => startWithSample(sample.id)}
      />
    ));
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader
          title={t('scan.title')}
          backLabel={t('common.back')}
          onBack={() => router.back()}
        />
      }
    >
      <ProfileSwitcher />
      {!profile && !profilesPending ? (
        <Card>
          <EmptyState
            title={t('scan.noProfileTitle')}
            message={t('scan.noProfileMessage')}
            actionLabel={t('scan.openFamily')}
            onAction={() => router.push('/family')}
          />
        </Card>
      ) : null}
      {consents.isError ? (
        <ErrorState
          title={t('scan.consentLoadErrorTitle')}
          message={t('scan.consentLoadErrorMessage')}
          onRetry={() => void consents.refetch()}
        />
      ) : null}
      {isOffline ? (
        <ErrorState offline title={t('scan.offlineTitle')} message={t('scan.offlineMessage')} />
      ) : null}
      <Reveal index={0}>
        <Card>
          <View style={styles.titleRow}>
            <ScanLine size={24} color={colors.primary} />
            <Text variant="heading" weight="semibold" accessibilityRole="header" style={styles.flex}>
              {t('scan.heading')}
            </Text>
          </View>
          <Text tone="secondary">{t('scan.intro')}</Text>
          <Button
            label={t('documents.camera')}
            icon={Camera}
            size="lg"
            disabled={!canStart}
            onPress={() => void run(takePhoto, 'camera')}
          />
          <Button
            label={t('documents.gallery')}
            icon={Images}
            variant="secondary"
            disabled={!canStart}
            onPress={() => void run(choosePhoto, 'gallery')}
          />
          {message ? (
            <View style={styles.message} accessibilityLiveRegion="polite">
              <Text style={{ color: colors.danger }}>{message}</Text>
              {isBlurry ? (
                <Button
                  label={t(lastSource === 'camera' ? 'scan.retake' : 'scan.chooseAgain')}
                  icon={lastSource === 'camera' ? Camera : Images}
                  onPress={() =>
                    void run(lastSource === 'camera' ? takePhoto : choosePhoto, lastSource)
                  }
                />
              ) : null}
              <Button
                label={t('scan.manualEntry')}
                variant="outline"
                onPress={() => router.replace('/medicine-form')}
              />
            </View>
          ) : null}
        </Card>
      </Reveal>
      {renderStatus()}
      <Reveal index={1}>
        <Card>
          <View style={styles.titleRow}>
            <Text variant="heading" weight="semibold" accessibilityRole="header" style={styles.flex}>
              {t('scan.samplesTitle')}
            </Text>
            <Badge tone="neutral" label={t('documents.sample')} />
          </View>
          <Text tone="secondary">{t('scan.samplesBody')}</Text>
          {renderSamples()}
        </Card>
      </Reveal>
      <Reveal index={2}>
        <View style={styles.safety}>
          <ShieldCheck size={20} color={colors.textSecondary} />
          <Text variant="small" tone="secondary" style={styles.flex}>
            {t('scan.safety')}
          </Text>
        </View>
      </Reveal>
      <ConsentDialog
        visible={pending !== null}
        title={t('scan.consentTitle')}
        body={missingConsents.map((type) => t(`consents.${type}.body`)).join('\n\n')}
        acceptLabel={t('scan.consentAllow')}
        declineLabel={t('common.cancel')}
        onAccept={() => void onConsent()}
        onDecline={() => setPending(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  message: { gap: spacing.sm },
  safety: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
});
