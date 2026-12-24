jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const builder = (): object => {
    const proxy: object = new Proxy({}, { get: () => () => proxy });
    return proxy;
  };
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: <T,>(component: T) => component },
    ReduceMotion: { System: 'system' },
    FadeIn: builder(),
    FadeOut: builder(),
    FadeInDown: builder(),
    FadeOutDown: builder(),
    FadeInUp: builder(),
    FadeOutUp: builder(),
    SlideInDown: builder(),
    SlideOutDown: builder(),
    ZoomIn: builder(),
    useSharedValue: <T,>(initial: T) => {
      const shared = {
        value: initial,
        get: () => shared.value,
        set: (next: T) => {
          shared.value = next;
        },
      };
      return shared;
    },
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => false,
    useAnimatedProps: (factory: () => object) => factory(),
    withRepeat: <T,>(value: T) => value,
    withTiming: <T,>(value: T) => value,
  };
});

jest.mock('expo-sqlite/localStorage/install', () => ({}));

jest.mock('expo-localization', () => ({
  getLocales: jest.fn(() => [{ languageCode: 'en', languageTag: 'en-US' }]),
}));

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Warning: 'warning' },
}));

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { addEventListener: jest.fn(() => jest.fn()), fetch: jest.fn() },
  useNetInfo: jest.fn(() => ({ isConnected: true, isInternetReachable: true })),
}));

jest.mock('expo-updates', () => ({ reloadAsync: jest.fn(() => Promise.resolve()) }));

const memory = new Map<string, string>();

Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => (memory.has(key) ? (memory.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      memory.set(key, value);
    },
    removeItem: (key: string) => {
      memory.delete(key);
    },
    clear: () => memory.clear(),
  },
});

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(() => Promise.resolve()),
  getAvailableVoicesAsync: jest.fn(() => Promise.resolve([])),
}));
