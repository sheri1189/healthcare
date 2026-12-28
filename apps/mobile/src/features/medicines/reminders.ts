import { DAY_MS, occurrences } from './dosePlan';
import type { LocalDoseLog } from './localStore';
import { useReminderStatus, type ReminderKind } from './reminderStatus';
import type { MedicineEntry } from './schema';

export const REMINDER_PREFIX = 'dose:';
export const SNOOZE_PREFIX = 'snooze:';
export const FOLLOWUP_PREFIX = 'followup:';
export const REMINDER_CHANNEL = 'doses';
export const WINDOW_DAYS = 7;
export const MAX_REMINDERS = 60;
export const SNOOZE_MINUTES = 10;

export type PlannedReminder = { id: string; atMs: number };
export type ReminderPermission = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export const reminderIdFor = (dueMs: number): string => `${REMINDER_PREFIX}${dueMs}`;

export function planReminders(
  entries: MedicineEntry[],
  logs: LocalDoseLog[],
  nowMs: number,
): PlannedReminder[] {
  const handled = new Set(logs.map((log) => `${log.scheduleId}:${log.dueMs}`));
  const times = new Set<number>();
  for (const { item } of entries) {
    const schedule = item.schedule;
    if (!schedule || !schedule.active || item.frequency === 'as_needed') {
      continue;
    }
    const due = occurrences({
      frequency: item.frequency,
      times: schedule.times,
      intervalHours: item.interval_hours,
      weekday: item.weekday,
      startDate: schedule.start_date,
      endDate: schedule.end_date,
      fromMs: nowMs,
      toMs: nowMs + WINDOW_DAYS * DAY_MS,
    });
    for (const dueMs of due) {
      if (!handled.has(`${schedule.id}:${dueMs}`)) {
        times.add(dueMs);
      }
    }
  }
  return [...times]
    .sort((a, b) => a - b)
    .slice(0, MAX_REMINDERS)
    .map((atMs) => ({ id: reminderIdFor(atMs), atMs }));
}

type NotificationsModule = typeof import('expo-notifications');

let loaded: Promise<NotificationsModule | null> | null = null;

const loadNotifications = (): Promise<NotificationsModule | null> => {
  if (!loaded) {
    loaded = import('expo-notifications')
      .then(async (module) => {
        module.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
          }),
        });
        await module
          .setNotificationChannelAsync(REMINDER_CHANNEL, {
            name: REMINDER_CHANNEL,
            importance: module.AndroidImportance.HIGH,
            lockscreenVisibility: module.AndroidNotificationVisibility.PRIVATE,
          })
          .catch(() => null);
        return module;
      })
      .catch(() => null);
  }
  return loaded;
};

export async function getReminderPermission(): Promise<ReminderPermission> {
  const module = await loadNotifications();
  if (!module) {
    return 'unavailable';
  }
  try {
    const result = await module.getPermissionsAsync();
    if (result.granted) {
      return 'granted';
    }
    return result.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'unavailable';
  }
}

export async function requestReminderPermission(): Promise<ReminderPermission> {
  const module = await loadNotifications();
  if (!module) {
    return 'unavailable';
  }
  try {
    const result = await module.requestPermissionsAsync();
    return result.granted ? 'granted' : 'denied';
  } catch {
    return 'unavailable';
  }
}

export type ReminderText = { title: string; body: string };

let applyChain: Promise<unknown> = Promise.resolve();

export const withReminderLock = <T>(task: () => Promise<T>): Promise<T> => {
  const run = applyChain.then(task, task);
  applyChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
};

const reportResult = (kind: ReminderKind, ok: boolean): boolean => {
  useReminderStatus.getState().setProblem(kind, ok ? null : 'failed');
  return ok;
};

export function applyReminders(
  planned: PlannedReminder[],
  text: ReminderText,
): Promise<boolean> {
  return withReminderLock(() => applyRemindersNow(planned, text)).then((ok) =>
    reportResult('dose', ok),
  );
}

async function applyRemindersNow(
  planned: PlannedReminder[],
  text: ReminderText,
): Promise<boolean> {
  const module = await loadNotifications();
  if (!module) {
    return false;
  }
  try {
    const wanted = new Map(planned.map((item) => [item.id, item.atMs]));
    const existing = await module.getAllScheduledNotificationsAsync();
    const have = new Set<string>();
    for (const request of existing) {
      if (!request.identifier.startsWith(REMINDER_PREFIX)) {
        continue;
      }
      if (wanted.has(request.identifier)) {
        have.add(request.identifier);
      } else {
        await module.cancelScheduledNotificationAsync(request.identifier);
      }
    }
    for (const [id, atMs] of wanted) {
      if (have.has(id)) {
        continue;
      }
      await module.scheduleNotificationAsync({
        identifier: id,
        content: { title: text.title, body: text.body, sound: true },
        trigger: {
          type: module.SchedulableTriggerInputTypes.DATE,
          date: atMs,
          channelId: REMINDER_CHANNEL,
        },
      });
    }
    return true;
  } catch {
    return false;
  }
}

export function applyFollowupReminders(
  planned: PlannedReminder[],
  text: ReminderText,
): Promise<boolean> {
  return withReminderLock(() => applyFollowupRemindersNow(planned, text)).then((ok) =>
    reportResult('followup', ok),
  );
}

async function applyFollowupRemindersNow(
  planned: PlannedReminder[],
  text: ReminderText,
): Promise<boolean> {
  const module = await loadNotifications();
  if (!module) {
    return false;
  }
  try {
    const existing = await module.getAllScheduledNotificationsAsync();
    for (const request of existing) {
      if (request.identifier.startsWith(FOLLOWUP_PREFIX)) {
        await module.cancelScheduledNotificationAsync(request.identifier);
      }
    }
    for (const item of planned) {
      await module.scheduleNotificationAsync({
        identifier: item.id,
        content: { title: text.title, body: text.body, sound: true },
        trigger: {
          type: module.SchedulableTriggerInputTypes.DATE,
          date: item.atMs,
          channelId: REMINDER_CHANNEL,
        },
      });
    }
    return true;
  } catch {
    return false;
  }
}

export function scheduleSnooze(
  nowMs: number,
  text: ReminderText,
  minutes: number = SNOOZE_MINUTES,
): Promise<boolean> {
  return withReminderLock(() => scheduleSnoozeNow(nowMs, text, minutes));
}

async function scheduleSnoozeNow(
  nowMs: number,
  text: ReminderText,
  minutes: number,
): Promise<boolean> {
  const module = await loadNotifications();
  if (!module) {
    return false;
  }
  try {
    await module.scheduleNotificationAsync({
      identifier: `${SNOOZE_PREFIX}${nowMs}`,
      content: { title: text.title, body: text.body, sound: true },
      trigger: {
        type: module.SchedulableTriggerInputTypes.DATE,
        date: nowMs + minutes * 60 * 1000,
        channelId: REMINDER_CHANNEL,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export function cancelAllReminders(): Promise<void> {
  return withReminderLock(cancelAllRemindersNow);
}

async function cancelAllRemindersNow(): Promise<void> {
  const module = await loadNotifications();
  if (!module) {
    return;
  }
  try {
    const existing = await module.getAllScheduledNotificationsAsync();
    for (const request of existing) {
      if (
        request.identifier.startsWith(REMINDER_PREFIX) ||
        request.identifier.startsWith(SNOOZE_PREFIX) ||
        request.identifier.startsWith(FOLLOWUP_PREFIX)
      ) {
        await module.cancelScheduledNotificationAsync(request.identifier);
      }
    }
  } catch {
    return;
  }
}
