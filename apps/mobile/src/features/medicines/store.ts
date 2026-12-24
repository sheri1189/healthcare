import type { LocalStore } from './localStore';
import { SqliteStore } from './sqliteStore';

let current: LocalStore | null = null;

export const getLocalStore = (): LocalStore => {
  if (!current) {
    current = new SqliteStore();
  }
  return current;
};

export const setLocalStoreForTests = (store: LocalStore | null): void => {
  current = store;
};
