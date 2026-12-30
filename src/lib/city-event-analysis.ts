import { createEventTranslator } from '@/lib/i18n/events';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  CITY_EVENT_TIME_ZONE,
  addDaysToCityEventDate,
  enumerateCityEventDateKeys,
  getDateKeyInTimeZone,
  isCityEventDateKey,
  type CityEventStatus,
} from './city-events';
import { getDSTTransitions } from './dst';

/**
 * Análisis comparativo puro de un acontecimiento frente a días equivalentes.
 *
 * Reglas de integridad:
 * - Solo se usan días con muestras (`sampleCount > 0`); un día ausente o
 *   incompleto nunca se convierte en actividad cero.
 * - Los días equivalentes son el mismo día de la semana desplazado en semanas.
 *   Se excluyen el propio evento, otros acontecimientos y los días sin muestras.
 * - Las fechas son días locales de Europe/Madrid. Los cambios de hora se
 *   detectan y se documentan; una hora inexistente no cuenta como cero.
 * - La comparación es descriptiva: no atribuye causalidad al acontecimiento.
 */

export const CITY_EVENT_MIN_BASELINE_DAYS_PER_EVENT_DAY = 4;
export const CITY_EVENT_BASELINE_MAX_WEEKS = 12;
export const CITY_EVENT_MIN_STATION_COVERAGE_RATIO = 0.9;
/** Variación relativa mínima para marcar una estación o barrio como afectado. */
export const CITY_EVENT_ENTITY_MIN_AFFECTATION_RATIO = 0.1;
export const CITY_EVENT_CAUSALITY_NOTE =
  'La comparación describe coincidencias temporales y no demuestra causalidad.';

export type CityEventDailyRow = {
  /** Día local (Europe/Madrid) en formato YYYY-MM-DD. */
  day: string;
  demandScore: number;
  avgOccupancy?: number | null;
  avgBikesAvailable?: number | null;
  avgAnchorsAvailable?: number | null;
  sampleCount: number;
  /** Horas reales distintas con datos en la jornada local (23/24/25 según DST). */
  coveredHours: number;
  /**
   * Mínimo de estaciones distintas con muestras en una hora real de la jornada.
   * La cobertura mínima del 90% se exige en cada hora, no solo en el total diario.
   */
  minHourCoveredStations?: number;
  /** Estaciones distintas con datos en la jornada local. */
  coveredStations: number;
  /** Estaciones activas de referencia de la red para la jornada. */
  expectedStations: number;
};

export type CityEventHourlyRow = {
  /** Día local (Europe/Madrid) en formato YYYY-MM-DD. */
  day: string;
  /** Hora local 0–23. */
  hour: number;
  /** Inicio del bucket real; permite distinguir las dos horas repetidas en otoño. */
  bucketStart?: string;
  demandScore: number;
  avgBikesAvailable?: number | null;
  avgAnchorsAvailable?: number | null;
  avgOccupancy?: number | null;
  sampleCount: number;
  /** Estaciones distintas con muestras en esta hora local. */
  coveredStations?: number;
  /** Estaciones activas de referencia de la red para la hora. */
  expectedStations?: number;
};

export type CityEventStationRow = {
  stationId: string;
  stationName?: string | null;
  districtName?: string | null;
  day: string;
  demandScore: number;
  avgBikesAvailable?: number | null;
  avgAnchorsAvailable?: number | null;
  avgOccupancy?: number | null;
  sampleCount: number;
  /** Horas distintas con datos para la estación en la jornada local. */
  coveredHours: number;
};

export type CityEventDateRange = {
  id?: string;
  from: string;
  to: string;
};

export type CityEventAnalysisEvent = {
  id: string;
  from: string;
  to: string;
  status?: CityEventStatus;
};

export type CityEventAnalysisKind = 'future' | 'ongoing' | 'historical' | 'cancelled';

export type EquivalentBaselineDayGroup = {
  eventDay: string;
  baselineDays: string[];
  excludedDates: string[];
  incompleteDates: string[];
};

export type EquivalentBaselineSelection = {
  direction: 'previous' | 'posterior';
  requestedPerEventDay: number;
  groups: EquivalentBaselineDayGroup[];
  baselineDays: string[];
  excludedDates: string[];
  incompleteDates: string[];
  satisfied: boolean;
};

export type CityEventCoverage = {
  eventDays: string[];
  coveredEventDays: string[];
  missingEventDays: string[];
  baselineDays: string[];
  baselineRequestedDays: number;
  baselineExcludedDays: string[];
  baselineIncompleteDays: string[];
  posteriorBaselineDays: string[];
  dstTransitionDates: string[];
  dstTransitionKinds: Array<{ date: string; kind: 'spring' | 'fall' }>;
};

export type CityEventActivityComparison = {
  direction: 'previous' | 'posterior';
  eventDays: number;
  baselineDaysUsed: number;
  baselineDaysRequested: number;
  eventActivity: number;
  baselineActivity: number;
  eventDailyAverage: number;
  baselineDailyAverage: number;
  absoluteDelta: number;
  relativeDelta: number | null;
  eventSampleCount: number;
  baselineSampleCount: number;
  baselineDays: string[];
  excludedBaselineDates: string[];
  incompleteBaselineDates: string[];
  reason: string | null;
};

export type CityEventHourlyPoint = {
  hour: number;
  eventDemandAverage: number | null;
  baselineDemandAverage: number | null;
  absoluteDelta: number | null;
  relativeDelta: number | null;
  eventSampleCount: number;
  baselineSampleCount: number;
};

export type CityEventHourlyAnalysis = {
  eventDaysUsed: number;
  baselineDaysUsed: number;
  hoursCompared: number;
  missingHours: number[];
  points: CityEventHourlyPoint[];
  reason: string | null;
};

export type CityEventAvailabilityMetric = {
  eventAverage: number | null;
  baselineAverage: number | null;
  absoluteDelta: number | null;
  relativeDelta: number | null;
};

export type CityEventAvailabilityAnalysis = {
  bikesAvailable: CityEventAvailabilityMetric;
  anchorsAvailable: CityEventAvailabilityMetric;
  eventSampleCount: number;
  baselineSampleCount: number;
  source: 'daily' | 'hourly';
  reason: string | null;
};

export type CityEventEntityImpact = {
  id: string;
  name: string;
  eventDailyAverage: number;
  baselineDailyAverage: number;
  absoluteDelta: number;
  relativeDelta: number | null;
  eventDays: number;
  baselineDays: number;
  affected: boolean;
};

export type CityEventAnalysis = {
  eventId: string;
  kind: CityEventAnalysisKind;
  isFuture: boolean;
  isRetrospective: boolean;
  eventDays: string[];
  coverage: CityEventCoverage;
  comparison: CityEventActivityComparison | null;
  posteriorComparison: CityEventActivityComparison | null;
  hourly: CityEventHourlyAnalysis | null;
  availability: CityEventAvailabilityAnalysis | null;
  stations: CityEventEntityImpact[] | null;
  districts: CityEventEntityImpact[] | null;
  limitations: string[];
  reason: string | null;
};

