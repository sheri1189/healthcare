import { ExternalLink, Trash2 } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Linking, StyleSheet, View } from 'react-native';

import {
  BottomSheet,
  Badge,
  Button,
  Card,
  ErrorState,
  Reveal,
  Screen,
  ScreenHeader,
  Skeleton,
  Text,
  useToast,
} from '@/components/ui';
import { useDeleteDocument, useDocument } from '@/features/documents/api';
import { useActiveProfile } from '@/features/profiles/activeProfile';
import { useFormat } from '@/i18n/format';
import { ApiError } from '@/lib/api';
import { useNetwork } from '@/lib/useNetwork';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function DocumentScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const format = useFormat();
  const { colors } = useTheme();
  const { isOffline } = useNetwork();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { profile } = useActiveProfile();
  const { data, isPending, error, refetch } = useDocument(id);
  const remove = useDeleteDocument(profile?.id);
  const [confirm, setConfirm] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);

  const onDelete = async () => {
    if (!id) {
      return;
    }
    try {
      await remove.mutateAsync(id);
      setConfirm(false);
      toast.show(t('documents.deleted'), 'success');
      router.back();
    } catch {
      setConfirm(false);
      toast.show(t('documents.uploadError'), 'danger');
    }
  };

  const renderBody = () => {
    if (data) {
      const subtitle = data.taken_on
        ? t('documents.takenOn', { date: format.date(new Date(data.taken_on)) })
        : t('documents.addedOn', { date: format.date(new Date(data.created_at)) });
      return (
        <>
          <Reveal index={0}>
            <Card>
              <View style={styles.titleRow}>
                <View style={styles.titleText}>
                  <Text variant="heading" weight="semibold" accessibilityRole="header">
                    {t(`documents.type.${data.type}`)}
                  </Text>
                  <Text variant="small" tone="secondary">
                    {subtitle}
                  </Text>
                </View>
                {data.is_sample ? <Badge tone="neutral" label={t('documents.sample')} /> : null}
              </View>
              {data.mime === 'application/pdf' ? (
                <Button
                  label={t('documents.openPdf')}
                  icon={ExternalLink}
                  onPress={() => void Linking.openURL(data.url)}
                />
              ) : previewFailed ? (
                <Text tone="secondary">{t('documents.previewError')}</Text>
              ) : (
                <Image
                  source={{ uri: data.url }}
                  accessibilityLabel={t(`documents.type.${data.type}`)}
                  resizeMode="contain"
                  onError={() => setPreviewFailed(true)}
                  style={[styles.image, { backgroundColor: colors.primarySoft }]}
                />
              )}
              <Text variant="caption" tone="secondary">
                {t('documents.linkHint')}
              </Text>
            </Card>
          </Reveal>
          <Button
            label={t('documents.delete')}
            icon={Trash2}
            variant="ghost"
            onPress={() => setConfirm(true)}
          />
        </>
      );
    }
    if (isOffline) {
      return (
        <ErrorState offline title={t('documents.offlineTitle')} message={t('documents.offlineMessage')} />
      );
    }
    if (isPending) {
      return (
        <View accessibilityLabel={t('common.loading')} accessibilityLiveRegion="polite" style={styles.list}>
          <Skeleton height={320} />
        </View>
      );
    }
    if (error instanceof ApiError && error.status === 404) {
      return <ErrorState title={t('documents.notFound')} />;
    }
    return (
      <ErrorState
        title={t('documents.loadErrorTitle')}
        message={t('documents.loadErrorMessage')}
        onRetry={() => void refetch()}
      />
    );
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader title={t('documents.viewTitle')} backLabel={t('common.back')} onBack={() => router.back()} />
      }
    >
      {renderBody()}
      <BottomSheet
        visible={confirm}
        title={t('documents.deleteTitle')}
        closeLabel={t('common.close')}
        onClose={() => setConfirm(false)}
      >
        <Text tone="secondary">{t('documents.deleteMessage')}</Text>
        <Button
          label={t('documents.deleteConfirm')}
          icon={Trash2}
          variant="danger"
          loading={remove.isPending}
          onPress={() => void onDelete()}
        />
        <Button label={t('common.cancel')} variant="ghost" onPress={() => setConfirm(false)} />
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  titleText: {
    flex: 1,
  },
  image: {
    width: '100%',
    height: 360,
    borderRadius: radius.input,
  },
});
