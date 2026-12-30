import type { ServiceCalendarConfig } from '@/lib/instance-config';
import { getServiceCause, type ServiceCause } from '@/lib/service-calendar';
import { median } from '@/lib/stats';
import type { InsightQualityConfig } from '../config';
import { clamp, dayOfWeek, roundTo, safeRatio } from '../math';
import type {
  InsightDailyRow,
  InsightEpisodeSummary,
  InsightHourlyRow,
  InsightHourlySignalRow,
  InsightMonthlyRow,
  InsightStation,
  InsightStationMetric,
  InsightsDataset,
} from '../types';
import {
  getMonthPeriod,
  normalizeDailyRows,
  type InsightMonthPeriod,
  type InsightsRuleContext,
} from './context';

export type EquivalentMonthComparison = {
  comparable: boolean;
  mode: 'full-months' | 'same-calendar-days' | 'unavailable';
  matchedDays: number;
  targetTotal: number;
  referenceTotal: number;
  targetPerDay: number | null;
  referencePerDay: number | null;
  targetSampleCount: number;
  referenceSampleCount: number;
  comparisonStart: string | null;
  comparisonEnd: string | null;
  reason: string;
};

function dayOfMonth(day: string): number | null {
  const value = Number(day.slice(8, 10));
  return Number.isInteger(value) && value >= 1 && value <= 31 ? value : null;
}

/**
 * Compara dos meses solo cuando ambos periodos son equivalentes:
 * - dos meses cerrados y completos se normalizan por día con muestras (los meses
 *   de 28, 30 o 31 días dejan de mezclarse);
 * - si alguno está en curso o le faltan días, se emparejan exactamente los
 *   mismos días del mes presentes en ambos periodos.
 * Los días ausentes nunca se interpretan como cero.
 */
export function buildEquivalentMonthComparison(
  target: InsightMonthPeriod,
  reference: InsightMonthPeriod | null,
  quality: Pick<InsightQualityConfig, 'minCoveredDays' | 'minCoverageRatio'>
): EquivalentMonthComparison {
  const empty: EquivalentMonthComparison = {
    comparable: false,
    mode: 'unavailable',
    matchedDays: 0,
    targetTotal: 0,
    referenceTotal: 0,
    targetPerDay: null,
    referencePerDay: null,
    targetSampleCount: 0,
    referenceSampleCount: 0,
    comparisonStart: null,
    comparisonEnd: null,
    reason: 'sin periodo de referencia equivalente',
  };

  if (!reference || target.coveredDays === 0 || reference.coveredDays === 0) {
    return empty;
  }

  if (target.isComplete && reference.isComplete) {
    const targetTotal = sumRows(target.rows);
    const referenceTotal = sumRows(reference.rows);
    return {
      comparable: true,
      mode: 'full-months',
      matchedDays: Math.min(target.coveredDays, reference.coveredDays),
      targetTotal,
      referenceTotal,
      targetPerDay: targetTotal / Math.max(1, target.coveredDays),
      referencePerDay: referenceTotal / Math.max(1, reference.coveredDays),
      targetSampleCount: target.sampleCount,
      referenceSampleCount: reference.sampleCount,
      comparisonStart: reference.startDay || null,
      comparisonEnd: reference.endDay || null,
      reason: 'meses completos normalizados por día con muestras',
    };
  }

  const referenceByDay = new Map<number, InsightDailyRow>();
  for (const row of reference.rows) {
    const dom = dayOfMonth(row.day);
    if (dom !== null) referenceByDay.set(dom, row);
  }

  const matchedTarget: InsightDailyRow[] = [];
  const matchedReference: InsightDailyRow[] = [];
  for (const row of target.rows) {
    const dom = dayOfMonth(row.day);
    if (dom === null) continue;
    const referenceRow = referenceByDay.get(dom);
    if (!referenceRow) continue;
    matchedTarget.push(row);
    matchedReference.push(referenceRow);
  }

  const matchedDays = matchedTarget.length;
  const targetCoverage = matchedDays / Math.max(1, target.coveredDays);
  const referenceCoverage = matchedDays / Math.max(1, reference.coveredDays);
  // Si el mes de referencia está completo, emparejar solo los días
  // transcurridos del mes en curso es lo correcto: no se exige que esos días
  // representen el 70% del mes de referencia entero. Si ambos son parciales,
  // sí se exige cobertura en los dos lados.
  const comparable =
    matchedDays >= quality.minCoveredDays &&
    targetCoverage >= quality.minCoverageRatio &&
    (reference.isComplete || referenceCoverage >= quality.minCoverageRatio);

  if (!comparable) {
    return {
      ...empty,
      matchedDays,
      reason: 'no hay suficientes días equivalentes en ambos periodos',
    };
  }

  const targetTotal = sumRows(matchedTarget);
  const referenceTotal = sumRows(matchedReference);
  const referenceDays = matchedReference.map((row) => row.day).sort();
  return {
    comparable: true,
    mode: 'same-calendar-days',
    matchedDays,
    targetTotal,
    referenceTotal,
    targetPerDay: targetTotal / matchedDays,
    referencePerDay: referenceTotal / matchedDays,
    targetSampleCount: matchedTarget.reduce((sum, row) => sum + row.sampleCount, 0),
    referenceSampleCount: matchedReference.reduce((sum, row) => sum + row.sampleCount, 0),
    comparisonStart: referenceDays[0] ?? null,
    comparisonEnd: referenceDays[referenceDays.length - 1] ?? null,
    reason: 'mismos días del mes presentes en ambos periodos',
  };
}

