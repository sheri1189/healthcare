import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, Card, Screen, ScreenHeader, Text } from '@/components/ui';
import { spacing } from '@/theme/tokens';

export function LegalScreen({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t } = useTranslation();
  return (
    <Screen header={<ScreenHeader title={t(kind === 'privacy' ? 'legal.privacyTitle' : 'legal.termsTitle')} />}>
      <Card>
        <View style={styles.body}>
          <Badge label={t('legal.draftNotice')} tone="warning" />
          <Text>{t(kind === 'privacy' ? 'legal.privacyBody' : 'legal.termsBody')}</Text>
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
});
