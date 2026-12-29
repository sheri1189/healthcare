import { CameraView, useCameraPermissions } from 'expo-camera';
import { ScanBarcode, ShieldAlert, ShieldCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Modal, StyleSheet, View } from 'react-native';

import { Button, Card, EmptyState, Input, Screen, ScreenHeader, Text, useToast } from '@/components/ui';
import { QueryState } from '@/features/clinic/QueryState';
import { useAlertSearch, useReportAlert } from '@/features/network/api';
import { alertSearchState, parseScannedCode } from '@/features/network/schema';
import { spacing } from '@/theme/tokens';

export default function MedicineSafetyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const [product, setProduct] = useState('');
  const [batch, setBatch] = useState('');
  const [searched, setSearched] = useState<{ product: string; batch: string } | null>(null);
  const [reportCity, setReportCity] = useState('');
  const [reportNote, setReportNote] = useState('');
  const alerts = useAlertSearch(searched?.product ?? '', searched?.batch ?? '', searched !== null);
  const report = useReportAlert();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const onScanned = (data: string) => {
    const parsed = parseScannedCode(data);
    if (parsed.batch) setBatch(parsed.batch);
    if (parsed.product) setProduct(parsed.product);
    setScanning(false);
  };
  const state = alertSearchState(searched !== null && !alerts.isPending, alerts.data);

  const onReport = async () => {
    try {
      await report.mutateAsync({ product: product.trim(), batch: batch.trim(), city: reportCity.trim(), note: reportNote.trim() });
      toast.show(t('network.reportSent'), 'success');
      setReportNote('');
    } catch {
      toast.show(t('network.reportError'), 'danger');
    }
  };

  return (
    <Screen
      header={<ScreenHeader title={t('network.safetyTitle')} backLabel={t('common.back')} onBack={() => router.back()} />}
    >
      <Text tone="secondary">{t('network.safetySubtitle')}</Text>
      <Input label={t('network.product')} value={product} onChangeText={setProduct} />
      <Input label={t('network.batch')} value={batch} onChangeText={setBatch} />
      <Button
        label={t('network.scanBarcode')}
        variant="secondary"
        icon={ScanBarcode}
        onPress={() => setScanning(true)}
      />
      <Modal visible={scanning} animationType="slide" onRequestClose={() => setScanning(false)}>
        <View style={styles.scanner}>
          {permission?.granted ? (
            <>
              <Text tone="secondary">{t('network.scanHint')}</Text>
              <CameraView
                style={styles.camera}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr'] }}
                onBarcodeScanned={({ data }) => onScanned(data)}
              />
            </>
          ) : (
            <EmptyState
              icon={ScanBarcode}
              title={t('network.cameraDeniedTitle')}
              message={t('network.cameraDeniedMessage')}
            />
          )}
          {permission?.granted ? null : (
            <Button label={t('network.allowCamera')} onPress={() => void requestPermission()} />
          )}
          <Button label={t('network.closeScanner')} variant="ghost" onPress={() => setScanning(false)} />
        </View>
      </Modal>
      <Button
        label={t('network.search')}
        size="lg"
        disabled={!product.trim() && !batch.trim()}
        loading={alerts.isFetching}
        onPress={() => setSearched({ product, batch })}
      />
      {searched ? (
        <QueryState
          isPending={alerts.isPending}
          isError={alerts.isError}
          isEmpty={false}
          emptyTitle=""
          onRetry={() => void alerts.refetch()}
        >
          {state === 'noAlert' ? (
            <EmptyState icon={ShieldCheck} title={t('network.noAlertTitle')} message={t('network.noAlertMessage')} />
          ) : (
            <View style={styles.section}>
              {(alerts.data ?? []).map((alert, index) => (
                <Card key={alert.id ?? index}>
                  <View style={styles.row}>
                    <ShieldAlert size={20} />
                    <Text weight="semibold">{t('network.alertTitle')}</Text>
                  </View>
                  <Text weight="semibold">{alert.product}</Text>
                  {alert.batch ? <Text tone="secondary">{`${t('network.batch')}: ${alert.batch}`}</Text> : null}
                  {alert.manufacturer ? (
                    <Text tone="secondary">{t('network.manufacturer', { value: alert.manufacturer })}</Text>
                  ) : null}
                  {alert.reason ? <Text tone="secondary">{t('network.reason', { value: alert.reason })}</Text> : null}
                  {alert.alert_date ? (
                    <Text tone="secondary">{t('network.alertDate', { value: alert.alert_date.slice(0, 10) })}</Text>
                  ) : null}
                  {alert.source_url ? (
                    <Button label={t('network.source')} variant="ghost" onPress={() => void Linking.openURL(alert.source_url ?? '')} />
                  ) : null}
                </Card>
              ))}
            </View>
          )}
        </QueryState>
      ) : null}
      <Card>
        <Text variant="heading" weight="semibold">
          {t('network.reportTitle')}
        </Text>
        <Input label={t('network.city')} value={reportCity} onChangeText={setReportCity} />
        <Input label={t('network.reportNote')} value={reportNote} onChangeText={setReportNote} multiline />
        <Button
          label={t('network.reportSubmit')}
          variant="secondary"
          loading={report.isPending}
          disabled={!product.trim() || !reportCity.trim()}
          onPress={() => void onReport()}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  scanner: { flex: 1, padding: spacing.lg, gap: spacing.md, justifyContent: 'center' },
  camera: { height: 320, borderRadius: 16, overflow: 'hidden' },
});
