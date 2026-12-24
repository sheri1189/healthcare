import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { LanguageButton } from './LanguageButton';
import { OfflineBanner } from './OfflineBanner';

export type ScreenProps = {
  children: ReactNode;
  header?: ReactNode;
  scroll?: boolean;
  languageButton?: boolean;
};

const AMBIENT_HEIGHT = 280;

export function Screen({ children, header, scroll = true, languageButton = true }: ScreenProps) {
  const { colors, gradients } = useTheme();

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <LinearGradient
        pointerEvents="none"
        colors={gradients.ambient}
        style={[styles.ambient, { height: AMBIENT_HEIGHT }]}
      />
      <OfflineBanner />
      {header || languageButton ? (
        <View style={styles.header}>
          <View style={styles.headerContent}>{header}</View>
          {languageButton ? <LanguageButton /> : null}
        </View>
      ) : null}
      {scroll ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.root}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <View style={styles.content}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  ambient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  headerContent: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
});