type DailyAggregate = {
  day: string;
  demandScore: number;
  avgOccupancy: number | null;
  avgBikesAvailable: number | null;
  avgAnchorsAvailable: number | null;
  sampleCount: number;
};

type HourlyAggregate = {
  day: string;
  hour: number;
  demandScore: number;
  avgBikesAvailable: number | null;
  avgAnchorsAvailable: number | null;
  avgOccupancy: number | null;
  sampleCount: number;
  /** Ocurrencias reales agregadas en esta hora local (2 en la hora repetida de otoño). */
  occurrences: number;
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isValidSampleCount(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
}

function isDayKey(value: string): boolean {
  return isCityEventDateKey(value);
}

function isValidHour(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 23;
}

const dstTransitionsCache = new Map<string, { spring: Date; fall: Date }>();

function getCachedDstTransitions(year: number, timeZone: string): { spring: Date; fall: Date } {
  const key = `${timeZone}|${year}`;
  const cached = dstTransitionsCache.get(key);
  if (cached) return cached;
  const transitions = getDSTTransitions(year, timeZone);
  dstTransitionsCache.set(key, transitions);
  return transitions;
}

/**
 * Horas esperables para una jornada local completa. En Europe/Madrid son 23 el
 * día en que se adelanta el reloj, 25 el día en que se atrasa y 24 el resto.
 */
export function getExpectedCityEventDayHours(
  day: string,
  timeZone: string = CITY_EVENT_TIME_ZONE,
): number | null {
  if (!isDayKey(day)) return null;
  const year = Number(day.slice(0, 4));
  const transitions = getCachedDstTransitions(year, timeZone);
  if (getDateKeyInTimeZone(transitions.spring, timeZone) === day) return 23;
  if (getDateKeyInTimeZone(transitions.fall, timeZone) === day) return 25;
  return 24;
}

function getRequiredStations(expectedStations: number): number {
  return Math.max(
    1,
    Math.ceil(expectedStations * CITY_EVENT_MIN_STATION_COVERAGE_RATIO - 1e-9),
  );
}

function readMinHourCoveredStations(
  row: CityEventDailyRow,
): { present: boolean; value: number | null } {
  const record = row as unknown as Record<string, unknown>;
  for (const key of [
    'minHourCoveredStations',
    'minHourStations',
    'minCoveredStationsPerHour',
    'minHourStationCoverage',
  ]) {
    if (!(key in record)) continue;
    const raw = record[key];
    if (raw === undefined || raw === null) continue;
    return { present: true, value: isFiniteNumber(raw) ? raw : null };
  }
  for (const key of ['hourlyCoveredStations', 'coveredStationsByHour', 'hourlyStationCoverage']) {
    if (!(key in record)) continue;
    const raw = record[key];
    if (raw === undefined || raw === null) continue;
    if (!Array.isArray(raw) || raw.length === 0) return { present: true, value: null };
    const values = raw.map((entry) => {
      if (isFiniteNumber(entry)) return entry;
      if (entry && typeof entry === 'object' && 'coveredStations' in entry) {
        const value = (entry as { coveredStations?: unknown }).coveredStations;
        return isFiniteNumber(value) ? value : Number.NaN;
      }
      return Number.NaN;
    });
    if (!values.every(isFiniteNumber)) return { present: true, value: null };
    return { present: true, value: Math.min(...values) };
  }
  return { present: false, value: null };
}

function getHourlyRowCoverage(
  row: CityEventHourlyRow,
  fallbackExpectedStations?: number,
): 'absent' | 'valid' | 'invalid' {
  const hasCovered =
    row.coveredStations !== undefined && row.coveredStations !== null;
  const hasExpected =
    row.expectedStations !== undefined && row.expectedStations !== null;
  if (!hasCovered && !hasExpected) return 'absent';
  if (hasCovered && !hasExpected && fallbackExpectedStations === undefined) return 'absent';
  const expectedStations = hasExpected ? row.expectedStations : fallbackExpectedStations;
  if (
    !isFiniteNumber(row.coveredStations) ||
    !Number.isInteger(row.coveredStations) ||
    row.coveredStations < 1 ||
    !isFiniteNumber(expectedStations) ||
    !Number.isInteger(expectedStations) ||
    expectedStations < 1
  ) {
    return 'invalid';
  }
  return row.coveredStations >= getRequiredStations(expectedStations) ? 'valid' : 'invalid';
}

function buildHourlyCoverageByDay(
  rows: readonly CityEventHourlyRow[],
  minSamples: number,
  timeZone: string,
  dailyRows: readonly CityEventDailyRow[] = [],
): Map<string, boolean> {
  const expectedByDay = new Map<string, number>();
  for (const row of dailyRows) {
    if (
      isDayKey(row.day) &&
      isFiniteNumber(row.expectedStations) &&
      Number.isInteger(row.expectedStations) &&
      row.expectedStations >= 1
    ) {
      expectedByDay.set(row.day, row.expectedStations);
    }
  }

  const dayState = new Map<string, { hourCounts: Map<number, number>; invalid: boolean }>();
  for (const row of rows) {
    if (!isDayKey(row.day) || !isValidHour(row.hour)) continue;
    const coverage = getHourlyRowCoverage(row, expectedByDay.get(row.day));
    if (coverage === 'absent') continue;
    const state = dayState.get(row.day) ?? { hourCounts: new Map<number, number>(), invalid: false };
    dayState.set(row.day, state);
    if (!isValidSampleCount(row.sampleCount) || row.sampleCount < minSamples) continue;
    if (coverage === 'invalid') state.invalid = true;
    state.hourCounts.set(row.hour, (state.hourCounts.get(row.hour) ?? 0) + 1);
  }

  const result = new Map<string, boolean>();
  for (const [day, state] of dayState) {
    if (state.invalid) {
      result.set(day, false);
      continue;
    }
    const expectedHours = getExpectedCityEventDayHours(day, timeZone);
    if (expectedHours === null) {
      result.set(day, false);
      continue;
    }
    // Cada fila es un hueco horario real: 23/24/25 al año. En otoño la hora
    // local 02:00 aparece dos veces; en primavera no existe ninguna 02:00.
    let validDistribution = true;
    for (let hour = 0; hour < 24; hour += 1) {
      const expectedCount =
        expectedHours === 23 && hour === 2
          ? 0
          : expectedHours === 25 && hour === 2
            ? 2
            : 1;
      if ((state.hourCounts.get(hour) ?? 0) !== expectedCount) {
        validDistribution = false;
        break;
      }
    }
    result.set(day, validDistribution);
  }
  return result;
}

function isValidDayRow(
  row: CityEventDailyRow,
  minSamples: number,
  timeZone: string,
  hourlyCoverageByDay?: ReadonlyMap<string, boolean>,
): row is CityEventDailyRow {
  if (
    !isDayKey(row.day) ||
    !isFiniteNumber(row.demandScore) ||
    row.demandScore < 0 ||
    !isValidSampleCount(row.sampleCount) ||
    row.sampleCount < minSamples
  ) {
    return false;
  }
  const expectedHours = getExpectedCityEventDayHours(row.day, timeZone);
  if (
    expectedHours === null ||
    !isFiniteNumber(row.coveredHours) ||
    !Number.isInteger(row.coveredHours) ||
    row.coveredHours !== expectedHours
  ) {
    return false;
  }
  if (hourlyCoverageByDay?.get(row.day) === false) return false;
  if (
    !isFiniteNumber(row.coveredStations) ||
    !Number.isInteger(row.coveredStations) ||
    row.coveredStations < 1 ||
    !isFiniteNumber(row.expectedStations) ||
    !Number.isInteger(row.expectedStations) ||
    row.expectedStations < 1
  ) {
    return false;
  }
  const requiredStations = getRequiredStations(row.expectedStations);
  if (row.coveredStations < requiredStations) return false;
  const minHourCoveredStations = readMinHourCoveredStations(row);
  if (minHourCoveredStations.present) {
    if (
      minHourCoveredStations.value === null ||
      !Number.isInteger(minHourCoveredStations.value) ||
      minHourCoveredStations.value < 1 ||
      minHourCoveredStations.value < requiredStations
    ) {
      return false;
    }
  }
  return true;
}

function weightedAverage(
  entries: Array<{ value: number | null | undefined; weight: number }>,
): number | null {
  let weightedSum = 0;
  let totalWeight = 0;
  for (const entry of entries) {
    if (!isFiniteNumber(entry.value) || !isFiniteNumber(entry.weight) || entry.weight <= 0) {
      continue;
    }
    weightedSum += entry.value * entry.weight;
    totalWeight += entry.weight;
  }
  return totalWeight > 0 ? weightedSum / totalWeight : null;
}

function indexDailyRows(
  rows: readonly CityEventDailyRow[],
  minSamples: number,
  timeZone: string,
  hourlyCoverageByDay?: ReadonlyMap<string, boolean>,
): Map<string, DailyAggregate> {
  const byDay = new Map<string, DailyAggregate>();
  for (const row of rows) {
    if (!isValidDayRow(row, minSamples, timeZone, hourlyCoverageByDay)) continue;
    const current = byDay.get(row.day);
    if (!current) {
      byDay.set(row.day, {
        day: row.day,
        demandScore: row.demandScore,
        avgOccupancy: isFiniteNumber(row.avgOccupancy) ? row.avgOccupancy : null,
        avgBikesAvailable: isFiniteNumber(row.avgBikesAvailable) ? row.avgBikesAvailable : null,
        avgAnchorsAvailable: isFiniteNumber(row.avgAnchorsAvailable) ? row.avgAnchorsAvailable : null,
        sampleCount: row.sampleCount,
      });
      continue;
    }
    const previousSampleCount = current.sampleCount;
    const nextSampleCount = previousSampleCount + row.sampleCount;
    current.demandScore += row.demandScore;
    current.sampleCount = nextSampleCount;
    if (isFiniteNumber(row.avgOccupancy)) {
      current.avgOccupancy = weightedAverage([
        { value: current.avgOccupancy, weight: previousSampleCount },
        { value: row.avgOccupancy, weight: row.sampleCount },
      ]);
    }
    if (isFiniteNumber(row.avgBikesAvailable)) {
      current.avgBikesAvailable = weightedAverage([
        { value: current.avgBikesAvailable, weight: previousSampleCount },
        { value: row.avgBikesAvailable, weight: row.sampleCount },
      ]);
    }
    if (isFiniteNumber(row.avgAnchorsAvailable)) {
      current.avgAnchorsAvailable = weightedAverage([
        { value: current.avgAnchorsAvailable, weight: previousSampleCount },
        { value: row.avgAnchorsAvailable, weight: row.sampleCount },
      ]);
    }
  }
  return byDay;
}

/** Día de la semana del calendario local (0 = domingo … 6 = sábado). */
export function getCityEventWeekday(dateKey: string): number | null {
  if (!isDayKey(dateKey)) return null;
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)).getUTCDay();
}

