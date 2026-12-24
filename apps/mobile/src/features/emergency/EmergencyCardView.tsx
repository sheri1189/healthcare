import { Pencil } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import QRCode from 'react-native-qrcode-svg';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { qrColors, radius, spacing } from '@/theme/tokens';

import { buildQrText, shownFields, type EmergencyCard } from './schema';

const QR_SIZE = 220;

type Props = {
  card: EmergencyCard;
  onEdit: () => void;
};

export function EmergencyCardView({ card, onEdit }: Props) {
  const { t } = useTranslation();
  const fields = shownFields(card);

  return (
    <Card>
      <Text variant="heading" weight="bold" accessibilityRole="header">
        {t('emergencyCard.title')}
      </Text>
      <View
        accessible
        accessibilityLabel={t('emergencyCard.qrLabel')}
        style={[styles.qr, { backgroundColor: qrColors.background }]}
      >
        <QRCode
          value={buildQrText(card)}
          size={QR_SIZE}
          color={qrColors.foreground}
          backgroundColor={qrColors.background}
          ecl="M"
        />
      </View>
      <Text variant="small" tone="secondary">
        {t('emergencyCard.qrHint')}
      </Text>
      <View style={styles.lines}>
        {fields.map((field) => (
          <View key={field} style={styles.line}>
            <Text variant="caption" tone="secondary">
              {t(`emergencyCard.fields.${field}`)}
            </Text>
            <Text weight="semibold">{card.values[field].trim()}</Text>
          </View>
        ))}
      </View>
      <Button label={t('emergencyCard.edit')} icon={Pencil} variant="secondary" onPress={onEdit} />
    </Card>
  );
}

const styles = StyleSheet.create({
  qr: {
    alignSelf: 'center',
    padding: spacing.lg,
    borderRadius: radius.card,
  },
  lines: { gap: spacing.md },
  line: { gap: spacing.xs },
});
