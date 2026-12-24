import * as Haptics from 'expo-haptics';

export const selectionFeedback = (): void => {
  void Haptics.selectionAsync().catch(() => undefined);
};

export const impactFeedback = (): void => {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
};

export const warningFeedback = (): void => {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
};
