import * as SQLite from 'expo-sqlite';

import type { LocalDoseLog, LocalStore } from './localStore';

type LogRow = {
  client_id: string;
  schedule_id: string;
  due_ms: number;
  status: 'taken' | 'skipped';
  acted_ms: number;
  synced: number;
};

const toLog = (row: LogRow): LocalDoseLog => ({
  clientId: row.client_id,
  scheduleId: row.schedule_id,
  dueMs: row.due_ms,
  status: row.status,
  actedMs: row.acted_ms,
  synced: row.synced === 1,
});

export class SqliteStore implements LocalStore {
  private database: Promise<SQLite.SQLiteDatabase> | null = null;

  private open(): Promise<SQLite.SQLiteDatabase> {
    if (!this.database) {
      this.database = (async () => {
        const db = await SQLite.openDatabaseAsync('shifora-care.db');
        await db.execAsync(`
          PRAGMA journal_mode = WAL;
          CREATE TABLE IF NOT EXISTS medicine_cache (
            profile_id TEXT PRIMARY KEY NOT NULL,
            json TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS dose_logs (
            client_id TEXT PRIMARY KEY NOT NULL,
            schedule_id TEXT NOT NULL,
            due_ms INTEGER NOT NULL,
            status TEXT NOT NULL,
            acted_ms INTEGER NOT NULL,
            synced INTEGER NOT NULL DEFAULT 0,
            UNIQUE (schedule_id, due_ms)
          );
        `);
        return db;
      })();
    }
    return this.database;
  }

  async saveMedicines(profileId: string, json: string): Promise<void> {
    const db = await this.open();
    await db.runAsync('INSERT OR REPLACE INTO medicine_cache (profile_id, json) VALUES (?, ?)', [
      profileId,
      json,
    ]);
  }

  async loadMedicines(profileId: string): Promise<string | null> {
    const db = await this.open();
    const row = await db.getFirstAsync<{ json: string }>(
      'SELECT json FROM medicine_cache WHERE profile_id = ?',
      [profileId],
    );
    return row?.json ?? null;
  }

  async loadAllMedicines(): Promise<string[]> {
    const db = await this.open();
    const rows = await db.getAllAsync<{ json: string }>('SELECT json FROM medicine_cache');
    return rows.map((row) => row.json);
  }

  async upsertDoseLog(entry: LocalDoseLog): Promise<void> {
    const db = await this.open();
    const existing = await db.getFirstAsync<LogRow>(
      'SELECT * FROM dose_logs WHERE schedule_id = ? AND due_ms = ?',
      [entry.scheduleId, entry.dueMs],
    );
    if (existing && existing.client_id !== entry.clientId) {
      if (existing.synced === 1) {
        return;
      }
      await db.runAsync('DELETE FROM dose_logs WHERE client_id = ?', [existing.client_id]);
    }
    await db.runAsync(
      'INSERT OR REPLACE INTO dose_logs (client_id, schedule_id, due_ms, status, acted_ms, synced) VALUES (?, ?, ?, ?, ?, ?)',
      [entry.clientId, entry.scheduleId, entry.dueMs, entry.status, entry.actedMs, entry.synced ? 1 : 0],
    );
  }

  async loadDoseLogs(fromMs: number, toMs: number): Promise<LocalDoseLog[]> {
    const db = await this.open();
    const rows = await db.getAllAsync<LogRow>(
      'SELECT * FROM dose_logs WHERE due_ms >= ? AND due_ms < ?',
      [fromMs, toMs],
    );
    return rows.map(toLog);
  }

  async loadPendingLogs(): Promise<LocalDoseLog[]> {
    const db = await this.open();
    const rows = await db.getAllAsync<LogRow>('SELECT * FROM dose_logs WHERE synced = 0');
    return rows.map(toLog);
  }

  async markSynced(clientIds: string[]): Promise<void> {
    const db = await this.open();
    for (const id of clientIds) {
      await db.runAsync('UPDATE dose_logs SET synced = 1 WHERE client_id = ?', [id]);
    }
  }

  async clearAll(): Promise<void> {
    const db = await this.open();
    await db.execAsync('DELETE FROM medicine_cache; DELETE FROM dose_logs;');
  }
}
