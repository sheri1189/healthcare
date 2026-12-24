import i18n from '@/i18n';
import { apiRequest, ApiError } from '@/lib/api';

import { DAY_MS, addDays, dayRange, karachiDateOf } from './dosePlan';
import type { LocalDoseLog, LocalStore } from './localStore';
import {
  applyReminders,
  getReminderPermission,
  planReminders,
  scheduleSnooze,
  WINDOW_DAYS,
} from './reminders';
import {
  doseSchema,
  flattenMedicines,
  prescriptionSchema,
  type MedicineEntry,
  type Prescription,
} from './schema';
import { getLocalStore } from './store';
import { flushDoseQueue, sendToServer } from './sync';
import { z } from 'zod';

export const newClientId = (): string =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === 'x' ? random : (random % 4) + 8).toString(16);
  });

export const parseCachedMedicines = (json: string): Prescription[] => {
  try {
    return z.array(prescriptionSchema).parse(JSON.parse(json));
  } catch {
    return [];
  }
};

export async function loadAllEntries(store: LocalStore): Promise<MedicineEntry[]> {
  const all = await store.loadAllMedicines();
  return all.flatMap((json) => flattenMedicines(parseCachedMedicines(json)));
}

export async function replanReminders(
  store: LocalStore = getLocalStore(),
  nowMs: number = Date.now(),
): Promise<boolean> {
  if ((await getReminderPermission()) !== 'granted') {
    return false;
  }
  const entries = await loadAllEntries(store);
  const logs = await store.loadDoseLogs(nowMs - DAY_MS, nowMs + (WINDOW_DAYS + 1) * DAY_MS);
  const planned = planReminders(entries, logs, nowMs);
  return applyReminders(planned, {
    title: i18n.t('medicines.notification.title'),
    body: i18n.t('medicines.notification.body'),
  });
}

export async function trySync(store: LocalStore = getLocalStore()): Promise<boolean> {
  try {
    const summary = await flushDoseQueue(store);
    if (summary.sent === 0) {
      await sendToServer([]);
    }
    return true;
  } catch {
    return false;
  }
}

export async function recordDose(
  scheduleId: string,
  dueMs: number,
  status: 'taken' | 'skipped',
  store: LocalStore = getLocalStore(),
): Promise<void> {
  const entry: LocalDoseLog = {
    clientId: newClientId(),
    scheduleId,
    dueMs,
    status,
    actedMs: Date.now(),
    synced: false,
  };
  await store.upsertDoseLog(entry);
  await replanReminders(store);
  await trySync(store);
}

export async function snoozeReminder(): Promise<boolean> {
  return scheduleSnooze(Date.now(), {
    title: i18n.t('medicines.notification.title'),
    body: i18n.t('medicines.notification.body'),
  });
}

export async function pullServerDoses(
  profileId: string,
  fromDate: string,
  toDate: string,
  store: LocalStore = getLocalStore(),
): Promise<void> {
  try {
    const body = await apiRequest<unknown>(
      `/doses?profile_id=${profileId}&from_date=${fromDate}&to_date=${toDate}`,
    );
    const doses = z.array(doseSchema).parse(body);
    for (const dose of doses) {
      if (dose.status !== 'taken' && dose.status !== 'skipped') {
        continue;
      }
      const dueMs = Date.parse(dose.due_at);
      await store.upsertDoseLog({
        clientId: `server-${dose.schedule_id}-${dueMs}`,
        scheduleId: dose.schedule_id,
        dueMs,
        status: dose.status,
        actedMs: dose.acted_at ? Date.parse(dose.acted_at) : dueMs,
        synced: true,
      });
    }
  } catch (caught) {
    if (!(caught instanceof ApiError) && !(caught instanceof z.ZodError)) {
      throw caught;
    }
  }
}

export const recentRange = (nowMs: number, days: number): { from: string; to: string } => ({
  from: addDays(karachiDateOf(nowMs), -days),
  to: karachiDateOf(nowMs),
});

export const todayRange = (nowMs: number) => dayRange(karachiDateOf(nowMs));