export function sumRows(rows: readonly InsightDailyRow[]): number {
  return rows.reduce((sum, row) => sum + row.demandScore, 0);
}

export function profileAverage(rows: readonly InsightHourlyRow[]): number | null {
  const valid = rows.filter(
    (row) => Number.isFinite(row.avgOccupancy) && row.sampleCount > 0
  );
  if (valid.length === 0) return null;
  const weight = valid.reduce((sum, row) => sum + row.sampleCount, 0);
  if (weight <= 0) return null;
  return valid.reduce((sum, row) => sum + row.avgOccupancy * row.sampleCount, 0) / weight;
}

/**
 * Normaliza un perfil horario: descarta horas inválidas y, si una fuente repite
 * la misma hora, pondera por número de muestras en lugar de quedarse con la
 * primera fila.
 */
export function normalizeHourlyProfile(
  rows: readonly InsightHourlyRow[] | null | undefined
): InsightHourlyRow[] {
  if (!rows) return [];
  const accumulator = new Map<
    number,
    { weighted: number; weight: number; bikesWeighted: number; bikesWeight: number }
  >();

  for (const row of rows) {
    if (
      !row ||
      !Number.isInteger(row.hour) ||
      row.hour < 0 ||
      row.hour > 23 ||
      !Number.isFinite(row.avgOccupancy) ||
      !Number.isFinite(row.sampleCount) ||
      row.sampleCount <= 0
    ) {
      continue;
    }
    const entry = accumulator.get(row.hour) ?? {
      weighted: 0,
      weight: 0,
      bikesWeighted: 0,
      bikesWeight: 0,
    };
    const weight = Number(row.sampleCount);
    entry.weighted += Number(row.avgOccupancy) * weight;
    entry.weight += weight;
    if (Number.isFinite(row.avgBikesAvailable)) {
      entry.bikesWeighted += Number(row.avgBikesAvailable) * weight;
      entry.bikesWeight += weight;
    }
    accumulator.set(row.hour, entry);
  }

  return Array.from(accumulator.entries())
    .map(([hour, entry]) => ({
      hour,
      avgOccupancy: entry.weight > 0 ? entry.weighted / entry.weight : 0,
      ...(entry.bikesWeight > 0
        ? { avgBikesAvailable: entry.bikesWeighted / entry.bikesWeight }
        : {}),
      sampleCount: entry.weight,
    }))
    .sort((left, right) => left.hour - right.hour);
}

