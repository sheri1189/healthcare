import { HeartPulse, type LucideIcon } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import {
  Card,
  Icon,
  IconButton,
  KeyboardAwareScrollView,
  LanguageButton,
  OfflineBanner,
  Reveal,
  Text,
} from '@/components/ui';
import { ChevronLeft } from 'lucide-react-native';
import { APP_NAME } from '@/config/app';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export type AuthScaffoldProps = {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  onBack?: () => void;
  footer?: ReactNode;
  children: ReactNode;
};

const MARK = 48;
const OVERLAP = spacing.xl;

export function AuthScaffold({
  title,
  subtitle,
  icon = HeartPulse,
  onBack,
  footer,
  children,
}: AuthScaffoldProps) {
  const { t } = useTranslation();
  const { colors, gradients, isRtl, elevation } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <KeyboardAwareScrollView contentContainerStyle={styles.scroll}>
        <LinearGradient
          colors={gradients.hero}
          start={{ x: isRtl ? 1 : 0, y: 0 }}
          end={{ x: isRtl ? 0 : 1, y: 1 }}
          style={[styles.header, { paddingTop: insets.top + spacing.md }]}
        >
          <View style={styles.topRow}>
            {onBack ? (
              <IconButton
                icon={ChevronLeft}
                label={t('common.back')}
                onPress={onBack}
                directional
              />
            ) : (
              <View style={styles.spacer} />
            )}
            <LanguageButton />
          </View>
          <Reveal>
            <View style={styles.brandRow}>
              <View style={[styles.mark, { backgroundColor: colors.surface }]}>
                <Icon icon={icon} tone="brand" />
              </View>
              <Text weight="bold" tone="onPrimary">
                {APP_NAME}
              </Text>
            </View>
          </Reveal>
          <Reveal index={1}>
            <View style={styles.copy}>
              <Text variant="title" weight="bold" tone="onPrimary" accessibilityRole="header">
                {title}
              </Text>
              {subtitle ? <Text tone="onPrimary">{subtitle}</Text> : null}
            </View>
          </Reveal>
        </LinearGradient>
        <OfflineBanner />
        <View style={styles.body}>
          <Reveal index={2}>
            <Card elevated="md" style={[styles.card, elevation('md')]}>
              {children}
            </Card>
          </Reveal>
          {footer ? <Reveal index={3}>{footer}</Reveal> : null}
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingBottom: spacing.xxl,
  },
  header: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl + OVERLAP,
    borderBottomLeftRadius: radius.sheet,
    borderBottomRightRadius: radius.sheet,
    gap: spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  spacer: {
    width: 48,
    height: 48,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  mark: {
    width: MARK,
    height: MARK,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    gap: spacing.sm,
  },
  body: {
    paddingHorizontal: spacing.lg,
    marginTop: -OVERLAP,
    gap: spacing.lg,
  },
  card: {
    gap: spacing.lg,
  },
});
