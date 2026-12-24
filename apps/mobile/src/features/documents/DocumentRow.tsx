import { FileText, FlaskConical, ImageIcon, ScanLine, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, Icon, PressableScale, Text } from '@/components/ui';
import { useFormat } from '@/i18n/format';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import type { AppDocument, DocumentType } from './schema';

const icons: Record<DocumentType, LucideIcon> = {
  prescription: FileText,
  lab: FlaskConical,
  radiograph: ScanLine,
  other: ImageIcon,
};

type Props = {
  document: AppDocument;
  onPress: () => void;
};

export function DocumentRow({ document, onPress }: Props) {
  const { t } = useTranslation();
  const format = useFormat();
  const { colors } = useTheme();
  const label = t(`documents.type.${document.type}`);
  const subtitle = document.taken_on
    ? t('documents.takenOn', { date: format.date(new Date(document.taken_on)) })
    : t('documents.addedOn', { date: format.date(new Date(document.created_at)) });

  return (
    <PressableScale
      haptic
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${subtitle}`}
      onPress={onPress}
      style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
        <Icon icon={icons[document.type]} tone="brand" />
      </View>
      <View style={styles.text}>
        <Text weight="semibold">{label}</Text>
        <Text variant="small" tone="secondary">
          {subtitle}
        </Text>
      </View>
      {document.is_sample ? <Badge tone="neutral" label={t('documents.sample')} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
  },
});
