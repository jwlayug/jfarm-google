export type DbBackend = 'firebase' | 'sqlite';

const DB_BACKEND_STORAGE_KEY = 'jfarm_db_backend';

export function getDbBackend(): DbBackend {
  if (typeof window === 'undefined') return 'firebase';
  try {
    const val = window.localStorage.getItem(DB_BACKEND_STORAGE_KEY);
    return val === 'sqlite' ? 'sqlite' : 'firebase';
  } catch {
    return 'firebase';
  }
}

export const DB_BACKEND_CHANGE_EVENT = 'jfarm-backend-change';

export function setDbBackend(mode: DbBackend, reload = true): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DB_BACKEND_STORAGE_KEY, mode);
    if (reload) {
      window.location.reload();
    } else {
      window.dispatchEvent(new CustomEvent(DB_BACKEND_CHANGE_EVENT, { detail: mode }));
    }
  } catch {
    // ignore storage errors
  }
}

export function isSqliteMode(): boolean {
  return getDbBackend() === 'sqlite';
}
