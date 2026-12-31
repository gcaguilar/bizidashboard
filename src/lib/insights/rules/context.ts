import { getInstanceTimezone } from '@/lib/instance-config';
import { slugifyDistrictName } from '@/lib/seo-districts';
import { getMonthBounds, isValidMonthKey, monthDayCount, previousMonthKey } from '@/lib/months';
import { median } from '@/lib/stats';
import { buildPeriodCoverage } from '@/lib/temporal-comparison';
import type { InsightsConfig } from '../config';
import {
  dayKeyInTimeZone,
  firstDayOfMonth,
  lastDayOfMonth,
  monthKeyOfDay,
  isValidDayKey,
  toIsoDayEnd,
  toIsoDayStart,
} from '../math';
import type {
  InsightCoverage,
  InsightDailyRow,
  InsightStation,
  InsightStationMetric,
  InsightsDataset,
} from '../types';

export type InsightMonthPeriod = {
  monthKey: string;
  startDay: string;
  endDay: string;
  startIso: string;
  endIso: string;
  rows: InsightDailyRow[];
  coverage: InsightCoverage;
  isComplete: boolean;
  isClosed: boolean;
  sampleCount: number;
  coveredDays: number;
  expectedDays: number;
};

export type InsightsRuleContext = {
  dataset: InsightsDataset;
  nowIso: string;
  config: InsightsConfig;
  target: InsightMonthPeriod;
  reference: InsightMonthPeriod | null;
  stationsById: Map<string, InsightStation>;
  activeStationsById: Map<string, InsightStation>;
  currentMetricsById: Map<string, InsightStationMetric>;
  referenceMetricsById: Map<string, InsightStationMetric>;
};

/**
 * Normaliza filas diarias y fusiona duplicados del mismo día. La fila con más
 * muestras aporta los valores principales, pero los campos opcionales que solo
 * trae la otra fuente (`balanceIndex`, `avgOccupancy`) se conservan para no
 * perderlos al combinar `HourlyStationStat` con `DailySystemStat`.
 */
export function normalizeDailyRows(
  rows: readonly InsightDailyRow[] | null | undefined
): InsightDailyRow[] {
  if (!rows) return [];
  const byDay = new Map<string, InsightDailyRow>();

  for (const row of rows) {
    if (
      !row ||
      !isValidDayKey(row.day) ||
      !Number.isFinite(row.demandScore) ||
      !Number.isFinite(row.sampleCount) ||
      row.sampleCount <= 0
    ) {
      continue;
    }

    const candidate: InsightDailyRow = {
      day: row.day,
      demandScore: Number(row.demandScore),
      avgOccupancy: Number.isFinite(row.avgOccupancy) ? Number(row.avgOccupancy) : undefined,
      balanceIndex: Number.isFinite(row.balanceIndex) ? Number(row.balanceIndex) : undefined,
      sampleCount: Number(row.sampleCount),
    };
    const existing = byDay.get(row.day);
    if (!existing) {
      byDay.set(row.day, candidate);
      continue;
    }

    const primary =
      candidate.sampleCount > existing.sampleCount ? candidate : existing;
    const secondary = primary === candidate ? existing : candidate;
    byDay.set(row.day, {
      ...primary,
      avgOccupancy:
        primary.avgOccupancy !== undefined ? primary.avgOccupancy : secondary.avgOccupancy,
      balanceIndex:
        primary.balanceIndex !== undefined ? primary.balanceIndex : secondary.balanceIndex,
    });
  }

  return Array.from(byDay.values()).sort((left, right) => left.day.localeCompare(right.day));
}

function monthRowsFor(dataset: InsightsDataset, monthKey: string): InsightDailyRow[] {
  const explicit =
    dataset.monthDaily &&
    Object.prototype.hasOwnProperty.call(dataset.monthDaily, monthKey)
      ? dataset.monthDaily[monthKey] ?? []
      : [];
  const dailySystem = dataset.dailySystem.filter((row) =>
    row.day.startsWith(`${monthKey}-`)
  );
  return coherentMonthRows(explicit, dailySystem);
}

// Daily ranges and sums of hourly ranges are not interchangeable.
export function coherentMonthRows(hourly: InsightDailyRow[], daily: InsightDailyRow[]) {
  const primary = normalizeDailyRows(hourly);
  const fallback = normalizeDailyRows(daily);
  if (!primary.length) return fallback;
  const balance = new Map(fallback.map(row => [row.day, row.balanceIndex]));
  return primary.map(row => ({ ...row, balanceIndex: row.balanceIndex ?? balance.get(row.day) }));
}

function resolveInsightsTimeZone(): string {
  try {
    return getInstanceTimezone();
  } catch {
    return 'Europe/Madrid';
  }
}