export function normalizeHourlySignals(
  rows: readonly InsightHourlySignalRow[] | null | undefined
): InsightHourlySignalRow[] {
  if (!rows) return [];
  const accumulator = new Map<
    number,
    { departures: number; arrivals: number; sampleCount: number }
  >();

  for (const row of rows) {
    if (
      !row ||
      !Number.isInteger(row.hour) ||
      row.hour < 0 ||
      row.hour > 23 ||
      !Number.isFinite(row.departures) ||
      !Number.isFinite(row.arrivals) ||
      !Number.isFinite(row.sampleCount) ||
      row.sampleCount <= 0
    ) {
      continue;
    }
    const entry = accumulator.get(row.hour) ?? {
      departures: 0,
      arrivals: 0,
      sampleCount: 0,
    };
    entry.departures += Math.max(0, row.departures);
    entry.arrivals += Math.max(0, row.arrivals);
    entry.sampleCount += row.sampleCount;
    accumulator.set(row.hour, entry);
  }

  return Array.from(accumulator.entries())
    .map(([hour, entry]) => ({ hour, ...entry }))
    .sort((left, right) => left.hour - right.hour);
}

export function normalizeMonthlySeries(
  rows: readonly InsightMonthlyRow[] | null | undefined
): InsightMonthlyRow[] {
  if (!rows) return [];
  const byMonth = new Map<string, InsightMonthlyRow>();
  for (const row of rows) {
    if (
      !row ||
      !/^\d{4}-(0[1-9]|1[0-2])$/u.test(row.monthKey) ||
      !Number.isFinite(row.demandScore) ||
      !Number.isFinite(row.sampleCount) ||
      row.sampleCount <= 0
    ) {
      continue;
    }
    const existing = byMonth.get(row.monthKey);
    if (!existing || row.sampleCount > existing.sampleCount) {
      byMonth.set(row.monthKey, {
        monthKey: row.monthKey,
        demandScore: Number(row.demandScore),
        avgOccupancy: Number.isFinite(row.avgOccupancy) ? Number(row.avgOccupancy) : undefined,
        activeStations: Number.isFinite(row.activeStations)
          ? Number(row.activeStations)
          : undefined,
        sampleCount: Number(row.sampleCount),
      });
    }
  }
  return Array.from(byMonth.values()).sort((left, right) =>
    left.monthKey.localeCompare(right.monthKey)
  );
}

/** Une la serie diaria persistida con los meses cargados explícitamente. */
export function mergeDailyHistory(dataset: InsightsDataset): InsightDailyRow[] {
  const merged: InsightDailyRow[] = [...(dataset.dailySystem ?? [])];
  if (dataset.monthDaily) {
    for (const rows of Object.values(dataset.monthDaily)) {
      merged.push(...(rows ?? []));
    }
  }
  return normalizeDailyRows(merged);
}

/** Empareja el mes objetivo con el mismo mes del año anterior. */
export function previousYearMonthKey(monthKey: string): string | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/u.exec(monthKey);
  if (!match) return null;
  return `${Number(match[1]) - 1}-${match[2]}`;
}

export type MonthDemandSummary = {
  monthKey: string;
  demandPerDay: number;
  coveredDays: number;
  expectedDays: number;
  sampleCount: number;
  complete: boolean;
  source: 'daily' | 'monthly';
  period: InsightMonthPeriod | null;
};

/**
 * Resumen de demanda diaria comparable de un mes. Prefiere la serie diaria
 * (permite exigir cobertura y descartar días sin muestras) y cae a la serie
 * mensual agregada cuando no hay filas diarias disponibles.
 */
