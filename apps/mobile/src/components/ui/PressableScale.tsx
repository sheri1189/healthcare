import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { selectionFeedback } from '@/lib/haptics';
import { motion } from '@/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  haptic?: boolean;
  pressedScale?: number;
};

export function PressableScale({
  style,
  haptic = false,
  pressedScale = 0.97,
  onPressIn,
  onPressOut,
  onPress,
  ...rest
}: PressableScaleProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(event) => {
        scale.set(
          withTiming(pressedScale, { duration: motion.fast, reduceMotion: ReduceMotion.System }),
        );
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scale.set(withTiming(1, { duration: motion.fast, reduceMotion: ReduceMotion.System }));
        onPressOut?.(event);
      }}
      onPress={(event) => {
        if (haptic) {
          selectionFeedback();
        }
        onPress?.(event);
      }}
      style={[style, animatedStyle]}
    />
  );
}
