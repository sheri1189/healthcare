import { MemoryStore, type LocalDoseLog } from '../localStore';
import { flushDoseQueue } from '../sync';

const log = (clientId: string, dueMs: number, synced = false): LocalDoseLog => ({
  clientId,
  scheduleId: 's1',
  dueMs,
  status: 'taken',
  actedMs: dueMs + 1000,
  synced,
});

describe('MemoryStore', () => {
  it('keeps one log per dose and never overwrites a synced one', async () => {
    const store = new MemoryStore();
    await store.upsertDoseLog(log('a', 1000));
    await store.upsertDoseLog({ ...log('b', 1000), status: 'skipped' });
    expect((await store.loadPendingLogs()).map((item) => item.clientId)).toEqual(['b']);
    await store.markSynced(['b']);
    await store.upsertDoseLog(log('c', 1000));
    expect((await store.loadDoseLogs(0, 5000)).map((item) => item.clientId)).toEqual(['b']);
  });

  it('filters logs by range and clears everything', async () => {
    const store = new MemoryStore();
    await store.upsertDoseLog(log('a', 1000));
    await store.upsertDoseLog(log('b', 9000));
    await store.saveMedicines('p1', '[]');
    expect(await store.loadDoseLogs(0, 5000)).toHaveLength(1);
    expect(await store.loadAllMedicines()).toEqual(['[]']);
    await store.clearAll();
    expect(await store.loadDoseLogs(0, 99999)).toEqual([]);
    expect(await store.loadMedicines('p1')).toBeNull();
  });
});

describe('flushDoseQueue', () => {
  it('sends pending logs once and marks them synced', async () => {
    const store = new MemoryStore();
    await store.upsertDoseLog(log('a', 1000));
    await store.upsertDoseLog(log('b', 2000));
    const send = jest.fn(async (logs: LocalDoseLog[]) =>
      logs.map((item) => ({ clientId: item.clientId, result: 'created' })),
    );
    const first = await flushDoseQueue(store, send);
    expect(first).toEqual({ sent: 2, accepted: 2, rejected: 0 });
    const second = await flushDoseQueue(store, send);
    expect(second.sent).toBe(0);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('counts rejected logs and stops retrying them', async () => {
    const store = new MemoryStore();
    await store.upsertDoseLog(log('a', 1000));
    const send = jest.fn(async (logs: LocalDoseLog[]) =>
      logs.map((item) => ({ clientId: item.clientId, result: 'rejected' })),
    );
    expect(await flushDoseQueue(store, send)).toEqual({ sent: 1, accepted: 0, rejected: 1 });
    expect(await store.loadPendingLogs()).toEqual([]);
  });

  it('keeps logs pending when the network fails', async () => {
    const store = new MemoryStore();
    await store.upsertDoseLog(log('a', 1000));
    const send = jest.fn(async () => {
      throw new Error('offline');
    });
    await expect(flushDoseQueue(store, send)).rejects.toThrow('offline');
    expect(await store.loadPendingLogs()).toHaveLength(1);
  });

  it('sends in batches of 100', async () => {
    const store = new MemoryStore();
    for (let index = 0; index < 250; index += 1) {
      await store.upsertDoseLog(log(`c${index}`, 1000 + index));
    }
    const send = jest.fn(async (logs: LocalDoseLog[]) =>
      logs.map((item) => ({ clientId: item.clientId, result: 'created' })),
    );
    await flushDoseQueue(store, send);
    expect(send).toHaveBeenCalledTimes(3);
  });
});
