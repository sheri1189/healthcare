import { useCallback, useEffect, useMemo, useState } from 'react';

import { dayRange, karachiDateOf, occurrences, statusFor, type DoseState } from './dosePlan';
import { pullServerDoses, recordDose } from './engine';
import type { LocalDoseLog } from './localStore';
import { flattenMedicines, type MedicineEntry, type Prescription } from './schema';
import { getLocalStore } from './store';

export type TodayDose = {
  key: string;
  scheduleId: string;
  itemId: string;
  name: string;
  strength: string | null;
  dueMs: number;
  status: DoseState;
  synced: boolean;
};

const TICK_MS = 60_000;

export const buildDoses = (
  entries: MedicineEntry[],
  logs: LocalDoseLog[],
  fromMs: number,
  toMs: number,
  nowMs: number,
): TodayDose[] => {
  const byKey = new Map(logs.map((log) => [`${log.scheduleId}:${log.dueMs}`, log]));
  const doses: TodayDose[] = [];
  for (const { item } of entries) {
    const schedule = item.schedule;
    if (!schedule || !schedule.active) {
      continue;
    }
    const due = occurrences({
      frequency: item.frequency,
      times: schedule.times,
      intervalHours: item.interval_hours,
      weekday: item.weekday,
      startDate: schedule.start_date,
      endDate: schedule.end_date,
      fromMs,
      toMs,
    });
    for (const dueMs of due) {
      const log = byKey.get(`${schedule.id}:${dueMs}`);
      doses.push({
        key: `${schedule.id}:${dueMs}`,
        scheduleId: schedule.id,
        itemId: item.id,
        name: item.name,
        strength: item.strength,
        dueMs,
        status: statusFor(log?.status ?? null, dueMs, nowMs),
        synced: log ? log.synced : true,
      });
    }
  }
  return doses.sort((a, b) => a.dueMs - b.dueMs);
};

export function useTodayDoses(profileId: string | undefined, prescriptions: Prescription[] | undefined) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [logs, setLogs] = useState<LocalDoseLog[]>([]);
  const day = karachiDateOf(nowMs);
  const range = useMemo(() => dayRange(day), [day]);

  const reload = useCallback(async () => {
    setLogs(await getLocalStore().loadDoseLogs(range.fromMs, range.toMs));
  }, [range]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (profileId) {
        await pullServerDoses(profileId, day, day).catch(() => undefined);
      }
      if (active) {
        await reload();
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [profileId, day, reload]);

  const entries = useMemo(() => flattenMedicines(prescriptions ?? []), [prescriptions]);
  const doses = useMemo(
    () => buildDoses(entries, logs, range.fromMs, range.toMs, nowMs),
    [entries, logs, range, nowMs],
  );

  const act = useCallback(
    async (dose: TodayDose, status: 'taken' | 'skipped') => {
      await recordDose(dose.scheduleId, dose.dueMs, status);
      await reload();
    },
    [reload],
  );

  return { doses, act, reload, nowMs };
}