export function getMonthPeriod(
  dataset: InsightsDataset,
  monthKey: string,
  nowIso: string
): InsightMonthPeriod {
  const startDay = firstDayOfMonth(monthKey);
  const lastDay = lastDayOfMonth(monthKey);
  const baseCoverage = buildPeriodCoverage(monthKey, [], nowIso);
  // El día y el mes en curso se resuelven en el calendario local de la
  // instancia, no en UTC: cerca de medianoche o en cambios de hora, el día
  // natural local puede ir un día por delante del UTC sin cambiar el contrato
  // `YYYY-MM-DD` de las filas diarias.
  const todayDay = dayKeyInTimeZone(nowIso, resolveInsightsTimeZone());
  const currentMonthKey = todayDay ? todayDay.slice(0, 7) : null;
  const isClosed =
    currentMonthKey && isValidMonthKey(monthKey)
      ? monthKey < currentMonthKey
      : baseCoverage.isClosed;
  const isCurrentMonth = currentMonthKey !== null && monthKey === currentMonthKey;
  const rawRows = monthRowsFor(dataset, monthKey);
  // En un mes en curso nunca se incluyen días posteriores a "hoy" aunque una
  // fuente los traiga por error; tampoco se convierten días ausentes en ceros.
  const rows = isCurrentMonth && todayDay
    ? rawRows.filter((row) => row.day <= todayDay)
    : rawRows;
  const temporalRows = rows.map((row) => ({
    day: row.day,
    demandScore: row.demandScore,
    sampleCount: row.sampleCount,
  }));
  const coverage = buildPeriodCoverage(monthKey, temporalRows, nowIso);
  const fullMonthDays = isValidMonthKey(monthKey) ? monthDayCount(monthKey) : coverage.expectedDays;
  const elapsedDays =
    isCurrentMonth && todayDay && fullMonthDays > 0
      ? Math.min(fullMonthDays, Number(todayDay.slice(8, 10)))
      : fullMonthDays;
  const expectedDays = isCurrentMonth ? elapsedDays : fullMonthDays;
  const bounds = isValidMonthKey(monthKey) ? getMonthBounds(monthKey) : null;
  const endDay = isCurrentMonth && todayDay && lastDay && todayDay < lastDay
    ? todayDay
    : lastDay;
  const coveredDays = new Set(rows.map((row) => row.day)).size;
  const sampleCount = rows.reduce((sum, row) => sum + row.sampleCount, 0);
  const isComplete = isClosed && expectedDays > 0 && coveredDays >= expectedDays;
  const label = isComplete
    ? 'periodo completo'
    : isClosed
      ? 'periodo incompleto'
      : 'mes en curso';
  const labelEn = isComplete
    ? 'complete period'
    : isClosed
      ? 'incomplete period'
      : 'month in progress';

  return {
    monthKey,
    startDay: startDay ?? bounds?.start.slice(0, 10) ?? '',
    endDay: endDay ?? bounds?.endExclusive.slice(0, 10) ?? '',
    startIso: startDay ? toIsoDayStart(startDay) : bounds?.start ?? '',
    endIso: endDay ? toIsoDayEnd(endDay) : bounds?.endExclusive ?? '',
    rows,
    coverage: {
      coveredDays,
      expectedDays,
      sampleCount,
      isComplete,
      label,
      labelEn,
    },
    isComplete,
    isClosed,
    sampleCount,
    coveredDays,
    expectedDays,
  };
}

export function normalizeStationMetrics(
  rows: readonly InsightStationMetric[] | null | undefined
): Map<string, InsightStationMetric> {
  const map = new Map<string, InsightStationMetric>();
  if (!rows) return map;

  for (const row of rows) {
    if (
      !row ||
      typeof row.stationId !== 'string' ||
      row.stationId.length === 0 ||
      !Number.isFinite(row.demandScore) ||
      !Number.isFinite(row.totalHours) ||
      !Number.isFinite(row.activeDays)
    ) {
      continue;
    }

    if (!map.has(row.stationId)) {
      map.set(row.stationId, {
        stationId: row.stationId,
        demandScore: Number(row.demandScore),
        avgOccupancy: Number.isFinite(row.avgOccupancy) ? Number(row.avgOccupancy) : undefined,
        emptyHours: Number.isFinite(row.emptyHours) ? Number(row.emptyHours) : undefined,
        fullHours: Number.isFinite(row.fullHours) ? Number(row.fullHours) : undefined,
        totalHours: Math.max(0, Number(row.totalHours)),
        activeDays: Math.max(0, Number(row.activeDays)),
      });
    }
  }

  return map;
}