export function shiftCityEventDateKey(dateKey: string, days: number): string {
  return addDaysToCityEventDate(dateKey, days);
}

export function isDateWithinCityEventRanges(
  dateKey: string,
  ranges: readonly CityEventDateRange[],
): boolean {
  return ranges.some((range) => dateKey >= range.from && dateKey <= range.to);
}

/**
 * Construye los rangos que deben quedar fuera de la línea base: el propio
 * acontecimiento y cualquier otro acontecimiento importante que se indique.
 */
export function buildCityEventExclusionRanges(
  events: readonly CityEventDateRange[],
  currentEventId: string,
): CityEventDateRange[] {
  return events.filter((event) => event.id !== currentEventId && event.from <= event.to);
}

export function calculateSafeVariation(
  eventValue: number | null | undefined,
  baselineValue: number | null | undefined,
): { absoluteDelta: number | null; relativeDelta: number | null } {
  if (!isFiniteNumber(eventValue) || !isFiniteNumber(baselineValue)) {
    return { absoluteDelta: null, relativeDelta: null };
  }
  const absoluteDelta = eventValue - baselineValue;
  // División segura: una base cero o negativa deja la variación relativa en null.
  const relativeDelta = baselineValue > 0 ? absoluteDelta / baselineValue : null;
  return {
    absoluteDelta,
    relativeDelta: isFiniteNumber(relativeDelta) ? relativeDelta : null,
  };
}

export function selectEquivalentBaselineDays(input: {
  eventDays: readonly string[];
  dailyRows: readonly CityEventDailyRow[];
  hourlyRows?: readonly CityEventHourlyRow[];
  direction: 'previous' | 'posterior';
  exclusionRanges?: readonly CityEventDateRange[];
  minSamples?: number;
  requiredPerEventDay?: number;
  maxWeeksSearch?: number;
  minDate?: string | null;
  maxDate?: string | null;
  timeZone?: string;
}): EquivalentBaselineSelection {
  const minSamples = input.minSamples ?? 1;
  const requiredPerEventDay =
    input.requiredPerEventDay ?? CITY_EVENT_MIN_BASELINE_DAYS_PER_EVENT_DAY;
  const maxWeeksSearch = input.maxWeeksSearch ?? CITY_EVENT_BASELINE_MAX_WEEKS;
  const timeZone = input.timeZone ?? CITY_EVENT_TIME_ZONE;
  const hourlyCoverageByDay = buildHourlyCoverageByDay(
    input.hourlyRows ?? [],
    minSamples,
    timeZone,
    input.dailyRows,
  );
  const byDay = indexDailyRows(input.dailyRows, minSamples, timeZone, hourlyCoverageByDay);
  const eventDaySet = new Set(input.eventDays);
  const exclusionRanges = input.exclusionRanges ?? [];
  const directionMultiplier = input.direction === 'previous' ? -1 : 1;

  const groups: EquivalentBaselineDayGroup[] = [];
  const baselineDaySet = new Set<string>();
  const excludedDateSet = new Set<string>();
  const incompleteDateSet = new Set<string>();
  let satisfied = true;

  for (const eventDay of input.eventDays) {
    const chosen: string[] = [];
    const excludedDates: string[] = [];
    const incompleteDates: string[] = [];

    for (let week = 1; week <= maxWeeksSearch && chosen.length < requiredPerEventDay; week += 1) {
      const candidate = shiftCityEventDateKey(eventDay, directionMultiplier * week * 7);
      if (!isDayKey(candidate)) continue;

      const outOfBounds =
        (input.minDate && candidate < input.minDate) ||
        (input.maxDate && candidate > input.maxDate);
      if (outOfBounds || eventDaySet.has(candidate) || isDateWithinCityEventRanges(candidate, exclusionRanges)) {
        excludedDates.push(candidate);
        excludedDateSet.add(candidate);
        continue;
      }

      const row = byDay.get(candidate);
      if (!row || !isValidSampleCount(row.sampleCount) || row.sampleCount < minSamples) {
        incompleteDates.push(candidate);
        incompleteDateSet.add(candidate);
        continue;
      }

      // Un mismo día equivalente no puede sostener dos días del evento: se
      // busca la siguiente semana disponible en lugar de reutilizarlo en silencio.
      if (chosen.includes(candidate) || baselineDaySet.has(candidate)) continue;
      chosen.push(candidate);
      baselineDaySet.add(candidate);
    }

    if (chosen.length < requiredPerEventDay) {
      satisfied = false;
    }

    groups.push({
      eventDay,
      baselineDays: chosen,
      excludedDates: [...new Set(excludedDates)].sort(),
      incompleteDates: [...new Set(incompleteDates)].sort(),
    });
  }

  return {
    direction: input.direction,
    requestedPerEventDay: requiredPerEventDay,
    groups,
    baselineDays: [...baselineDaySet].sort(),
    excludedDates: [...excludedDateSet].sort(),
    incompleteDates: [...incompleteDateSet].sort(),
    satisfied,
  };
}

