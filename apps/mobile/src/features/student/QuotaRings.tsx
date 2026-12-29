import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, ProgressRing, Text } from '@/components/ui';
import { spacing } from '@/theme/tokens';

import { quotaDone, quotaProgress, quotaRemaining, quotaRequired, type QuotaItem } from './schema';

export function QuotaRings({ items }: { items: QuotaItem[] }) {
  const { t } = useTranslation();
  return (
    <View style={styles.grid}>
      {items.map((item) => (
        <Card key={`${item.department}-${item.procedure ?? ''}`} style={styles.card}>
          <ProgressRing
            progress={quotaProgress(item)}
            accessibilityLabel={`${item.department} ${quotaDone(item)}/${quotaRequired(item)}`}
          >
            <Text weight="bold">{`${quotaDone(item)}/${quotaRequired(item)}`}</Text>
          </ProgressRing>
          <Text weight="semibold" numberOfLines={2}>{item.department}</Text>
          {item.procedure ? <Text variant="small" tone="secondary">{item.procedure}</Text> : null}
          <Text variant="small" tone="secondary">{t('student.remaining', { count: quotaRemaining(item) })}</Text>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  card: { flexBasis: '47%', flexGrow: 1, alignItems: 'center', gap: spacing.xs },
});
