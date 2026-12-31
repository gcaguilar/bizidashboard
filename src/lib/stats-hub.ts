import type { DataState } from '@/lib/data-state';

/**
 * Minimal snapshot for the statistics hub. It follows the same source as the
 * status page and the shared dataset snapshot: the latest real observation
 * timestamp and the number of stations seen in the latest sample. No stale
 * figures are hardcoded in the hub.
 */
export type StatsHubSnapshot = {
  observedAt: string | null;
  stationCount: number | null;
  dataState: DataState;
  isFresh: boolean | null;
};

type StatsHubSnapshotInput = {
  coverage?: { lastRecordedAt?: string | null } | null;
  lastUpdated?: { lastSampleAt?: string | null } | null;
  stats?: { totalStations?: number | null } | null;
  pipeline?: {
    quality?: {
      freshness?: { isFresh?: boolean | null; lastUpdated?: string | null } | null;
      volume?: { recentStationCount?: number | null } | null;
    } | null;
  } | null;
  dataState?: DataState | null;
};

function parseValidDate(value: string | null | undefined): { value: string; time: number } | null {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return null;
  }
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? { value, time } : null;
}

function resolveLatestObservation(input: StatsHubSnapshotInput): string | null {
  const candidates = [
    input.lastUpdated?.lastSampleAt,
    input.coverage?.lastRecordedAt,
    input.pipeline?.quality?.freshness?.lastUpdated,
  ];
  let latest: { value: string; time: number } | null = null;
  for (const candidate of candidates) {
    const parsed = parseValidDate(candidate);
    if (parsed && (!latest || parsed.time > latest.time)) {
      latest = parsed;
    }
  }
  return latest?.value ?? null;
}

function resolveStationCount(input: StatsHubSnapshotInput): number | null {
  const recent = Number(input.pipeline?.quality?.volume?.recentStationCount ?? 0);
  if (Number.isFinite(recent) && recent > 0) {
    return Math.trunc(recent);
  }
  const total = Number(input.stats?.totalStations ?? 0);
  if (Number.isFinite(total) && total > 0) {
    return Math.trunc(total);
  }
  return null;
}

/**
 * Pure builder shared by the server function and tests. Absence of data stays
 * `null` (never zero) so the page can show an explicit no-observation state.
 */
export function buildStatsHubSnapshot(input: StatsHubSnapshotInput): StatsHubSnapshot {
  const observedAt = resolveLatestObservation(input);
  const stationCount = resolveStationCount(input);
  const fallbackState: DataState = observedAt ? 'ok' : 'empty';
  const dataState =
    input.dataState && (observedAt || input.dataState !== 'ok')
      ? input.dataState
      : fallbackState;
  const isFresh =
    typeof input.pipeline?.quality?.freshness?.isFresh === 'boolean'
      ? input.pipeline.quality.freshness.isFresh
      : null;

  return { observedAt, stationCount, dataState, isFresh };
}