function getDstDateKeysForRange(
  from: string,
  to: string,
  timeZone: string = CITY_EVENT_TIME_ZONE,
): Array<{ date: string; kind: 'spring' | 'fall' }> {
  if (!isDayKey(from) || !isDayKey(to) || from > to) return [];
  const startYear = Number(from.slice(0, 4));
  const endYear = Number(to.slice(0, 4));
  if (!Number.isFinite(startYear) || !Number.isFinite(endYear) || endYear < startYear) return [];
  const results: Array<{ date: string; kind: 'spring' | 'fall' }> = [];
  for (let year = startYear; year <= endYear; year += 1) {
    const transitions = getCachedDstTransitions(year, timeZone);
    for (const [kind, instant] of [
      ['spring', transitions.spring],
      ['fall', transitions.fall],
    ] as const) {
      const dateKey = getDateKeyInTimeZone(instant, timeZone);
      if (dateKey && dateKey >= from && dateKey <= to) {
        results.push({ date: dateKey, kind });
      }
    }
  }
  return results.sort((left, right) => left.date.localeCompare(right.date));
}

function buildActivityComparison(input: {
  eventDays: readonly string[];
  eventAggregates: readonly DailyAggregate[];
  baselineSelection: EquivalentBaselineSelection;
  baselineByDay: ReadonlyMap<string, DailyAggregate>;
  direction: 'previous' | 'posterior';
  locale?: Locale;
}): CityEventActivityComparison | null {
  const { eventDays, eventAggregates, baselineSelection, baselineByDay, direction } = input;
  const t = createEventTranslator(input.locale ?? DEFAULT_LOCALE);
  if (
    eventAggregates.length !== eventDays.length ||
    !baselineSelection.satisfied ||
    baselineSelection.baselineDays.length === 0
  ) {
    return null;
  }

  const baselineAggregates = baselineSelection.baselineDays
    .map((day) => baselineByDay.get(day))
    .filter((row): row is DailyAggregate => Boolean(row));

  if (baselineAggregates.length === 0) return null;

  const eventActivity = eventAggregates.reduce((sum, row) => sum + row.demandScore, 0);
  const baselineDailyAverage =
    baselineAggregates.reduce((sum, row) => sum + row.demandScore, 0) / baselineAggregates.length;
  const eventDailyAverage = eventActivity / eventAggregates.length;
  const baselineActivity = baselineDailyAverage * eventDays.length;
  const { absoluteDelta, relativeDelta } = calculateSafeVariation(eventActivity, baselineActivity);

  if (absoluteDelta === null) return null;

  return {
    direction,
    eventDays: eventDays.length,
    baselineDaysUsed: baselineAggregates.length,
    baselineDaysRequested: eventDays.length * baselineSelection.requestedPerEventDay,
    eventActivity,
    baselineActivity,
    eventDailyAverage,
    baselineDailyAverage,
    absoluteDelta,
    relativeDelta,
    eventSampleCount: eventAggregates.reduce((sum, row) => sum + row.sampleCount, 0),
    baselineSampleCount: baselineAggregates.reduce((sum, row) => sum + row.sampleCount, 0),
    baselineDays: baselineSelection.baselineDays,
    excludedBaselineDates: baselineSelection.excludedDates,
    incompleteBaselineDates: baselineSelection.incompleteDates,
    reason: baselineActivity > 0 ? null : t('event.analysis.reason.zeroBaseline'),
  };
}

function indexHourlyRows(
  rows: readonly CityEventHourlyRow[],
  days: ReadonlySet<string>,
  minSamples: number,
): Map<string, HourlyAggregate> {
  const byDayHour = new Map<string, HourlyAggregate>();
  for (const row of rows) {
    if (
      !days.has(row.day) ||
      !isValidHour(row.hour) ||
      !isFiniteNumber(row.demandScore) ||
      row.demandScore < 0 ||
      !isValidSampleCount(row.sampleCount) ||
      row.sampleCount < minSamples ||
      getHourlyRowCoverage(row) === 'invalid'
    ) {
      continue;
    }
    const key = `${row.day}|${row.hour}`;
    const current = byDayHour.get(key);
    if (!current) {
      byDayHour.set(key, {
        day: row.day,
        hour: row.hour,
        demandScore: row.demandScore,
        avgBikesAvailable: isFiniteNumber(row.avgBikesAvailable) ? row.avgBikesAvailable : null,
        avgAnchorsAvailable: isFiniteNumber(row.avgAnchorsAvailable) ? row.avgAnchorsAvailable : null,
        avgOccupancy: isFiniteNumber(row.avgOccupancy) ? row.avgOccupancy : null,
        sampleCount: row.sampleCount,
        occurrences: 1,
      });
      continue;
    }
    const previousSampleCount = current.sampleCount;
    const nextSampleCount = previousSampleCount + row.sampleCount;
    // Dos filas de la misma hora local (la hora repetida de otoño) se
    // promedian como dos horas reales, no se suman como si fueran una.
    const nextOccurrences = current.occurrences + 1;
    current.demandScore =
      (current.demandScore * current.occurrences + row.demandScore) / nextOccurrences;
    current.occurrences = nextOccurrences;
    current.sampleCount = nextSampleCount;
    if (isFiniteNumber(row.avgBikesAvailable)) {
      current.avgBikesAvailable = weightedAverage([
        { value: current.avgBikesAvailable, weight: previousSampleCount },
        { value: row.avgBikesAvailable, weight: row.sampleCount },
      ]);
    }
    if (isFiniteNumber(row.avgAnchorsAvailable)) {
      current.avgAnchorsAvailable = weightedAverage([
        { value: current.avgAnchorsAvailable, weight: previousSampleCount },
        { value: row.avgAnchorsAvailable, weight: row.sampleCount },
      ]);
    }
    if (isFiniteNumber(row.avgOccupancy)) {
      current.avgOccupancy = weightedAverage([
        { value: current.avgOccupancy, weight: previousSampleCount },
        { value: row.avgOccupancy, weight: row.sampleCount },
      ]);
    }
  }
  return byDayHour;
}

