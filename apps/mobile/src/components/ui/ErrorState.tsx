import { CircleAlert, WifiOff, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Button } from './Button';
import { Text } from './Text';

export type ErrorStateProps = {
  title: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  offline?: boolean;
};

export function ErrorState({ title, message, onRetry, retryLabel, offline = false }: ErrorStateProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const Icon: LucideIcon = offline ? WifiOff : CircleAlert;
  const tone = offline ? colors.textSecondary : colors.danger;

  return (
    <View accessible accessibilityRole="alert" style={styles.container}>
      <View style={[styles.iconWrap, { borderColor: tone, backgroundColor: colors.surface }]}>
        <Icon size={32} color={tone} />
      </View>
      <Text variant="lead" weight="semibold" style={styles.centered}>
        {title}
      </Text>
      {message ? (
        <Text tone="secondary" style={styles.centered}>
          {message}
        </Text>
      ) : null}
      {onRetry ? (
        <Button
          label={retryLabel ?? t('common.retry')}
          onPress={onRetry}
          variant="secondary"
          fullWidth={false}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: {
    textAlign: 'center',
  },
});
