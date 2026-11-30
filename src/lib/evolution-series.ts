import {
  getEvolutionCoverage,
  getEvolutionDailyRows,
  getEvolutionLiveStationRows,
  getEvolutionStations,
  type EvolutionCoverage,
} from '@/analytics/queries/evolution';
import { withCache } from '@/lib/cache/cache';
import { getRollupVersion } from '@/lib/cache/rollup-version';
import {
  buildEvolutionSeries,
  type EvolutionGranularity,
  type EvolutionSeries,
  type EvolutionStationMeta,
} from '@/lib/evolution-model';
import { getMonthBounds, isValidMonthKey } from '@/lib/months';

/**
 * Adaptador del timelapse: junta metadatos, rollups diarios y el snapshot en
 * vivo y cachea el resultado. Las claves incluyen la versión del rollup, así
 * que un job nuevo invalida la serie sin depender solo del TTL.
 */

export type EvolutionMeta = EvolutionCoverage & {
  months: string[];
  stations: EvolutionStationMeta[];
  generatedAt: string;
};

const META_TTL_SECONDS = 300;
const OPEN_SERIES_TTL_SECONDS = 300;
const CLOSED_MONTH_TTL_SECONDS = 86_400;
const MAX_MONTHS = 60;

function listMonths(firstDay: string | null, lastDay: string | null): string[] {
  if (!firstDay || !lastDay) return [];

  const start = firstDay.slice(0, 7);
  const end = lastDay.slice(0, 7);
  const months: string[] = [];
  let [year, month] = start.split('-').map(Number);
  const [endYear, endMonth] = end.split('-').map(Number);
  let guard = 0;

  while ((year < endYear || (year === endYear && month <= endMonth)) && guard < MAX_MONTHS) {
    months.push(`${year}-${String(month).padStart(2, '0')}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    guard += 1;
  }

  return months;
}

export async function loadEvolutionMeta(): Promise<EvolutionMeta> {
  const version = await getRollupVersion();

  return withCache(`evolution:meta:${version}`, META_TTL_SECONDS, async () => {
    const [coverage, stations] = await Promise.all([
      getEvolutionCoverage(),
      getEvolutionStations(),
    ]);

    return {
      ...coverage,
      months: listMonths(coverage.firstDay, coverage.lastDay),
      stations,
      generatedAt: new Date().toISOString(),
    };
  });
}

function resolveWindow(
  granularity: EvolutionGranularity,
  month: string | null,
  meta: EvolutionMeta
): { start: Date; endExclusive: Date } {
  if (granularity === 'day' && month && isValidMonthKey(month)) {
    const bounds = getMonthBounds(month);
    return { start: new Date(bounds.start), endExclusive: new Date(bounds.endExclusive) };
  }

  const today = new Date().toISOString().slice(0, 10);
  const firstDay = meta.firstDay && meta.firstDay < today ? meta.firstDay : today;
  const lastDay = meta.lastDay && meta.lastDay > today ? meta.lastDay : today;

  return {
    start: new Date(`${firstDay}T00:00:00Z`),
    endExclusive: new Date(`${shiftDay(lastDay, 1)}T00:00:00Z`),
  };
}

function shiftDay(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function isClosedMonth(month: string | null): boolean {
  if (!month || !isValidMonthKey(month)) return false;
  const currentMonth = new Date().toISOString().slice(0, 7);
  return month < currentMonth;
}

export async function loadEvolutionSeries(
  granularity: EvolutionGranularity,
  month: string | null
): Promise<EvolutionSeries> {
  const [version, meta] = await Promise.all([getRollupVersion(), loadEvolutionMeta()]);
  const normalizedMonth = granularity === 'day' && isValidMonthKey(month) ? month : null;
  const ttl = isClosedMonth(normalizedMonth) ? CLOSED_MONTH_TTL_SECONDS : OPEN_SERIES_TTL_SECONDS;
  const cacheKey = `evolution:series:${granularity}:${normalizedMonth ?? 'all'}:${version}`;

  return withCache(cacheKey, ttl, async () => {
    const { start, endExclusive } = resolveWindow(granularity, normalizedMonth, meta);
    const [historicalRows, liveRows] = await Promise.all([
      getEvolutionDailyRows(start, endExclusive),
      getEvolutionLiveStationRows(),
    ]);

    const startKey = start.toISOString().slice(0, 10);
    const endKey = endExclusive.toISOString().slice(0, 10);
    const inWindowLiveRows = liveRows.filter(
      (row) => row.day >= startKey && row.day < endKey
    );

    const known = new Set(historicalRows.map((row) => `${row.stationId}:${row.day}`));
    const rows = [
      ...historicalRows,
      ...inWindowLiveRows.filter((row) => !known.has(`${row.stationId}:${row.day}`)),
    ];

    return buildEvolutionSeries({
      stations: meta.stations,
      rows,
      granularity,
      month: normalizedMonth,
      generatedAt: new Date().toISOString(),
    });
  });
}
