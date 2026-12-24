import { X } from 'lucide-react-native';
import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { blur, motion, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { IconButton } from './IconButton';
import { Text } from './Text';

export type BottomSheetProps = {
  visible: boolean;
  title: string;
  onClose: () => void;
  closeLabel: string;
  children: ReactNode;
};

export function BottomSheet({ visible, title, onClose, closeLabel, children }: BottomSheetProps) {
  const { colors, scheme, elevation } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <Animated.View
          entering={FadeIn.duration(motion.fast).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(motion.fast).reduceMotion(ReduceMotion.System)}
          style={StyleSheet.absoluteFill}
        >
          <BlurView
            intensity={blur.sheet}
            tint={scheme === 'dark' ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            onPress={onClose}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <Animated.View
          entering={SlideInDown.duration(motion.normal).reduceMotion(ReduceMotion.System)}
          exiting={SlideOutDown.duration(motion.normal).reduceMotion(ReduceMotion.System)}
          accessibilityViewIsModal
          style={[
            styles.sheet,
            elevation('lg'),
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              paddingBottom: insets.bottom + spacing.lg,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.header}>
            <Text variant="heading" weight="bold" accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            <IconButton icon={X} label={closeLabel} onPress={onClose} />
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.md,
    maxHeight: '85%',
  },
  handle: {
    alignSelf: 'center',
    width: 48,
    height: 4,
    borderRadius: radius.pill,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  title: {
    flex: 1,
  },
});
