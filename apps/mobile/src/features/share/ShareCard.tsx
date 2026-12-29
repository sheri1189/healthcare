import { FileDown, Link2, Share2, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, View } from 'react-native';

import { Button, Card, Text, useToast } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { spacing } from '@/theme/tokens';

import { downloadProfilePdf, useCreateShareLink, useRevokeShareLink } from './api';
import type { ShareLink } from './schema';

export function ShareCard({ profileId, profileName }: { profileId: string; profileName: string }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const create = useCreateShareLink();
  const revoke = useRevokeShareLink();
  const [link, setLink] = useState<ShareLink | null>(null);
  const [exporting, setExporting] = useState(false);

  const onCreate = async () => {
    try {
      setLink(await create.mutateAsync(profileId));
    } catch (caught) {
      toast.show(
        t(
          caught instanceof ApiError && caught.code === 'consent_required'
            ? 'share.consentRequired'
            : 'share.createError',
        ),
        'danger',
      );
    }
  };

  const onShare = async () => {
    if (!link) {
      return;
    }
    await Share.share({
      title: t('share.shareTitle', { name: profileName }),
      message: t('share.shareMessage', { token: link.token }),
    });
  };

  const onRevoke = async () => {
    if (!link) {
      return;
    }
    try {
      await revoke.mutateAsync(link.id);
      setLink(null);
      toast.show(t('share.revoked'), 'success');
    } catch {
      toast.show(t('share.revokeError'), 'danger');
    }
  };

  const onExportPdf = async () => {
    setExporting(true);
    try {
      const bytes = await downloadProfilePdf(profileId);
      const { File, Paths } = await import('expo-file-system');
      const file = new File(Paths.cache, 'shifora-profile.pdf');
      if (file.exists) {
        file.delete();
      }
      await file.write(bytes);
      await file.preview({ title: t('share.pdfTitle', { name: profileName }) });
    } catch {
      toast.show(t('share.pdfError'), 'danger');
    } finally {
      setExporting(false);
    }
  };

  const expiry = link
    ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(link.expires_at),
      )
    : null;

  return (
    <Card>
      <Text variant="heading" weight="semibold" accessibilityRole="header">
        {t('share.title')}
      </Text>
      <Text variant="small" tone="secondary">
        {t('share.body')}
      </Text>
      {link ? (
        <View style={styles.block}>
          <Text weight="semibold">{t('share.expires', { date: expiry })}</Text>
          <Text variant="small" tone="secondary" selectable>
            {link.token}
          </Text>
          <Button label={t('share.shareButton')} icon={Share2} variant="secondary" onPress={() => void onShare()} />
          <Button
            label={t('share.revokeButton')}
            icon={Trash2}
            variant="ghost"
            loading={revoke.isPending}
            onPress={() => void onRevoke()}
          />
        </View>
      ) : (
        <Button
          label={t('share.createButton')}
          icon={Link2}
          variant="secondary"
          loading={create.isPending}
          onPress={() => void onCreate()}
        />
      )}
      <Button
        label={t('share.pdfButton')}
        icon={FileDown}
        variant="outline"
        loading={exporting}
        onPress={() => void onExportPdf()}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
});