export function summarizeMonthDemand(
  context: InsightsRuleContext,
  monthKey: string
): MonthDemandSummary | null {
  const period = getMonthPeriod(context.dataset, monthKey, context.nowIso);
  if (period.coveredDays > 0 && period.expectedDays > 0) {
    const ratio = period.coveredDays / period.expectedDays;
    if (
      period.coveredDays >= context.config.quality.minCoveredDays &&
      ratio >= context.config.quality.minCoverageRatio
    ) {
      const total = sumRows(period.rows);
      return {
        monthKey,
        demandPerDay: total / period.coveredDays,
        coveredDays: period.coveredDays,
        expectedDays: period.expectedDays,
        sampleCount: period.sampleCount,
        complete: period.isComplete,
        source: 'daily',
        period,
      };
    }
    // Si hay filas diarias pero no cubren lo mínimo, no caemos a la serie
    // mensual: sería premiar un mes incompleto como si estuviera completo.
    return null;
  }

  const monthly = normalizeMonthlySeries(context.dataset.monthlySeries).find(
    (row) => row.monthKey === monthKey
  );
  if (!monthly || monthly.demandScore <= 0) {
    return null;
  }
  const days = period.expectedDays > 0 ? period.expectedDays : 30;
  return {
    monthKey,
    demandPerDay: monthly.demandScore / Math.max(1, days),
    coveredDays: days,
    expectedDays: days,
    sampleCount: monthly.sampleCount,
    complete: true,
    source: 'monthly',
    period: null,
  };
}

export function hoursInMonth(monthKey: string): number {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return 0;
  return new Date(Date.UTC(year, month, 0)).getUTCDate() * 24;
}

export function activeStationSet(dataset: InsightsDataset): Set<string> {
  const ids = new Set<string>();
  for (const station of dataset.stations) {
    if (station?.id && station.isActive !== false) ids.add(station.id);
  }
  return ids;
}

export function activeStationMetric(
  context: InsightsRuleContext,
  metrics: Map<string, InsightStationMetric>,
  stationId: string
): InsightStationMetric | null {
  if (!context.activeStationsById.has(stationId)) return null;
  const metric = metrics.get(stationId);
  if (!metric) return null;
  if (!Number.isFinite(metric.demandScore) || metric.demandScore <= 0) return null;
  if (metric.activeDays < context.config.quality.minActiveDays) return null;
  if (metric.totalHours <= 0) return null;
  return metric;
}

export function stationIdName(
  stationsById: Map<string, InsightStation>,
  stationId: string
): string {
  return stationsById.get(stationId)?.name ?? stationId;
}

export function medianOf(values: readonly number[]): number {
  return median(values.filter((value) => Number.isFinite(value)));
}

export function ratioMagnitude(variation: number | null): number {
  if (variation === null || !Number.isFinite(variation)) return 20;
  return clamp((Math.abs(variation) / 0.5) * 100, 20, 100);
}

export function absoluteMagnitude(difference: number, saturatedAt: number): number {
  if (!Number.isFinite(difference) || saturatedAt <= 0) return 20;
  return clamp((Math.abs(difference) / saturatedAt) * 100, 20, 100);
}

export function roundRatio(value: number | null): number | null {
  return value === null || !Number.isFinite(value) ? null : roundTo(value, 4);
}

export function variationRatio(
  value: number,
  baseline: number,
  minBaseline: number
): number | null {
  return roundRatio(safeRatio(value, baseline, minBaseline));
}

export function serviceCauseForDay(
  day: string,
  calendar: ServiceCalendarConfig | undefined
): ServiceCause | null {
  if (!calendar) return null;
  return getServiceCause(day, calendar);
}

export function isHolidayDay(
  day: string,
  calendar: ServiceCalendarConfig | undefined
): boolean {
  const cause = serviceCauseForDay(day, calendar);
  return cause?.kind === 'holiday';
}

