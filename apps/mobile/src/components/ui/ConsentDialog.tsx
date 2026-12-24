import { useTranslation } from 'react-i18next';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Button } from './Button';
import { Text } from './Text';

export type ConsentDialogProps = {
  visible: boolean;
  title: string;
  body: string;
  onAccept: () => void;
  onDecline: () => void;
  acceptLabel?: string;
  declineLabel?: string;
};

export function ConsentDialog({
  visible,
  title,
  body,
  onAccept,
  onDecline,
  acceptLabel,
  declineLabel,
}: ConsentDialogProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDecline} statusBarTranslucent>
      <View style={styles.backdrop}>
        <View
          accessibilityViewIsModal
          style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Text variant="lead" weight="bold" accessibilityRole="header">
            {title}
          </Text>
          <ScrollView style={styles.body}>
            <Text tone="secondary">{body}</Text>
          </ScrollView>
          <Button label={acceptLabel ?? t('consent.agree')} onPress={onAccept} />
          <Button label={declineLabel ?? t('consent.decline')} onPress={onDecline} variant="ghost" />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  dialog: {
    borderRadius: radius.card,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
    maxHeight: '85%',
  },
  body: {
    flexGrow: 0,
  },
});
