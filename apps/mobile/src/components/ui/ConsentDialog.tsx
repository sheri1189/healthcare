import { ShieldCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Button } from './Button';
import { Icon } from './Icon';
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
  const { colors, elevation } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDecline} statusBarTranslucent>
      <View style={styles.backdrop}>
        <View
          accessibilityViewIsModal
          style={[
            styles.dialog,
            elevation('lg'),
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
            <Icon icon={ShieldCheck} size="lg" tone="brand" />
          </View>
          <Text variant="heading" weight="bold" accessibilityRole="header">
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
    padding: spacing.xl,
    backgroundColor: 'rgba(8, 18, 22, 0.55)',
  },
  dialog: {
    borderRadius: radius.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.xl,
    gap: spacing.lg,
    maxHeight: '85%',
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexGrow: 0,
  },
});