function averageByHour(
  rows: ReadonlyMap<string, HourlyAggregate>,
  days: readonly string[],
): Map<number, { demandAverage: number; sampleCount: number; daysWithSamples: number }> {
  const byHour = new Map<number, { total: number; sampleCount: number; daysWithSamples: number }>();
  const dayIndexes = new Set<string>();
  for (const row of rows.values()) {
    if (!days.includes(row.day)) continue;
    const current = byHour.get(row.hour) ?? { total: 0, sampleCount: 0, daysWithSamples: 0 };
    current.total += row.demandScore;
    current.sampleCount += row.sampleCount;
    const dayKey = `${row.hour}|${row.day}`;
    if (!dayIndexes.has(dayKey)) {
      current.daysWithSamples += 1;
      dayIndexes.add(dayKey);
    }
    byHour.set(row.hour, current);
  }
  const result = new Map<number, { demandAverage: number; sampleCount: number; daysWithSamples: number }>();
  for (const [hour, value] of byHour) {
    result.set(hour, {
      demandAverage: value.daysWithSamples > 0 ? value.total / value.daysWithSamples : 0,
      sampleCount: value.sampleCount,
      daysWithSamples: value.daysWithSamples,
    });
  }
  return result;
}

function analyzeHourly(input: {
  eventDays: readonly string[];
  baselineDays: readonly string[];
  hourlyRows: readonly CityEventHourlyRow[];
  minSamples: number;
  locale?: Locale;
}): CityEventHourlyAnalysis | null {
  if (input.hourlyRows.length === 0) return null;
  const t = createEventTranslator(input.locale ?? DEFAULT_LOCALE);
  const eventSet = new Set(input.eventDays);
  const baselineSet = new Set(input.baselineDays);
  const eventRows = indexHourlyRows(input.hourlyRows, eventSet, input.minSamples);
  const baselineRows = indexHourlyRows(input.hourlyRows, baselineSet, input.minSamples);
  if (eventRows.size === 0 || baselineRows.size === 0) return null;

  const eventByHour = averageByHour(eventRows, input.eventDays);
  const baselineByHour = averageByHour(baselineRows, input.baselineDays);
  const points: CityEventHourlyPoint[] = [];
  const missingHours: number[] = [];
  let hoursCompared = 0;

  for (let hour = 0; hour < 24; hour += 1) {
    const eventPoint = eventByHour.get(hour);
    const baselinePoint = baselineByHour.get(hour);
    if (!eventPoint || !baselinePoint) {
      missingHours.push(hour);
      points.push({
        hour,
        eventDemandAverage: null,
        baselineDemandAverage: null,
        absoluteDelta: null,
        relativeDelta: null,
        eventSampleCount: 0,
        baselineSampleCount: 0,
      });
      continue;
    }
    const { absoluteDelta, relativeDelta } = calculateSafeVariation(
      eventPoint.demandAverage,
      baselinePoint.demandAverage,
    );
    hoursCompared += 1;
    points.push({
      hour,
      eventDemandAverage: eventPoint.demandAverage,
      baselineDemandAverage: baselinePoint.demandAverage,
      absoluteDelta,
      relativeDelta,
      eventSampleCount: eventPoint.sampleCount,
      baselineSampleCount: baselinePoint.sampleCount,
    });
  }

  return {
    eventDaysUsed: new Set([...eventRows.values()].map((row) => row.day)).size,
    baselineDaysUsed: new Set([...baselineRows.values()].map((row) => row.day)).size,
    hoursCompared,
    missingHours,
    points,
    reason: hoursCompared > 0 ? null : t('event.analysis.reason.hourlyNoComparable'),
  };
}

function aggregateDailyAvailability(
  aggregates: readonly DailyAggregate[],
  key: 'avgBikesAvailable' | 'avgAnchorsAvailable',
): { average: number | null; sampleCount: number } {
  const valid = aggregates.filter((row) => isFiniteNumber(row[key]));
  return {
    average: weightedAverage(
      valid.map((row) => ({ value: row[key], weight: row.sampleCount })),
    ),
    sampleCount: valid.reduce((sum, row) => sum + row.sampleCount, 0),
  };
}

function availabilityFromAggregates(
  eventAggregates: readonly DailyAggregate[],
  baselineAggregates: readonly DailyAggregate[],
  source: 'daily' | 'hourly',
  locale: Locale = DEFAULT_LOCALE,
): CityEventAvailabilityAnalysis | null {
  const t = createEventTranslator(locale);
  const eventBikes = aggregateDailyAvailability(eventAggregates, 'avgBikesAvailable');
  const baselineBikes = aggregateDailyAvailability(baselineAggregates, 'avgBikesAvailable');
  const eventAnchors = aggregateDailyAvailability(eventAggregates, 'avgAnchorsAvailable');
  const baselineAnchors = aggregateDailyAvailability(baselineAggregates, 'avgAnchorsAvailable');
  const hasAny =
    eventBikes.average !== null ||
    baselineBikes.average !== null ||
    eventAnchors.average !== null ||
    baselineAnchors.average !== null;
  if (!hasAny) return null;

  const bikeVariation = calculateSafeVariation(eventBikes.average, baselineBikes.average);
  const anchorVariation = calculateSafeVariation(eventAnchors.average, baselineAnchors.average);
  return {
    bikesAvailable: {
      eventAverage: eventBikes.average,
      baselineAverage: baselineBikes.average,
      absoluteDelta: bikeVariation.absoluteDelta,
      relativeDelta: bikeVariation.relativeDelta,
    },
    anchorsAvailable: {
      eventAverage: eventAnchors.average,
      baselineAverage: baselineAnchors.average,
      absoluteDelta: anchorVariation.absoluteDelta,
      relativeDelta: anchorVariation.relativeDelta,
    },
    eventSampleCount: Math.max(eventBikes.sampleCount, eventAnchors.sampleCount),
    baselineSampleCount: Math.max(baselineBikes.sampleCount, baselineAnchors.sampleCount),
    source,
    reason:
      eventBikes.average === null || baselineBikes.average === null
        ? t('event.analysis.reason.availabilityMissing')
        : null,
  };
}

