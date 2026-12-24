import { apiRequest } from '@/lib/api';

import type { LocalDoseLog, LocalStore } from './localStore';
import { doseSyncSchema } from './schema';

const BATCH_SIZE = 100;

export type SyncSummary = { sent: number; accepted: number; rejected: number };

export type DoseSender = (logs: LocalDoseLog[]) => Promise<{ clientId: string; result: string }[]>;

export const sendToServer: DoseSender = async (logs) => {
  const body = {
    logs: logs.map((log) => ({
      schedule_id: log.scheduleId,
      due_at: new Date(log.dueMs).toISOString(),
      status: log.status,
      client_id: log.clientId,
      acted_at: new Date(log.actedMs).toISOString(),
    })),
  };
  const response = doseSyncSchema.parse(
    await apiRequest<unknown>('/doses/sync', { method: 'POST', body, timeoutMs: 20_000 }),
  );
  return response.results.map((item) => ({ clientId: item.client_id, result: item.result }));
};

export async function flushDoseQueue(
  store: LocalStore,
  send: DoseSender = sendToServer,
): Promise<SyncSummary> {
  const pending = await store.loadPendingLogs();
  const summary: SyncSummary = { sent: pending.length, accepted: 0, rejected: 0 };
  for (let start = 0; start < pending.length; start += BATCH_SIZE) {
    const batch = pending.slice(start, start + BATCH_SIZE);
    const results = await send(batch);
    const done: string[] = [];
    for (const item of results) {
      done.push(item.clientId);
      if (item.result === 'rejected') {
        summary.rejected += 1;
      } else {
        summary.accepted += 1;
      }
    }
    await store.markSynced(done);
  }
  return summary;
}
