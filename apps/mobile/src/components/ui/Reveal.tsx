import type { ReactNode } from 'react';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';

import { motion } from '@/theme/tokens';

const STAGGER_MS = 60;

export type RevealProps = {
  index?: number;
  children: ReactNode;
};

export function Reveal({ index = 0, children }: RevealProps) {
  return (
    <Animated.View
      entering={FadeInDown.duration(motion.slow)
        .delay(index * STAGGER_MS)
        .reduceMotion(ReduceMotion.System)}
    >
      {children}
    </Animated.View>
  );
}