function aggregateAvailabilityFromHourly(input: {
  hourlyRows: readonly CityEventHourlyRow[];
  eventDays: readonly string[];
  baselineDays: readonly string[];
  minSamples: number;
}): CityEventAvailabilityAnalysis | null {
  const filterRows = (days: readonly string[]) => {
    const daySet = new Set(days);
    return input.hourlyRows.filter(
      (row) =>
        daySet.has(row.day) &&
        isValidHour(row.hour) &&
        isValidSampleCount(row.sampleCount) &&
        row.sampleCount >= input.minSamples &&
        getHourlyRowCoverage(row) !== 'invalid' &&
        (isFiniteNumber(row.avgBikesAvailable) || isFiniteNumber(row.avgAnchorsAvailable)),
    );
  };
  const eventRows = filterRows(input.eventDays);
  const baselineRows = filterRows(input.baselineDays);
  if (eventRows.length === 0 || baselineRows.length === 0) return null;

  const aggregate = (rows: readonly CityEventHourlyRow[]) => ({
    avgBikesAvailable: weightedAverage(
      rows
        .filter((row) => isFiniteNumber(row.avgBikesAvailable))
        .map((row) => ({ value: row.avgBikesAvailable, weight: row.sampleCount })),
    ),
    avgAnchorsAvailable: weightedAverage(
      rows
        .filter((row) => isFiniteNumber(row.avgAnchorsAvailable))
        .map((row) => ({ value: row.avgAnchorsAvailable, weight: row.sampleCount })),
    ),
    sampleCount: rows.reduce((sum, row) => sum + row.sampleCount, 0),
  });
  const eventAggregate = aggregate(eventRows);
  const baselineAggregate = aggregate(baselineRows);
  const bikeVariation = calculateSafeVariation(
    eventAggregate.avgBikesAvailable,
    baselineAggregate.avgBikesAvailable,
  );
  const anchorVariation = calculateSafeVariation(
    eventAggregate.avgAnchorsAvailable,
    baselineAggregate.avgAnchorsAvailable,
  );
  if (
    eventAggregate.avgBikesAvailable === null &&
    eventAggregate.avgAnchorsAvailable === null &&
    baselineAggregate.avgBikesAvailable === null &&
    baselineAggregate.avgAnchorsAvailable === null
  ) {
    return null;
  }
  return {
    bikesAvailable: {
      eventAverage: eventAggregate.avgBikesAvailable,
      baselineAverage: baselineAggregate.avgBikesAvailable,
      absoluteDelta: bikeVariation.absoluteDelta,
      relativeDelta: bikeVariation.relativeDelta,
    },
    anchorsAvailable: {
      eventAverage: eventAggregate.avgAnchorsAvailable,
      baselineAverage: baselineAggregate.avgAnchorsAvailable,
      absoluteDelta: anchorVariation.absoluteDelta,
      relativeDelta: anchorVariation.relativeDelta,
    },
    eventSampleCount: eventAggregate.sampleCount,
    baselineSampleCount: baselineAggregate.sampleCount,
    source: 'hourly',
    reason: null,
  };
}

function analyzeEntityImpact(input: {
  rows: readonly CityEventStationRow[];
  entityKey: 'stationId' | 'districtName';
  eventDays: readonly string[];
  baselineDays: readonly string[];
  minSamples: number;
  timeZone?: string;
  limit?: number;
}): CityEventEntityImpact[] | null {
  const eventDaySet = new Set(input.eventDays);
  const baselineDaySet = new Set(input.baselineDays);
  const timeZone = input.timeZone ?? CITY_EVENT_TIME_ZONE;
  const validRows: Array<{
    day: string;
    stationId: string;
    entityKey: string;
    entityName: string;
    demandScore: number;
    sampleCount: number;
    inEvent: boolean;
  }> = [];
  const stationCoverage = new Map<
    string,
    {
      eventDays: Set<string>;
      baselineDays: Set<string>;
      eventSamples: Map<string, number>;
      baselineSamples: Map<string, number>;
    }
  >();

  for (const row of input.rows) {
    const expectedHours = isDayKey(row.day)
      ? getExpectedCityEventDayHours(row.day, timeZone)
      : null;
    if (
      expectedHours === null ||
      !isFiniteNumber(row.demandScore) ||
      row.demandScore < 0 ||
      !isValidSampleCount(row.sampleCount) ||
      row.sampleCount < input.minSamples ||
      !isFiniteNumber(row.coveredHours) ||
      !Number.isInteger(row.coveredHours) ||
      row.coveredHours !== expectedHours
    ) {
      continue;
    }
    const inEvent = eventDaySet.has(row.day);
    const inBaseline = baselineDaySet.has(row.day);
    if (!inEvent && !inBaseline) continue;

    const districtName = row.districtName?.trim() || '';
    const key = input.entityKey === 'stationId' ? row.stationId : districtName;
    if (!key || !row.stationId) continue;
    const name = input.entityKey === 'stationId' ? (row.stationName?.trim() || key) : key;
    validRows.push({
      day: row.day,
      stationId: row.stationId,
      entityKey: key,
      entityName: name,
      demandScore: row.demandScore,
      sampleCount: row.sampleCount,
      inEvent,
    });

    let coverage = stationCoverage.get(row.stationId);
    if (!coverage) {
      coverage = {
        eventDays: new Set(),
        baselineDays: new Set(),
        eventSamples: new Map(),
        baselineSamples: new Map(),
      };
      stationCoverage.set(row.stationId, coverage);
    }
    const days = inEvent ? coverage.eventDays : coverage.baselineDays;
    const samples = inEvent ? coverage.eventSamples : coverage.baselineSamples;
    days.add(row.day);
    samples.set(row.day, (samples.get(row.day) ?? 0) + row.sampleCount);
  }

  // Una estación solo es comparable si tiene todos los días del evento y de
  // la línea base con muestras suficientes; de lo contrario no entra ni en el
  // ranking de estaciones ni en el agregado de su barrio.
  const eligibleStationIds = new Set<string>();
  for (const [stationId, coverage] of stationCoverage) {
    if (coverage.eventDays.size !== eventDaySet.size) continue;
    if (coverage.baselineDays.size !== baselineDaySet.size) continue;
    const hasSamples = [...eventDaySet].every(
      (day) => (coverage.eventSamples.get(day) ?? 0) >= input.minSamples,
    ) && [...baselineDaySet].every(
      (day) => (coverage.baselineSamples.get(day) ?? 0) >= input.minSamples,
    );
    if (hasSamples) eligibleStationIds.add(stationId);
  }

  const entityRows = new Map<
    string,
    {
      name: string;
      eventByDay: Map<string, { demand: number; samples: number }>;
      baselineByDay: Map<string, { demand: number; samples: number }>;
    }
  >();
  for (const row of validRows) {
    if (!eligibleStationIds.has(row.stationId)) continue;
    let entity = entityRows.get(row.entityKey);
    if (!entity) {
      entity = { name: row.entityName, eventByDay: new Map(), baselineByDay: new Map() };
      entityRows.set(row.entityKey, entity);
    }
    const target = row.inEvent ? entity.eventByDay : entity.baselineByDay;
    const current = target.get(row.day) ?? { demand: 0, samples: 0 };
    current.demand += row.demandScore;
    current.samples += row.sampleCount;
    target.set(row.day, current);
  }

  const impacts: CityEventEntityImpact[] = [];
  for (const [id, entity] of entityRows) {
    // Solo se rankean entidades con el mismo conjunto completo de días del
    // evento y de la línea base; así no se compara una media parcial de días.
    if (eventDaySet.size === 0 || baselineDaySet.size === 0) continue;
    if (entity.eventByDay.size !== eventDaySet.size) continue;
    if (entity.baselineByDay.size !== baselineDaySet.size) continue;
    const hasMinimumSamples = [...eventDaySet].every(
      (day) => (entity.eventByDay.get(day)?.samples ?? 0) >= input.minSamples,
    ) && [...baselineDaySet].every(
      (day) => (entity.baselineByDay.get(day)?.samples ?? 0) >= input.minSamples,
    );
    if (!hasMinimumSamples) continue;
    const eventDailyAverage =
      [...entity.eventByDay.values()].reduce((sum, row) => sum + row.demand, 0) /
      entity.eventByDay.size;
    const baselineDailyAverage =
      [...entity.baselineByDay.values()].reduce((sum, row) => sum + row.demand, 0) /
      entity.baselineByDay.size;
    const { absoluteDelta, relativeDelta } = calculateSafeVariation(
      eventDailyAverage,
      baselineDailyAverage,
    );
    if (absoluteDelta === null) continue;
    const affected =
      relativeDelta === null
        ? Math.abs(absoluteDelta) > 0
        : Math.abs(relativeDelta) >= CITY_EVENT_ENTITY_MIN_AFFECTATION_RATIO - 1e-9;
    if (!affected) continue;
    impacts.push({
      id,
      name: entity.name,
      eventDailyAverage,
      baselineDailyAverage,
      absoluteDelta,
      relativeDelta,
      eventDays: entity.eventByDay.size,
      baselineDays: entity.baselineByDay.size,
      affected,
    });
  }

  if (impacts.length === 0) return null;
  return impacts
    .sort(
      (left, right) =>
        Math.abs(right.absoluteDelta) - Math.abs(left.absoluteDelta) ||
        right.eventDailyAverage - left.eventDailyAverage ||
        left.name.localeCompare(right.name),
    )
    .slice(0, input.limit ?? 5);
}

