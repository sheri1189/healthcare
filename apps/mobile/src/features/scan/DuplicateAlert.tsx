import { CircleAlert, HelpCircle } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Checkbox, ErrorState, Text } from '@/components/ui';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import type { DuplicateCheck } from './schema';

type Props = {
  data: DuplicateCheck | undefined;
  isError: boolean;
  onRetry: () => void;
  acknowledged: boolean;
  onAcknowledge: (value: boolean) => void;
};

export function DuplicateAlert({ data, isError, onRetry, acknowledged, onAcknowledge }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  if (isError) {
    return (
      <ErrorState
        title={t('scan.review.duplicateCheckErrorTitle')}
        message={t('scan.review.duplicateCheckErrorMessage')}
        onRetry={onRetry}
      />
    );
  }
  if (!data || (data.alerts.length === 0 && data.unknown_names.length === 0)) {
    return null;
  }
  return (
    <>
      {data.alerts.map((alert) => (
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
          {data.message ? <Text tone="secondary">{data.message}</Text> : null}
          <Text variant="caption" tone="secondary">
            {t('scan.review.duplicateSource', { source: data.data_source })}
          </Text>
        </Card>
      ))}
      {data.unknown_names.length > 0 ? (
        <Card>
          <View style={styles.row}>
            <HelpCircle size={24} color={colors.textSecondary} />
            <Text weight="semibold" style={styles.flex}>
              {t('scan.review.duplicateUnknownTitle')}
            </Text>
          </View>
          <Text tone="secondary">
            {t('scan.review.duplicateUnknownBody', { names: data.unknown_names.join(', ') })}
          </Text>
        </Card>
      ) : null}
      {data.alerts.length > 0 ? (
        <Checkbox
          label={t('scan.review.duplicateAck')}
          checked={acknowledged}
          onChange={onAcknowledge}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
