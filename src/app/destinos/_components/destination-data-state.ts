import {
  resolveCoverageDataState,
  type DataState,
} from '@/lib/data-state';
import type {
  DestinationBestTimes,
  DestinationHistorySummary,
} from '@/lib/destinations';

/** Misma ventana de 90 días que carga el loader de destinos. */
export const DESTINATION_HISTORY_WINDOW_DAYS = 90;
const HOURS_PER_DAY = 24;

/**
 * La frescura de destinos se resuelve en el loader con el umbral compartido de
 * 10 minutos (`DESTINATION_DATA_STALE_AFTER_MS`). Para la UI, un dato `stale`
 * se presenta como `provisional` para no confundirlo con una ausencia total.
 */
export function resolveDestinationFreshnessState(
  state: DataState | null | undefined
): DataState {
  if (!state) return 'empty';
  if (state === 'stale') return 'provisional';
  return state;
}

export function resolveDestinationHistoryDataState(
  history: DestinationHistorySummary
): DataState {
  if (history.state !== 'ok' || history.days <= 0 || history.sampleCount <= 0) {
    return 'empty';
  }

  return resolveCoverageDataState({
    expectedDays: DESTINATION_HISTORY_WINDOW_DAYS,
    coveredDays: history.days,
    sampleCount: history.sampleCount,
    isClosed: true,
  });
}

export function resolveDestinationBestTimesDataState(
  bestTimes: DestinationBestTimes,
  nearbyStationCount = 0
): DataState {
  if (nearbyStationCount <= 0) {
    return 'no_coverage';
  }
  if (bestTimes.state !== 'ok' || bestTimes.hours.length === 0) {
    return 'empty';
  }

  const sampleCount = bestTimes.hours.reduce(
    (sum, slot) => sum + slot.sampleCount,
    0
  );
  const state = resolveCoverageDataState({
    expectedDays: HOURS_PER_DAY,
    coveredDays: bestTimes.hours.length,
    sampleCount,
    isClosed: true,
  });

  if (
    state === 'ok' &&
    bestTimes.hours.some((slot) => slot.stationCount < nearbyStationCount)
  ) {
    return 'partial';
  }

  return state;
}