/** Extrae la racha máxima de una estación sin depender de valores no finitos. */
export function maxEpisodeMinutes(
  episodes: readonly InsightEpisodeSummary[] | undefined,
  stationId: string,
  kind: 'empty' | 'full'
): number {
  const entry = (episodes ?? []).find((row) => row.stationId === stationId);
  if (!entry) return 0;
  return Math.max(
    0,
    kind === 'empty' ? entry.maxEmptyEpisodeMinutes : entry.maxFullEpisodeMinutes
  );
}

export function formatHour(hour: number): string {
  return `${String(Math.trunc(hour)).padStart(2, '0')}:00`;
}

export type WeekdayAnomaly = {
  day: string;
  demandScore: number;
  sampleCount: number;
  baseline: number;
  deviationRatio: number;
  zScore: number | null;
  direction: 'up' | 'down';
};

const ANOMALY_Z_THRESHOLD = 2.5;
const ANOMALY_FALLBACK_RATIO = 0.35;

/**
 * Detección robusta de días atípicos frente a la mediana de su mismo día de la
 * semana (mediana + MAD). Con menos de tres observaciones de ese día de la
 * semana usa la mediana global para no marcar falsos positivos. Un día atípico
 * no implica una causa.
 */
export function detectWeekdayAnomalies(
  rows: readonly InsightDailyRow[]
): WeekdayAnomaly[] {
  const valid = rows.filter(
    (row) =>
      /^\d{4}-\d{2}-\d{2}$/u.test(row.day) &&
      Number.isFinite(row.demandScore) &&
      Number.isFinite(row.sampleCount) &&
      row.sampleCount > 0
  );
  if (valid.length < 4) return [];

  const byWeekday = new Map<number, InsightDailyRow[]>();
  for (const row of valid) {
    const weekday = dayOfWeek(row.day);
    if (weekday === null) continue;
    const bucket = byWeekday.get(weekday) ?? [];
    bucket.push(row);
    byWeekday.set(weekday, bucket);
  }

  const overallMedian = medianOf(valid.map((row) => row.demandScore));
  const baselines = new Map<number, { median: number; mad: number }>();
  for (const [weekday, bucket] of byWeekday.entries()) {
    if (bucket.length < 3) continue;
    const values = bucket.map((row) => row.demandScore);
    const weekdayMedian = medianOf(values);
    baselines.set(weekday, {
      median: weekdayMedian,
      mad: medianOf(values.map((value) => Math.abs(value - weekdayMedian))),
    });
  }

  const anomalies: WeekdayAnomaly[] = [];
  for (const row of valid) {
    const weekday = dayOfWeek(row.day);
    if (weekday === null) continue;
    const baselineEntry = baselines.get(weekday);
    const baseline = baselineEntry ? baselineEntry.median : overallMedian;
    const dispersion = baselineEntry?.mad ?? 0;
    const deviationRatio = baseline > 0 ? (row.demandScore - baseline) / baseline : 0;
    let zScore: number | null = null;
    let isAnomaly = false;

    if (baselineEntry && dispersion > 0) {
      zScore = roundTo((0.6745 * (row.demandScore - baseline)) / dispersion, 2);
      isAnomaly = Math.abs(zScore) >= ANOMALY_Z_THRESHOLD;
    } else {
      isAnomaly = Math.abs(deviationRatio) >= ANOMALY_FALLBACK_RATIO;
    }
    if (!isAnomaly) continue;

    anomalies.push({
      day: row.day,
      demandScore: row.demandScore,
      sampleCount: row.sampleCount,
      baseline: roundTo(baseline, 2),
      deviationRatio: roundTo(deviationRatio, 4),
      zScore,
      direction: row.demandScore >= baseline ? 'up' : 'down',
    });
  }

  return anomalies.sort(
    (left, right) =>
      Math.abs(right.deviationRatio) - Math.abs(left.deviationRatio) ||
      left.day.localeCompare(right.day)
  );
}
