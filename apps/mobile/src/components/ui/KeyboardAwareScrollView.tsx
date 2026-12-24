import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Keyboard,
  ScrollView,
  StyleSheet,
  TextInput,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { subscribeToInputFocus } from '@/lib/focusBus';
import { spacing } from '@/theme/tokens';

export type KeyboardAwareScrollViewProps = {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
};

const REVEAL_DELAY_MS = 120;
const CLEARANCE = spacing.xl + spacing.lg;

export function KeyboardAwareScrollView({
  children,
  contentContainerStyle,
}: KeyboardAwareScrollViewProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const keyboardTop = useRef<number | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const revealFocusedInput = useCallback(() => {
    const top = keyboardTop.current;
    const focused = TextInput.State.currentlyFocusedInput?.();
    if (top === null || !focused) {
      return;
    }
    focused.measureInWindow((_x, y, _width, height) => {
      const overflow = y + height + CLEARANCE - top;
      if (overflow > 0) {
        scrollRef.current?.scrollTo({ y: offset.current + overflow, animated: true });
      }
    });
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardTop.current = event.endCoordinates.screenY;
      setKeyboardHeight(event.endCoordinates.height);
      setTimeout(revealFocusedInput, REVEAL_DELAY_MS);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
      setKeyboardHeight(0);
    });
    const unsubscribe = subscribeToInputFocus(() => {
      setTimeout(revealFocusedInput, REVEAL_DELAY_MS);
    });
    return () => {
      show.remove();
      hide.remove();
      unsubscribe();
    };
  }, [revealFocusedInput]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = event.nativeEvent.contentOffset.y;
  };

  return (
    <ScrollView
      ref={scrollRef}
      onScroll={onScroll}
      scrollEventThrottle={16}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[contentContainerStyle, { paddingBottom: keyboardHeight }]}
      style={styles.fill}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
