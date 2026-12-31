import { useCallback, useSyncExternalStore } from 'react';
import {
  DIRECTORY_FILTER_KEYS,
  DIRECTORY_SORT_KEYS,
  MAX_COMPARE_SELECTION,
  type DirectoryFilterKey,
  type DirectorySortKey,
} from './stations-directory-model';

export const STATIONS_DIRECTORY_STORAGE_KEY = 'bizidashboard-stations-directory:v1';
const STATIONS_DIRECTORY_CHANGE_EVENT = 'bizidashboard:stations-directory-change';

export type StationsDirectoryState = {
  query: string;
  filter: DirectoryFilterKey;
  district: string;
  sort: DirectorySortKey;
  selectedIds: string[];
};

export const DEFAULT_STATIONS_DIRECTORY_STATE: StationsDirectoryState = {
  query: '',
  filter: 'todas',
  district: 'all',
  sort: 'bicis',
  selectedIds: [],
};

function isFilterKey(value: unknown): value is DirectoryFilterKey {
  return typeof value === 'string' && (DIRECTORY_FILTER_KEYS as readonly string[]).includes(value);
}

function isSortKey(value: unknown): value is DirectorySortKey {
  return typeof value === 'string' && (DIRECTORY_SORT_KEYS as readonly string[]).includes(value);
}

export function normalizeDirectorySelectedIds(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (!id || result.includes(id)) continue;
    result.push(id);
    if (result.length >= MAX_COMPARE_SELECTION) break;
  }
  return result;
}

export function parseStationsDirectoryState(rawValue: string | null): StationsDirectoryState {
  if (!rawValue) {
    return DEFAULT_STATIONS_DIRECTORY_STATE;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawValue);
  } catch {
    return DEFAULT_STATIONS_DIRECTORY_STATE;
  }

  if (!parsed || typeof parsed !== 'object') {
    return DEFAULT_STATIONS_DIRECTORY_STATE;
  }

  const record = parsed as Record<string, unknown>;
  return {
    query: typeof record.query === 'string' ? record.query.slice(0, 120) : '',
    filter: isFilterKey(record.filter) ? record.filter : 'todas',
    district:
      typeof record.district === 'string' && record.district.trim().length > 0
        ? record.district
        : 'all',
    sort: isSortKey(record.sort) ? record.sort : 'bicis',
    selectedIds: normalizeDirectorySelectedIds(record.selectedIds),
  };
}

export function serializeStationsDirectoryState(state: StationsDirectoryState): string {
  return JSON.stringify({
    query: state.query,
    filter: state.filter,
    district: state.district,
    sort: state.sort,
    selectedIds: state.selectedIds.slice(0, MAX_COMPARE_SELECTION),
  });
}

type SnapshotCache = {
  raw: string | null;
  state: StationsDirectoryState;
};

let snapshotCache: SnapshotCache | null = null;

function getSessionStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function readRawDirectoryState(): string | null {
  const storage = getSessionStorage();
  if (!storage) {
    return null;
  }

  try {
    return storage.getItem(STATIONS_DIRECTORY_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function readStationsDirectoryState(): StationsDirectoryState {
  return parseStationsDirectoryState(readRawDirectoryState());
}

export function writeStationsDirectoryState(state: StationsDirectoryState): void {
  const storage = getSessionStorage();
  if (!storage) {
    return;
  }

  try {
    storage.setItem(STATIONS_DIRECTORY_STORAGE_KEY, serializeStationsDirectoryState(state));
  } catch {
    // Ignore quota/private mode errors: the directory still works in memory.
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(STATIONS_DIRECTORY_CHANGE_EVENT));
  }
}

export function clearStationsDirectoryState(): void {
  const storage = getSessionStorage();
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(STATIONS_DIRECTORY_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(STATIONS_DIRECTORY_CHANGE_EVENT));
  }
}

function getClientSnapshot(): StationsDirectoryState {
  const raw = readRawDirectoryState();
  if (!snapshotCache || snapshotCache.raw !== raw) {
    snapshotCache = {
      raw,
      state: parseStationsDirectoryState(raw),
    };
  }
  return snapshotCache.state;
}

function getServerSnapshot(): StationsDirectoryState {
  return DEFAULT_STATIONS_DIRECTORY_STATE;
}

function subscribeDirectoryState(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  window.addEventListener('storage', onStoreChange);
  window.addEventListener(STATIONS_DIRECTORY_CHANGE_EVENT, onStoreChange);

  return () => {
    window.removeEventListener('storage', onStoreChange);
    window.removeEventListener(STATIONS_DIRECTORY_CHANGE_EVENT, onStoreChange);
  };
}

/** Restaura la última vista del directorio al volver desde una ficha. */
export function useStationsDirectoryState(): [
  StationsDirectoryState,
  (updater: (current: StationsDirectoryState) => StationsDirectoryState) => void,
] {
  const state = useSyncExternalStore(
    subscribeDirectoryState,
    getClientSnapshot,
    getServerSnapshot,
  );

  const updateState = useCallback(
    (updater: (current: StationsDirectoryState) => StationsDirectoryState) => {
      const current = getClientSnapshot();
      const next = updater(current);
      if (next === current) {
        return;
      }
      snapshotCache = {
        raw: serializeStationsDirectoryState(next),
        state: next,
      };
      writeStationsDirectoryState(next);
    },
    [],
  );

  return [state, updateState];
}

/** Solo para pruebas: invalida la caché en memoria sin tocar sessionStorage. */
export function resetStationsDirectorySnapshotCache(): void {
  snapshotCache = null;
}