function addLimitation(limitations: string[], condition: boolean, text: string): void {
  if (condition && !limitations.includes(text)) limitations.push(text);
}

/**
 * Analiza un acontecimiento comparándolo con 4 días equivalentes anteriores
 * por cada día de evento. En acontecimientos ya cerrados calcula además la
 * referencia posterior con 4 días equivalentes posteriores cuando existe.
 */
export function analyzeCityEvent(input: {
  event: CityEventAnalysisEvent;
  dailyRows: readonly CityEventDailyRow[];
  hourlyRows?: readonly CityEventHourlyRow[];
  stationRows?: readonly CityEventStationRow[];
  exclusionRanges?: readonly CityEventDateRange[];
  now?: Date | string;
  timeZone?: string;
  minSamples?: number;
  requiredBaselinePerDay?: number;
  maxWeeksSearch?: number;
  entityLimit?: number;
  locale?: Locale;
}): CityEventAnalysis {
  const locale = input.locale ?? DEFAULT_LOCALE;
  const t = createEventTranslator(locale);
  const timeZone = input.timeZone ?? CITY_EVENT_TIME_ZONE;
  const nowDate = input.now === undefined ? new Date() : input.now instanceof Date ? input.now : new Date(input.now);
  const today = getDateKeyInTimeZone(nowDate, timeZone) ?? '1970-01-01';
  const minSamples = input.minSamples ?? 1;
  const requiredPerEventDay =
    input.requiredBaselinePerDay ?? CITY_EVENT_MIN_BASELINE_DAYS_PER_EVENT_DAY;
  const event = input.event;
  const eventDays = enumerateCityEventDateKeys(event.from, event.to);
  const dstTransitions = getDstDateKeysForRange(event.from, event.to, timeZone);
  const limitations: string[] = [];

  const baseCoverage: CityEventCoverage = {
    eventDays,
    coveredEventDays: [],
    missingEventDays: [...eventDays],
    baselineDays: [],
    baselineRequestedDays: eventDays.length * requiredPerEventDay,
    baselineExcludedDays: [],
    baselineIncompleteDays: [],
    posteriorBaselineDays: [],
    dstTransitionDates: dstTransitions.map((transition) => transition.date),
    dstTransitionKinds: dstTransitions,
  };

  const cancelled = event.status === 'cancelled';
  const future = event.from > today;
  const ongoing = !cancelled && !future && event.to >= today;
  const kind: CityEventAnalysisKind = cancelled
    ? 'cancelled'
    : future
      ? 'future'
      : ongoing
        ? 'ongoing'
        : 'historical';

  for (const transition of dstTransitions) {
    const spring = transition.kind === 'spring';
    limitations.push(
      t('event.analysis.limit.dst.range', {
        timeZone,
        date: transition.date,
        summary: t(
          spring
            ? 'event.analysis.limit.dst.springSummary'
            : 'event.analysis.limit.dst.fallSummary',
        ),
        detail: t(
          spring
            ? 'event.analysis.limit.dst.springDetail'
            : 'event.analysis.limit.dst.fallDetail',
        ),
      }),
    );
  }

  if (kind === 'future') {
    limitations.unshift(t('event.analysis.limit.future'));
    limitations.push(t('event.analysis.limit.causality'));
    return {
      eventId: event.id,
      kind,
      isFuture: true,
      isRetrospective: false,
      eventDays,
      coverage: baseCoverage,
      comparison: null,
      posteriorComparison: null,
      hourly: null,
      availability: null,
      stations: null,
      districts: null,
      limitations,
      reason: 'future_event',
    };
  }

  if (kind === 'cancelled') {
    limitations.unshift(t('event.analysis.limit.cancelled'));
    limitations.push(t('event.analysis.limit.causality'));
    return {
      eventId: event.id,
      kind,
      isFuture: false,
      isRetrospective: false,
      eventDays,
      coverage: baseCoverage,
      comparison: null,
      posteriorComparison: null,
      hourly: null,
      availability: null,
      stations: null,
      districts: null,
      limitations,
      reason: 'cancelled_event',
    };
  }

  if (kind === 'ongoing') {
    limitations.unshift(t('event.analysis.limit.ongoing'));
    limitations.push(t('event.analysis.limit.causality'));
    return {
      eventId: event.id,
      kind,
      isFuture: false,
      isRetrospective: false,
      eventDays,
      coverage: baseCoverage,
      comparison: null,
      posteriorComparison: null,
      hourly: null,
      availability: null,
      stations: null,
      districts: null,
      limitations,
      reason: 'ongoing_event',
    };
  }

  const hourlyRows = input.hourlyRows ?? [];
  const hourlyCoverageByDay = buildHourlyCoverageByDay(
    hourlyRows,
    minSamples,
    timeZone,
    input.dailyRows,
  );
  limitations.push(t('event.analysis.limit.coverageRequirement'));
  const dailyByDay = indexDailyRows(
    input.dailyRows,
    minSamples,
    timeZone,
    hourlyCoverageByDay,
  );
  const coveredEventDays = eventDays.filter((day) => dailyByDay.has(day));
  const missingEventDays = eventDays.filter((day) => !dailyByDay.has(day));
  const eventAggregates = coveredEventDays
    .map((day) => dailyByDay.get(day))
    .filter((row): row is DailyAggregate => Boolean(row));

  const coverage: CityEventCoverage = {
    ...baseCoverage,
    coveredEventDays,
    missingEventDays,
  };

  const exclusionRanges = input.exclusionRanges ?? [];

  if (missingEventDays.length > 0) {
    limitations.push(
      t('event.analysis.limit.missingEventSamples', {
        missing: missingEventDays.length,
        total: eventDays.length,
        dates: missingEventDays.join(', '),
      }),
    );
  } else {
    const previousSelection = selectEquivalentBaselineDays({
      eventDays,
      dailyRows: input.dailyRows,
      hourlyRows,
      direction: 'previous',
      exclusionRanges,
      minSamples,
      requiredPerEventDay,
      maxWeeksSearch: input.maxWeeksSearch,
      maxDate: today,
      timeZone,
    });
    coverage.baselineDays = previousSelection.baselineDays;
    coverage.baselineExcludedDays = previousSelection.excludedDates;
    coverage.baselineIncompleteDays = previousSelection.incompleteDates;

    addLimitation(
      limitations,
      previousSelection.excludedDates.length > 0,
      t('event.analysis.limit.excludedDays', {
        count: previousSelection.excludedDates.length,
      }),
    );
    addLimitation(
      limitations,
      previousSelection.incompleteDates.length > 0,
      t('event.analysis.limit.incompleteDays', {
        count: previousSelection.incompleteDates.length,
      }),
    );

    if (!previousSelection.satisfied) {
      limitations.push(
        t('event.analysis.limit.insufficientBaseline', {
          required: requiredPerEventDay,
          available: previousSelection.baselineDays.length,
        }),
      );
    }

    const comparison = buildActivityComparison({
      eventDays,
      eventAggregates,
      baselineSelection: previousSelection,
      baselineByDay: dailyByDay,
      direction: 'previous',
      locale,
    });

    if (!comparison) {
      if (previousSelection.satisfied) {
        limitations.push(t('event.analysis.limit.comparisonNotBuilt'));
      }
    } else {
      addLimitation(
        limitations,
        comparison.relativeDelta === null,
        comparison.reason ?? t('event.analysis.reason.zeroBaseline'),
      );
    }

    const posteriorSelection = selectEquivalentBaselineDays({
      eventDays,
      dailyRows: input.dailyRows,
      hourlyRows,
      direction: 'posterior',
      exclusionRanges,
      minSamples,
      requiredPerEventDay,
      maxWeeksSearch: input.maxWeeksSearch,
      minDate: undefined,
      maxDate: today,
      timeZone,
    });
    coverage.posteriorBaselineDays = posteriorSelection.baselineDays;

    const posteriorComparison = comparison
      ? buildActivityComparison({
          eventDays,
          eventAggregates,
          baselineSelection: posteriorSelection,
          baselineByDay: dailyByDay,
          direction: 'posterior',
          locale,
        })
      : null;

    if (comparison && !posteriorComparison) {
      limitations.push(
        t('event.analysis.limit.posteriorUnavailable', {
          required: requiredPerEventDay,
        }),
      );
    }

    if (!comparison) {
      limitations.push(t('event.analysis.limit.causality'));
      return {
        eventId: event.id,
        kind,
        isFuture: false,
        isRetrospective: true,
        eventDays,
        coverage,
        comparison: null,
        posteriorComparison: null,
        hourly: null,
        availability: null,
        stations: null,
        districts: null,
        limitations,
        reason: missingEventDays.length > 0 ? 'missing_event_samples' : 'insufficient_baseline',
      };
    }

    const baselineAggregates = previousSelection.baselineDays
      .map((day) => dailyByDay.get(day))
      .filter((row): row is DailyAggregate => Boolean(row));

    const hourly = analyzeHourly({
      eventDays,
      baselineDays: previousSelection.baselineDays,
      hourlyRows: input.hourlyRows ?? [],
      minSamples,
      locale,
    });
    if (!hourly || hourly.hoursCompared === 0) {
      addLimitation(limitations, true, t('event.analysis.limit.hourlyMissing'));
    }

    let availability = availabilityFromAggregates(
      eventAggregates,
      baselineAggregates,
      'daily',
      locale,
    );
    if (!availability) {
      availability = aggregateAvailabilityFromHourly({
        hourlyRows: input.hourlyRows ?? [],
        eventDays,
        baselineDays: previousSelection.baselineDays,
        minSamples,
      });
    }
    if (!availability) {
      limitations.push(t('event.analysis.limit.availabilityMissing'));
    }

    const stationRows = input.stationRows ?? [];
    const stations = analyzeEntityImpact({
      rows: stationRows,
      entityKey: 'stationId',
      eventDays,
      baselineDays: previousSelection.baselineDays,
      minSamples,
      timeZone,
      limit: input.entityLimit,
    });
    if (!stations) {
      limitations.push(
        t('event.analysis.limit.stationsMissing', {
          percent: Math.round(CITY_EVENT_ENTITY_MIN_AFFECTATION_RATIO * 100),
        }),
      );
    }

    const districts = analyzeEntityImpact({
      rows: stationRows,
      entityKey: 'districtName',
      eventDays,
      baselineDays: previousSelection.baselineDays,
      minSamples,
      timeZone,
      limit: input.entityLimit,
    });
    if (!districts) {
      const hasDistrictNames = stationRows.some((row) => Boolean(row.districtName?.trim()));
      limitations.push(
        hasDistrictNames
          ? t('event.analysis.limit.districtsMissing', {
              percent: Math.round(CITY_EVENT_ENTITY_MIN_AFFECTATION_RATIO * 100),
            })
          : t('event.analysis.limit.districtsUnavailable'),
      );
    }

    limitations.push(t('event.analysis.limit.causality'));

    return {
      eventId: event.id,
      kind,
      isFuture: false,
      isRetrospective: true,
      eventDays,
      coverage,
      comparison,
      posteriorComparison,
      hourly,
      availability,
      stations,
      districts,
      limitations,
      reason:
        missingEventDays.length > 0
          ? 'missing_event_samples'
          : comparison.reason,
    };
  }

  limitations.push(t('event.analysis.limit.causality'));
  return {
    eventId: event.id,
    kind,
    isFuture: false,
    isRetrospective: true,
    eventDays,
    coverage,
    comparison: null,
    posteriorComparison: null,
    hourly: null,
    availability: null,
    stations: null,
    districts: null,
    limitations,
    reason: 'missing_event_samples',
  };
}

/** Calcula las fechas de los informes mensuales que abarca un evento. */
export function getCityEventReportMonths(from: string, to: string): string[] {
  if (!isDayKey(from) || !isDayKey(to) || from > to) return [];
  const months: string[] = [];
  for (const day of enumerateCityEventDateKeys(from, to)) {
    const month = day.slice(0, 7);
    if (!months.includes(month)) months.push(month);
  }
  return months;
}

export type { CityEventDateRange as CityEventExclusionRange };
