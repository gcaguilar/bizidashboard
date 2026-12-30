import type { PeakFullHourSlot, StationPatternRow } from '@/lib/api-types';
import { resolveCoverageDataState, type DataState } from '@/lib/data-state';
import { MIN_PATTERN_SAMPLES } from '@/lib/station-best-time';
import {
  MIN_DISTRICT_PEERS,
  type ComparisonMetricKey,
  type StationComparisonMetrics,
} from '@/lib/station-district-comparison';

const HOURS_PER_DAY = 24;
const COMPARISON_METRIC_KEYS: readonly ComparisonMetricKey[] = [
  'occupancy',
  'emptyShare',
  'fullShare',
  'movement',
];

type HistorySlot = {
  dayType: string;
  sampleCount: number;
};

function isValidHistorySlot(slot: HistorySlot): boolean {
  return (
    typeof slot.dayType === 'string' &&
    slot.dayType.length > 0 &&
    Number.isFinite(slot.sampleCount) &&
    slot.sampleCount > 0
  );
}

function toHistorySlots(
  patterns: readonly StationPatternRow[],
  peakHours: readonly PeakFullHourSlot[] = []
): HistorySlot[] {
  const patternSlots = patterns.filter((row) => isValidHistorySlot(row));
  if (patternSlots.length > 0) {
    return patternSlots;
  }
  return peakHours.filter((slot) => isValidHistorySlot(slot));
}

/**
 * Estado de cobertura de los patrones históricos de la estación. Reutiliza la
 * puerta central (70 % de franjas esperadas, al menos 7 franjas con muestras y
 * 20 muestras) y el mínimo por franja de `station-best-time`.
 */
export function resolveStationHistoryDataState(
  patterns: readonly StationPatternRow[],
  peakHours: readonly PeakFullHourSlot[] = []
): DataState {
  const slots = toHistorySlots(patterns, peakHours);
  if (slots.length === 0) {
    return 'empty';
  }

  const reliable = slots.filter((slot) => slot.sampleCount >= MIN_PATTERN_SAMPLES);
  if (reliable.length === 0) {
    return 'insufficient';
  }

  const dayTypes = new Set(reliable.map((slot) => slot.dayType));
  const expectedSlots = HOURS_PER_DAY * Math.max(1, dayTypes.size);
  const sampleCount = reliable.reduce((sum, slot) => sum + slot.sampleCount, 0);

  return resolveCoverageDataState({
    expectedDays: expectedSlots,
    coveredDays: reliable.length,
    sampleCount,
    isClosed: true,
  });
}

export const resolveStationBestTimeDataState = resolveStationHistoryDataState;

/**
 * Estado de la comparativa con el barrio. `empty` cuando no hay ámbito o
 * métricas; `insufficient` cuando hay algunas métricas pero no alcanzan el
 * mínimo de estaciones comparables del barrio; `partial` si solo se pueden
 * comparar algunas métricas; `ok` cuando están todas.
 */
export function resolveStationDistrictDataState(
  stationMetrics: StationComparisonMetrics,
  districtName: string | null,
  peerMetrics: readonly StationComparisonMetrics[]
): DataState {
  if (!districtName) {
    return 'empty';
  }

  const stationKeys = COMPARISON_METRIC_KEYS.filter(
    (key) => stationMetrics[key] !== null
  );
  if (stationKeys.length === 0) {
    return 'empty';
  }

  const peersWithAnyMetric = peerMetrics.filter((peer) =>
    COMPARISON_METRIC_KEYS.some((key) => peer[key] !== null)
  );
  if (peersWithAnyMetric.length === 0) {
    return 'empty';
  }

  if (peersWithAnyMetric.length < MIN_DISTRICT_PEERS) {
    return 'insufficient';
  }

  const comparableKeys = stationKeys.filter(
    (key) =>
      peerMetrics.filter((peer) => peer[key] !== null).length >= MIN_DISTRICT_PEERS
  );
  if (comparableKeys.length === 0) {
    return 'insufficient';
  }

  return comparableKeys.length < COMPARISON_METRIC_KEYS.length
    ? 'partial'
    : 'ok';
}
