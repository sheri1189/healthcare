import { BlurView } from 'expo-blur';
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toneColor, type Tone } from '@/theme/tone';
import { blur, motion, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Icon } from './Icon';
import { Text } from './Text';

export type ToastTone = 'success' | 'warning' | 'danger' | 'neutral';

type ToastMessage = { id: number; message: string; tone: ToastTone };

type ToastApi = {
  show: (message: string, tone?: ToastTone) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const icons: Record<ToastTone, LucideIcon> = {
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
  neutral: Info,
};

const tones: Record<ToastTone, Tone> = {
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  neutral: 'secondary',
};

const DISPLAY_MS = 3500;

export function ToastProvider({ children }: { children: ReactNode }) {
  const { colors, scheme, elevation } = useTheme();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState<ToastMessage | null>(null);
  const counter = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  const show = useCallback((message: string, tone: ToastTone = 'neutral') => {
    counter.current += 1;
    setCurrent({ id: counter.current, message, tone });
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => setCurrent(null), DISPLAY_MS);
  }, []);

  const api = useMemo<ToastApi>(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <View pointerEvents="none" style={[styles.host, { bottom: insets.bottom + spacing.lg }]}>
        {current ? (
          <Animated.View
            key={current.id}
            entering={FadeInDown.duration(motion.normal).reduceMotion(ReduceMotion.System)}
            exiting={FadeOutDown.duration(motion.fast).reduceMotion(ReduceMotion.System)}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            style={[
              styles.toast,
              elevation('md'),
              { borderColor: toneColor(colors, tones[current.tone]), backgroundColor: colors.surface },
            ]}
          >
            <BlurView
              intensity={blur.toast}
              tint={scheme === 'dark' ? 'dark' : 'light'}
              style={StyleSheet.absoluteFill}
            />
            <Icon icon={icons[current.tone]} tone={tones[current.tone]} />
            <Text variant="small" weight="semibold" style={styles.message}>
              {current.message}
            </Text>
          </Animated.View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return api;
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderRadius: radius.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    maxWidth: 480,
    overflow: 'hidden',
  },
  message: {
    flexShrink: 1,
  },
});
