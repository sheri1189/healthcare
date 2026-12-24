export type LocalDoseLog = {
  clientId: string;
  scheduleId: string;
  dueMs: number;
  status: 'taken' | 'skipped';
  actedMs: number;
  synced: boolean;
};

export interface LocalStore {
  saveMedicines(profileId: string, json: string): Promise<void>;
  loadMedicines(profileId: string): Promise<string | null>;
  loadAllMedicines(): Promise<string[]>;
  upsertDoseLog(entry: LocalDoseLog): Promise<void>;
  loadDoseLogs(fromMs: number, toMs: number): Promise<LocalDoseLog[]>;
  loadPendingLogs(): Promise<LocalDoseLog[]>;
  markSynced(clientIds: string[]): Promise<void>;
  clearAll(): Promise<void>;
}

export class MemoryStore implements LocalStore {
  private medicines = new Map<string, string>();
  private logs = new Map<string, LocalDoseLog>();

  async saveMedicines(profileId: string, json: string): Promise<void> {
    this.medicines.set(profileId, json);
  }

  async loadMedicines(profileId: string): Promise<string | null> {
    return this.medicines.get(profileId) ?? null;
  }

  async loadAllMedicines(): Promise<string[]> {
    return [...this.medicines.values()];
  }

  async upsertDoseLog(entry: LocalDoseLog): Promise<void> {
    const existing = [...this.logs.values()].find(
      (item) => item.scheduleId === entry.scheduleId && item.dueMs === entry.dueMs,
    );
    if (existing && existing.clientId !== entry.clientId) {
      if (existing.synced) {
        return;
      }
      this.logs.delete(existing.clientId);
    }
    this.logs.set(entry.clientId, entry);
  }

  async loadDoseLogs(fromMs: number, toMs: number): Promise<LocalDoseLog[]> {
    return [...this.logs.values()].filter((item) => item.dueMs >= fromMs && item.dueMs < toMs);
  }

  async loadPendingLogs(): Promise<LocalDoseLog[]> {
    return [...this.logs.values()].filter((item) => !item.synced);
  }

  async markSynced(clientIds: string[]): Promise<void> {
    for (const id of clientIds) {
      const entry = this.logs.get(id);
      if (entry) {
        this.logs.set(id, { ...entry, synced: true });
      }
    }
  }

  async clearAll(): Promise<void> {
    this.medicines.clear();
    this.logs.clear();
  }
}
