import { FlaskConical } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export function SampleBanner() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Card>
      <View style={styles.row}>
        <FlaskConical size={20} color={colors.warning} />
        <Text weight="semibold" style={styles.flex}>
          {t('scan.sampleBannerTitle')}
        </Text>
      </View>
      <Text variant="small" tone="secondary">
        {t('scan.sampleBannerBody')}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
