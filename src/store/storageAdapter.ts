import type { PersistedState } from '../types';

/**
 * Storage abstraction layer.
 * In Phase 2 (Tauri 2.0 desktop app), swap LocalStorageAdapter for a
 * TauriStorageAdapter backed by @tauri-apps/plugin-sql (SQLite) or plugin-fs
 * without changing UI or store logic.
 */
export interface StorageAdapter {
  loadState(): PersistedState | null;
  saveState(state: PersistedState): void;
}

const STORAGE_KEY = 'keylift_state_v1';

export class LocalStorageAdapter implements StorageAdapter {
  loadState(): PersistedState | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PersistedState;
      if (
        !parsed ||
        parsed.version !== 1 ||
        !Array.isArray(parsed.profiles) ||
        parsed.profiles.length === 0
      ) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  saveState(state: PersistedState): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota exceeded gracefully
    }
  }
}

export const storageAdapter: StorageAdapter = new LocalStorageAdapter();
