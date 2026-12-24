import { CircleAlert, RefreshCw, WifiOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { toneColor } from '@/theme/tone';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Button } from './Button';
import { Icon } from './Icon';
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
  const tone = offline ? 'secondary' : 'danger';

  return (
    <View accessible accessibilityRole="alert" style={styles.container}>
      <View
        style={[
          styles.iconWrap,
          { borderColor: toneColor(colors, tone), backgroundColor: colors.surface },
        ]}
      >
        <Icon icon={offline ? WifiOff : CircleAlert} size="lg" tone={tone} />
      </View>
      <Text variant="heading" weight="semibold" style={styles.centered}>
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
          icon={RefreshCw}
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