export function createRuleContext(
  dataset: InsightsDataset,
  config: InsightsConfig,
  nowIso: string
): InsightsRuleContext {
  const stationsById = new Map<string, InsightStation>();
  const activeStationsById = new Map<string, InsightStation>();

  for (const station of dataset.stations) {
    if (!station || typeof station.id !== 'string' || station.id.length === 0) continue;
    stationsById.set(station.id, station);
    if (station.isActive !== false) {
      activeStationsById.set(station.id, station);
    }
  }

  const referenceMonthKey = previousMonthKey(dataset.targetMonthKey);

  return {
    dataset,
    nowIso,
    config,
    target: getMonthPeriod(dataset, dataset.targetMonthKey, nowIso),
    reference: referenceMonthKey
      ? getMonthPeriod(dataset, referenceMonthKey, nowIso)
      : null,
    stationsById,
    activeStationsById,
    currentMetricsById: normalizeStationMetrics(dataset.stationMetricsCurrent),
    referenceMetricsById: normalizeStationMetrics(dataset.stationMetricsReference),
  };
}

export function isActiveStation(context: InsightsRuleContext, stationId: string): boolean {
  return context.activeStationsById.has(stationId);
}

export function stationName(context: InsightsRuleContext, stationId: string): string {
  return context.stationsById.get(stationId)?.name ?? stationId;
}

export function stationDistrict(
  station: InsightStation | undefined
): { name: string; slug: string } | null {
  if (!station) return null;
  const name = station.districtName?.trim();
  const slug = station.districtSlug?.trim() || (name ? slugifyDistrictName(name) : '');
  if (!name || !slug) return null;
  return { name, slug };
}

export function periodCoveragePasses(
  period: InsightMonthPeriod | null | undefined,
  config: InsightsConfig
): boolean {
  if (!period) return false;
  const { coverage } = period;
  if (coverage.expectedDays <= 0) return false;
  const ratio = coverage.coveredDays / coverage.expectedDays;
  return (
    ratio >= config.quality.minCoverageRatio &&
    coverage.coveredDays >= config.quality.minCoveredDays &&
    period.monthKey.length > 0
  );
}

export function periodReferenceSamplePasses(
  period: InsightMonthPeriod | null | undefined,
  config: InsightsConfig
): boolean {
  return Boolean(period) && (period?.sampleCount ?? 0) >= config.quality.minSamples;
}

export function stationDailyStats(
  dataset: InsightsDataset,
  stationId: string,
  monthKey: string
): { activeDays: number; sampleCount: number } {
  const days = new Set<string>();
  let sampleCount = 0;

  for (const row of dataset.dailyStations ?? []) {
    if (
      !row ||
      row.stationId !== stationId ||
      !isValidDayKey(row.day) ||
      !row.day.startsWith(`${monthKey}-`) ||
      !Number.isFinite(row.sampleCount) ||
      row.sampleCount <= 0
    ) {
      continue;
    }
    days.add(row.day);
    sampleCount += Number(row.sampleCount);
  }

  return { activeDays: days.size, sampleCount };
}

export function stationQualityStats(
  context: InsightsRuleContext,
  stationId: string,
  monthKey: string,
  metric: InsightStationMetric | undefined
): { activeDays: number; sampleCount: number } {
  const daily = stationDailyStats(context.dataset, stationId, monthKey);
  const activeDays = metric && metric.activeDays > 0 ? metric.activeDays : daily.activeDays;
  let sampleCount = daily.sampleCount;
  if (sampleCount <= 0 && metric) {
    sampleCount = Math.round(metric.totalHours);
  }
  return { activeDays, sampleCount };
}

export function withCoverageSample(
  coverage: InsightCoverage,
  sampleCount: number
): InsightCoverage {
  return { ...coverage, sampleCount };
}

export function rowsWithinMonth(rows: readonly InsightDailyRow[], monthKey: string): InsightDailyRow[] {
  return rows.filter((row) => row.day.startsWith(`${monthKey}-`));
}

export function monthOfDayOrNull(day: string): string | null {
  return isValidDayKey(day) ? monthKeyOfDay(day) : null;
}

export function weekdayMedian(
  rows: readonly InsightDailyRow[],
  weekday: number
): { median: number; count: number } {
  const values = rows
    .filter((row) => {
      const date = new Date(`${row.day}T00:00:00.000Z`);
      return !Number.isNaN(date.getTime()) && date.getUTCDay() === weekday;
    })
    .map((row) => row.demandScore);
  return { median: median(values), count: values.length };
}

export function buildQualityInput(input: {
  coveredDays: number;
  expectedDays: number;
  sampleCount: number;
  activeDays?: number;
  activeStations?: number;
}): {
  coveredDays: number;
  expectedDays: number;
  sampleCount: number;
  activeDays?: number;
  activeStations?: number;
} {
  return input;
}
