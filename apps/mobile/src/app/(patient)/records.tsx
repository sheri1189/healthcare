import { Camera, FileUp, Images, ScanLine, Search } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  ConsentDialog,
  EmptyState,
  ErrorState,
  Input,
  Reveal,
  Screen,
  ScreenHeader,
  Select,
  SkeletonRow,
  Text,
  useToast,
} from '@/components/ui';
import { useConsents, useGrantConsent } from '@/features/consents/api';
import { useDocuments, useUploadDocument } from '@/features/documents/api';
import { DocumentRow } from '@/features/documents/DocumentRow';
import {
  choosePdf,
  choosePhoto,
  takePhoto,
  type PickResult,
} from '@/features/documents/pick';
import {
  DOCUMENT_TYPES,
  checkPicked,
  type DocumentType,
  type PickedFile,
} from '@/features/documents/schema';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { ProfileSwitcher } from '@/features/profiles/ProfileSwitcher';
import { ApiError } from '@/lib/api';
import { useNetwork } from '@/lib/useNetwork';
import { spacing } from '@/theme/tokens';

const uploadErrorKey = (caught: unknown): string => {
  if (caught instanceof ApiError) {
    switch (caught.code) {
      case 'consent_required':
        return 'documents.errors.consentRequired';
      case 'upload_rate_limited':
        return 'documents.errors.rateLimited';
      case 'file_too_large':
        return 'documents.errors.tooLarge';
      case 'unsupported_type':
        return 'documents.errors.unsupported';
      case 'blurry_image':
        return 'documents.errors.blurry';
      default:
        return 'documents.uploadError';
    }
  }
  return 'documents.uploadError';
};

export default function RecordsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { isOffline } = useNetwork();
  const { profile } = useActiveProfile();
  const [search, setSearch] = useState('');
  const documents = useDocuments(profile?.id, search);
  const consents = useConsents();
  const grant = useGrantConsent();
  const upload = useUploadDocument();
  const [type, setType] = useState<DocumentType>('prescription');
  const [pending, setPending] = useState<PickedFile | null>(null);

  const hasConsent = Boolean(
    consents.data?.some((item) => item.type === 'upload_documents' && item.profile_id === null),
  );

  const typeOptions = DOCUMENT_TYPES.map((value) => ({
    value,
    label: t(`documents.type.${value}`),
  }));

  const send = async (file: PickedFile) => {
    if (!profile) {
      return;
    }
    try {
      await upload.mutateAsync({ profileId: profile.id, type, file });
      toast.show(t('documents.uploaded'), 'success');
    } catch (caught) {
      toast.show(t(uploadErrorKey(caught)), 'danger');
    }
  };

  const accept = async (file: PickedFile) => {
    const problem = checkPicked(file);
    if (problem) {
      toast.show(t(`documents.errors.${problem}`), 'danger');
      return;
    }
    if (!hasConsent) {
      setPending(file);
      return;
    }
    await send(file);
  };

  const run = async (pick: () => Promise<PickResult>) => {
    const result = await pick();
    if (result.status === 'denied') {
      toast.show(
        t(result.source === 'camera' ? 'documents.errors.permissionCamera' : 'documents.errors.permissionPhotos'),
        'warning',
      );
      return;
    }
    if (result.status === 'picked') {
      await accept(result.file);
    }
  };

  const onConsent = async () => {
    const file = pending;
    setPending(null);
    if (!file) {
      return;
    }
    try {
      await grant.mutateAsync('upload_documents');
    } catch {
      toast.show(t('consents.updateError'), 'danger');
      return;
    }
    await send(file);
  };

  const busy = upload.isPending;
  const canAdd = Boolean(profile) && !isOffline;

  const renderList = () => {
    if (documents.data) {
      if (documents.data.length === 0) {
        return (
          <Card>
            <EmptyState
              title={t(search.trim() ? 'documents.searchEmptyTitle' : 'documents.emptyTitle')}
              message={t(search.trim() ? 'documents.searchEmptyMessage' : 'documents.emptyMessage')}
            />
          </Card>
        );
      }
      return documents.data.map((document, index) => (
        <Reveal key={document.id} index={index}>
          <DocumentRow
            document={document}
            onPress={() => router.push({ pathname: '/document', params: { id: document.id } })}
          />
        </Reveal>
      ));
    }
    if (isOffline) {
      return (
        <ErrorState offline title={t('documents.offlineTitle')} message={t('documents.offlineMessage')} />
      );
    }
    if (documents.isPending || !profile) {
      return (
        <View accessibilityLabel={t('common.loading')} accessibilityLiveRegion="polite" style={styles.list}>
          <SkeletonRow />
          <SkeletonRow />
        </View>
      );
    }
    return (
      <ErrorState
        title={t('documents.loadErrorTitle')}
        message={t('documents.loadErrorMessage')}
        onRetry={() => void documents.refetch()}
      />
    );
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader title={t('documents.title')} />
      }
    >
      <ProfileSwitcher />
      {profile ? (
        <Text tone="secondary">{t('documents.subtitle', { name: profile.name })}</Text>
      ) : null}
      <Button
        label={t('documents.scanPrescription')}
        icon={ScanLine}
        size="lg"
        onPress={() => router.push('/scan')}
      />
      <Card>
        <Text variant="heading" weight="semibold" accessibilityRole="header">
          {t('documents.addTitle')}
        </Text>
        <Select
          label={t('documents.typeLabel')}
          value={type}
          options={typeOptions}
          onChange={setType}
        />
        <Button
          label={busy ? t('documents.uploading') : t('documents.camera')}
          icon={Camera}
          size="lg"
          loading={busy}
          disabled={!canAdd}
          onPress={() => void run(takePhoto)}
        />
        <Button
          label={t('documents.gallery')}
          icon={Images}
          variant="secondary"
          disabled={!canAdd || busy}
          onPress={() => void run(choosePhoto)}
        />
        <Button
          label={t('documents.pdf')}
          icon={FileUp}
          variant="secondary"
          disabled={!canAdd || busy}
          onPress={() => void run(choosePdf)}
        />
      </Card>
      <Input
        label={t('documents.searchLabel')}
        placeholder={t('documents.searchPlaceholder')}
        leadingIcon={Search}
        value={search}
        onChangeText={setSearch}
        autoCapitalize="none"
        returnKeyType="search"
      />
      <View style={styles.list}>{renderList()}</View>
      <ConsentDialog
        visible={pending !== null}
        title={t('documents.consentTitle')}
        body={t('documents.consentBody')}
        acceptLabel={t('documents.consentAllow')}
        declineLabel={t('common.cancel')}
        onAccept={() => void onConsent()}
        onDecline={() => setPending(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
});
