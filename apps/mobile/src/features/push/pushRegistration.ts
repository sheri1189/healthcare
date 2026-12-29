import { Platform } from 'react-native';
import { create } from 'zustand';

import { apiRequest } from '@/lib/api';
import { readString, writeString } from '@/lib/storage';

export type PushStatus =
  | 'unknown'
  | 'enabled'
  | 'permission_denied'
  | 'needs_development_build'
  | 'consent_missing'
  | 'unavailable'
  | 'error';

type PushStatusState = {
  status: PushStatus;
  setStatus: (status: PushStatus) => void;
};

export const usePushStatus = create<PushStatusState>((set) => ({
  status: 'unknown',
  setStatus: (status) => set({ status }),
}));

const TOKEN_KEY = 'shifora.pushToken';

export const storedPushToken = (): string | null => readString(TOKEN_KEY) || null;

type NotificationsModule = typeof import('expo-notifications');

export type PushDeps = {
  loadNotifications: () => Promise<NotificationsModule | null>;
  projectId: () => Promise<string | null>;
  platform: string;
  post: (path: string, body: unknown) => Promise<void>;
  remove: (path: string, body: unknown) => Promise<void>;
};

const defaultDeps: PushDeps = {
  loadNotifications: async () => {
    try {
      return await import('expo-notifications');
    } catch {
      return null;
    }
  },
  projectId: async () => {
    try {
      const Constants = (await import('expo-constants')).default;
      return Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? null;
    } catch {
      return null;
    }
  },
  platform: Platform.OS,
  post: async (path, body) => {
    await apiRequest(path, { method: 'POST', body });
  },
  remove: async (path, body) => {
    await apiRequest(path, { method: 'DELETE', body });
  },
};

export async function registerCaregiverPush(
  consentGranted: boolean,
  deps: PushDeps = defaultDeps,
): Promise<PushStatus> {
  const setStatus = usePushStatus.getState().setStatus;
  if (!consentGranted) {
    setStatus('consent_missing');
    return 'consent_missing';
  }
  if (deps.platform !== 'ios' && deps.platform !== 'android') {
    setStatus('unavailable');
    return 'unavailable';
  }
  const notifications = await deps.loadNotifications();
  if (!notifications) {
    setStatus('needs_development_build');
    return 'needs_development_build';
  }
  try {
    let permission = await notifications.getPermissionsAsync();
    if (!permission.granted) {
      permission = await notifications.requestPermissionsAsync();
    }
    if (!permission.granted) {
      setStatus('permission_denied');
      return 'permission_denied';
    }
  } catch {
    setStatus('unavailable');
    return 'unavailable';
  }
  const projectId = await deps.projectId();
  if (!projectId) {
    setStatus('needs_development_build');
    return 'needs_development_build';
  }
  let token: string;
  try {
    token = (await notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    setStatus('needs_development_build');
    return 'needs_development_build';
  }
  try {
    await deps.post('/me/push-tokens', { token, platform: deps.platform });
  } catch {
    setStatus('error');
    return 'error';
  }
  writeString(TOKEN_KEY, token);
  setStatus('enabled');
  return 'enabled';
}

export async function unregisterCaregiverPush(deps: PushDeps = defaultDeps): Promise<void> {
  const token = storedPushToken();
  writeString(TOKEN_KEY, '');
  usePushStatus.getState().setStatus('unknown');
  if (!token) {
    return;
  }
  try {
    await deps.remove('/me/push-tokens', { token });
  } catch {
    return;
  }
}

export function isCaregiverAlertData(data: unknown): boolean {
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as Record<string, unknown>).type === 'caregiver_alert'
  );
}

export async function installCaregiverAlertTapHandler(
  openCaregivers: () => void,
  deps: PushDeps = defaultDeps,
): Promise<() => void> {
  const notifications = await deps.loadNotifications();
  if (!notifications) {
    return () => undefined;
  }
  try {
    const last = notifications.getLastNotificationResponse();
    if (last && isCaregiverAlertData(last.notification.request.content.data)) {
      openCaregivers();
      notifications.clearLastNotificationResponse();
    }
    const subscription = notifications.addNotificationResponseReceivedListener((response) => {
      if (isCaregiverAlertData(response.notification.request.content.data)) {
        openCaregivers();
      }
    });
    return () => subscription.remove();
  } catch {
    return () => undefined;
  }
}
