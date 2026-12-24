import { Download, ShieldAlert, Trash2 } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  ConsentDialog,
  Icon,
  Reveal,
  Screen,
  ScreenHeader,
  Text,
  useToast,
} from '@/components/ui';
import { useDeleteAccount, useExportData } from '@/features/account/api';
import { useEmergencyCard } from '@/features/emergency/store';
import { useNetwork } from '@/lib/useNetwork';
import { useSession } from '@/stores/session';
import { spacing } from '@/theme/tokens';

export default function AccountScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { isOffline } = useNetwork();
  const signOut = useSession((state) => state.signOut);
  const clearCard = useEmergencyCard((state) => state.clear);
  const exporter = useExportData();
  const remover = useDeleteAccount();
  const [confirming, setConfirming] = useState(false);

  const onExport = async () => {
    try {
      const text = await exporter.mutateAsync();
      await Share.share({ title: t('account.exportTitle'), message: text });
    } catch {
      toast.show(t('account.exportError'), 'danger');
    }
  };

  const onDelete = async () => {
    setConfirming(false);
    try {
      await remover.mutateAsync();
      clearCard();
      await signOut();
      router.replace('/');
    } catch {
      toast.show(t('account.deleteError'), 'danger');
    }
  };

  return (
    <Screen
      languageButton={false}
      header={
        <ScreenHeader
          title={t('account.title')}
          backLabel={t('common.back')}
          onBack={() => router.back()}
        />
      }
    >
      <Reveal index={0}>
        <Card>
          <View style={styles.head}>
            <Icon icon={Download} tone="brand" />
            <Text variant="heading" weight="semibold" style={styles.title}>
              {t('account.exportHeading')}
            </Text>
          </View>
          <Text tone="secondary">{t('account.exportBody')}</Text>
          <Button
            label={t('account.exportButton')}
            icon={Download}
            size="lg"
            loading={exporter.isPending}
            disabled={isOffline}
            onPress={() => void onExport()}
          />
        </Card>
      </Reveal>
      <Reveal index={1}>
        <Card>
          <View style={styles.head}>
            <Icon icon={ShieldAlert} tone="danger" />
            <Text variant="heading" weight="semibold" style={styles.title}>
              {t('account.deleteHeading')}
            </Text>
          </View>
          <Text tone="secondary">{t('account.deleteBody')}</Text>
          <Button
            label={t('account.deleteButton')}
            icon={Trash2}
            variant="danger"
            size="lg"
            loading={remover.isPending}
            disabled={isOffline}
            onPress={() => setConfirming(true)}
          />
        </Card>
      </Reveal>
      {isOffline ? <Text tone="secondary">{t('account.offline')}</Text> : null}
      <ConsentDialog
        visible={confirming}
        title={t('account.confirmTitle')}
        body={t('account.confirmBody')}
        acceptLabel={t('account.confirmAccept')}
        declineLabel={t('common.cancel')}
        onAccept={() => void onDelete()}
        onDecline={() => setConfirming(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { flex: 1 },
});
