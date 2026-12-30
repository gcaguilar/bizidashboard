import type { ServiceCalendarConfig } from '@/lib/instance-config';
import { getInstanceConfig, getInstanceTimezone } from '@/lib/instance-config';
import {
  getMonthBounds,
  isValidMonthKey,
  monthDayCount,
  previousMonthKey,
  REPORT_MONTHS_WINDOW,
} from '@/lib/months';
import { slugifyDistrictName } from '@/lib/seo-districts';
import { dayKeyInTimeZone, lastDayOfMonth } from './math';
import { normalizeDailyRows } from './rules/context';
import type {
  InsightDailyRow,
  InsightEpisodeSummary,
  InsightHourlyRow,
  InsightHourlySignalRow,
  InsightMonthlyRow,
  InsightStation,
  InsightStationDailyRow,
  InsightStationMetric,
  InsightsDataset,
} from './types';

export type InsightsDatasetInput = {
  monthKey: string;
  nowIso: string;
  cityId?: string;
  /** Zona horaria IANA para resolver el mes local por defecto. */
  timeZone?: string;
};

export type InsightsDatasetLoader = (input: InsightsDatasetInput) => Promise<InsightsDataset>;

export type InsightsSourceLoaders = {
  loadStations(): Promise<InsightStation[]>;
  loadDailySystem(range: { fromDay: string; toDay: string }): Promise<InsightDailyRow[]>;
  loadMonthDaily(monthKey: string): Promise<InsightDailyRow[]>;
  loadDailyStations(monthKeys: string[]): Promise<InsightStationDailyRow[]>;
  loadHourlyProfile(monthKey: string): Promise<InsightHourlyRow[]>;
  loadHourlySignals(monthKey: string): Promise<InsightHourlySignalRow[]>;
  loadStationMetrics(monthKey: string): Promise<InsightStationMetric[]>;
  loadEpisodes(monthKey: string): Promise<InsightEpisodeSummary[]>;
  loadMonthlySeries(): Promise<InsightMonthlyRow[]>;
  loadServiceCalendar(): Promise<ServiceCalendarConfig | undefined>;
};

function resolveInsightsTimeZone(): string {
  try {
    return getInstanceTimezone();
  } catch {
    return 'Europe/Madrid';
  }
}

export function defaultInsightsMonthKey(
  nowIso: string = new Date().toISOString(),
  timeZone: string = resolveInsightsTimeZone()
): string {
  // El mes recién cerrado se decide con el calendario local de la instancia:
  // un instante UTC del último día del mes ya puede pertenecer al mes siguiente
  // en Europe/Madrid y no debe devolver un mes de referencia equivocado.
  const localDay = dayKeyInTimeZone(nowIso, timeZone);
  const currentMonth = localDay ? localDay.slice(0, 7) : nowIso.slice(0, 7);
  if (!isValidMonthKey(currentMonth)) return currentMonth;
  return previousMonthKey(currentMonth) ?? currentMonth;
}

export function createEmptyInsightsDataset(input: {
  cityId: string;
  targetMonthKey: string;
  nowIso?: string;
  degraded?: boolean;
}): InsightsDataset {
  return {
    cityId: input.cityId,
    targetMonthKey: input.targetMonthKey,
    nowIso: input.nowIso,
    stations: [],
    dailySystem: [],
    monthDaily: {},
    dailyStations: [],
    hourlyProfileCurrent: [],
    hourlyProfileReference: null,
    hourlySignalsCurrent: [],
    hourlySignalsReference: null,
    stationMetricsCurrent: [],
    stationMetricsReference: null,
    episodesCurrent: [],
    monthlySeries: [],
    ...(input.degraded ? { degraded: true } : {}),
  };
}

function resolveCityIdFromEnv(): string {
  try {
    return getInstanceConfig().id;
  } catch {
    return process.env.CITY?.trim() || 'default';
  }
}

function monthStartMonthsBack(monthKey: string, monthsBack: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return `${monthKey}-01`;
  const date = new Date(Date.UTC(year, month - 1 - monthsBack, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-01`;
}

async function settle<T>(
  promise: Promise<T>,
  fallback: T
): Promise<{ value: T; failed: boolean }> {
  try {
    const value = await promise;
    return { value, failed: false };
  } catch {
    return { value: fallback, failed: true };
  }
}

/**
 * Construye el dataset a partir de un puerto inyectable. Cada fuente degrada a
 * vacío por separado y marca `degraded` para que el catálogo no quede cacheado
 * como si los datos fueran completos.
 */
export async function loadInsightsDatasetFromSource(
  source: InsightsSourceLoaders,
  input: InsightsDatasetInput
): Promise<InsightsDataset> {
  const targetMonthKey = isValidMonthKey(input.monthKey)
    ? input.monthKey
    : defaultInsightsMonthKey(input.nowIso, input.timeZone);
  const referenceMonthKey = previousMonthKey(targetMonthKey);
  const cityId = input.cityId?.trim() || resolveCityIdFromEnv();
  const toDay = lastDayOfMonth(targetMonthKey) ?? `${targetMonthKey}-01`;
  const fromDay = monthStartMonthsBack(targetMonthKey, REPORT_MONTHS_WINDOW - 1);
  const monthKeys = referenceMonthKey
    ? [referenceMonthKey, targetMonthKey]
    : [targetMonthKey];

  const [
    stations,
    dailySystem,
    targetDaily,
    referenceDaily,
    dailyStations,
    hourlyProfileCurrent,
    hourlyProfileReference,
    hourlySignalsCurrent,
    hourlySignalsReference,
    stationMetricsCurrent,
    stationMetricsReference,
    episodesCurrent,
    monthlySeries,
    serviceCalendar,
  ] = await Promise.all([
    settle(source.loadStations(), []),
    settle(source.loadDailySystem({ fromDay, toDay }), []),
    settle(source.loadMonthDaily(targetMonthKey), []),
    referenceMonthKey
      ? settle(source.loadMonthDaily(referenceMonthKey), [])
      : Promise.resolve({ value: [], failed: false }),
    settle(source.loadDailyStations(monthKeys), []),
    settle(source.loadHourlyProfile(targetMonthKey), []),
    referenceMonthKey
      ? settle(source.loadHourlyProfile(referenceMonthKey), [])
      : Promise.resolve({ value: [], failed: false }),
    settle(source.loadHourlySignals(targetMonthKey), []),
    referenceMonthKey
      ? settle(source.loadHourlySignals(referenceMonthKey), [])
      : Promise.resolve({ value: [], failed: false }),
    settle(source.loadStationMetrics(targetMonthKey), []),
    referenceMonthKey
      ? settle(source.loadStationMetrics(referenceMonthKey), [])
      : Promise.resolve({ value: [], failed: false }),
    settle(source.loadEpisodes(targetMonthKey), []),
    settle(source.loadMonthlySeries(), []),
    settle(source.loadServiceCalendar(), undefined),
  ]);

  const failed = [
    stations,
    dailySystem,
    targetDaily,
    referenceDaily,
    dailyStations,
    hourlyProfileCurrent,
    hourlyProfileReference,
    hourlySignalsCurrent,
    hourlySignalsReference,
    stationMetricsCurrent,
    stationMetricsReference,
    episodesCurrent,
    monthlySeries,
    serviceCalendar,
  ].some((result) => result.failed);

  const mergeMonthDaily = (
    monthKey: string,
    hourlyRows: InsightDailyRow[]
  ): InsightDailyRow[] => {
    const fallbackRows = dailySystem.value.filter((row) =>
      row.day.startsWith(`${monthKey}-`)
    );
    return normalizeDailyRows([...hourlyRows, ...fallbackRows]);
  };

  return {
    cityId,
    targetMonthKey,
    nowIso: input.nowIso,
    stations: stations.value,
    dailySystem: dailySystem.value,
    monthDaily: {
      [targetMonthKey]: mergeMonthDaily(targetMonthKey, targetDaily.value),
      ...(referenceMonthKey
        ? { [referenceMonthKey]: mergeMonthDaily(referenceMonthKey, referenceDaily.value) }
        : {}),
    },
    dailyStations: dailyStations.value,
    hourlyProfileCurrent: hourlyProfileCurrent.value,
    hourlyProfileReference:
      hourlyProfileReference.value.length > 0 ? hourlyProfileReference.value : null,
    hourlySignalsCurrent: hourlySignalsCurrent.value,
    hourlySignalsReference:
      hourlySignalsReference.value.length > 0 ? hourlySignalsReference.value : null,
    stationMetricsCurrent: stationMetricsCurrent.value,
    stationMetricsReference:
      stationMetricsReference.value.length > 0 ? stationMetricsReference.value : null,
    episodesCurrent: episodesCurrent.value,
    monthlySeries: monthlySeries.value,
    ...(serviceCalendar.value ? { serviceCalendar: serviceCalendar.value } : {}),
    ...(failed ? { degraded: true } : {}),
  };
}

// ── Adaptador vivo ────────────────────────────────────────────────────────

function normalizeStationMetrics(
  rows: Array<{
    stationId: string;
    demandScore: number;
    avgOccupancy: number;
    emptyHours: number;
    fullHours: number;
    totalHours: number;
    activeDays: number;
  }>
): InsightStationMetric[] {
  return rows.map((row) => ({
    stationId: row.stationId,
    demandScore: Number(row.demandScore ?? 0),
    avgOccupancy: Number(row.avgOccupancy ?? 0),
    emptyHours: Number(row.emptyHours ?? 0),
    fullHours: Number(row.fullHours ?? 0),
    totalHours: Number(row.totalHours ?? 0),
    activeDays: Number(row.activeDays ?? 0),
  }));
}

function aggregateHourlySignals(
  rows: Array<{
    stationId: string;
    hour: number;
    departures: number;
    arrivals: number;
    sampleCount: number;
  }>
): InsightHourlySignalRow[] {
  const byHour = new Map<number, InsightHourlySignalRow>();
  for (const row of rows) {
    if (!Number.isInteger(row.hour) || row.hour < 0 || row.hour > 23) continue;
    const current = byHour.get(row.hour) ?? {
      hour: row.hour,
      departures: 0,
      arrivals: 0,
      sampleCount: 0,
    };
    current.departures += Number(row.departures ?? 0);
    current.arrivals += Number(row.arrivals ?? 0);
    current.sampleCount += Number(row.sampleCount ?? 0);
    byHour.set(row.hour, current);
  }
  return Array.from(byHour.values()).sort((left, right) => left.hour - right.hour);
}

/**
 * Fuente de producción: lee agregados y tablas derivadas (DailySystemStat,
 * DailyStationStat, HourlyStationStat vía consultas existentes,
 * StationCriticalEpisode y series cacheadas). Nunca consulta StationStatus en
 * crudo ni hace N+1 por estación.
 */
export function createLiveInsightsSource(): InsightsSourceLoaders {
  return {
    async loadStations(): Promise<InsightStation[]> {
      const { prisma } = await import('@/lib/db');
      const stations = await prisma.station.findMany({
        select: { id: true, name: true, isActive: true, lat: true, lon: true },
        orderBy: { name: 'asc' },
      });
      let districtByStation = new Map<string, string>();
      try {
        const [{ fetchDistrictCollection }, { buildStationDistrictMap }] = await Promise.all([
          import('@/lib/districts.server'),
          import('@/lib/districts'),
        ]);
        const collection = await fetchDistrictCollection();
        if (collection) {
          districtByStation = buildStationDistrictMap(
            stations.map((station) => ({
              id: station.id,
              lat: station.lat,
              lon: station.lon,
            })),
            collection
          );
        }
      } catch {
        // Sin GeoJSON de barrios seguimos devolviendo estaciones; las reglas
        // que necesitan barrio simplemente no generan candidatos de barrio.
      }
      return stations.map((station) => {
        const districtName = districtByStation.get(station.id) ?? null;
        return {
          id: station.id,
          name: station.name,
          isActive: station.isActive,
          ...(districtName
            ? {
                districtName,
                districtSlug: slugifyDistrictName(districtName),
              }
            : {}),
        };
      });
    },

    async loadDailySystem({ fromDay, toDay }): Promise<InsightDailyRow[]> {
      const { prisma } = await import('@/lib/db');
      const rows = await prisma.dailySystemStat.findMany({
        where: {
          day: {
            gte: new Date(`${fromDay}T00:00:00.000Z`),
            lte: new Date(`${toDay}T00:00:00.000Z`),
          },
        },
        orderBy: { day: 'asc' },
        select: {
          day: true,
          demandScore: true,
          avgOccupancy: true,
          balanceIndex: true,
          sampleCount: true,
        },
      });
      return rows.map((row) => ({
        day: row.day.toISOString().slice(0, 10),
        demandScore: Number(row.demandScore),
        avgOccupancy: Number(row.avgOccupancy),
        balanceIndex: Number(row.balanceIndex),
        sampleCount: Number(row.sampleCount),
      }));
    },

    async loadMonthDaily(monthKey): Promise<InsightDailyRow[]> {
      const { fetchCachedDailyDemandCurve } = await import('@/lib/analytics-series');
      const rows = await fetchCachedDailyDemandCurve(monthDayCount(monthKey), monthKey);
      return rows.map((row) => ({
        day: String(row.day),
        demandScore: Number(row.demandScore),
        avgOccupancy: Number(row.avgOccupancy),
        sampleCount: Number(row.sampleCount),
      }));
    },

    async loadDailyStations(monthKeys): Promise<InsightStationDailyRow[]> {
      if (monthKeys.length === 0) return [];
      const { prisma } = await import('@/lib/db');
      const sorted = [...monthKeys].filter(isValidMonthKey).sort((a, b) => a.localeCompare(b));
      if (sorted.length === 0) return [];
      const start = getMonthBounds(sorted[0]!).start;
      const end = getMonthBounds(sorted[sorted.length - 1]!).endExclusive;
      const rows = await prisma.dailyStationStat.findMany({
        where: {
          bucketDate: {
            gte: new Date(start),
            lt: new Date(end),
          },
          sampleCount: { gt: 0 },
        },
        orderBy: [{ bucketDate: 'asc' }, { stationId: 'asc' }],
        select: {
          stationId: true,
          bucketDate: true,
          bikesMin: true,
          bikesMax: true,
          anchorsMin: true,
          anchorsMax: true,
          occupancyAvg: true,
          sampleCount: true,
        },
      });
      return rows.map((row) => ({
        stationId: row.stationId,
        day: row.bucketDate.toISOString().slice(0, 10),
        demandScore:
          row.bikesMax - row.bikesMin + (row.anchorsMax - row.anchorsMin),
        avgOccupancy: Number(row.occupancyAvg),
        sampleCount: Number(row.sampleCount),
      }));
    },

    async loadHourlyProfile(monthKey): Promise<InsightHourlyRow[]> {
      const { fetchCachedSystemHourlyProfile } = await import('@/lib/analytics-series');
      const rows = await fetchCachedSystemHourlyProfile(monthDayCount(monthKey), monthKey);
      return rows.map((row) => ({
        hour: Number(row.hour),
        avgOccupancy: Number(row.avgOccupancy),
        avgBikesAvailable: Number(row.avgBikesAvailable),
        sampleCount: Number(row.sampleCount),
      }));
    },

    async loadHourlySignals(monthKey): Promise<InsightHourlySignalRow[]> {
      const { fetchCachedHourlyMobilitySignals } = await import('@/lib/analytics-series');
      const rows = await fetchCachedHourlyMobilitySignals(monthDayCount(monthKey), monthKey);
      return aggregateHourlySignals(rows);
    },

    async loadStationMetrics(monthKey): Promise<InsightStationMetric[]> {
      const { getMonthlyStationMetrics } = await import('@/analytics/queries/monthly-report');
      const rows = await getMonthlyStationMetrics(monthKey);
      return normalizeStationMetrics(rows);
    },

    async loadEpisodes(monthKey): Promise<InsightEpisodeSummary[]> {
      const { prisma } = await import('@/lib/db');
      const rows = await prisma.$queryRaw<
        Array<{
          stationId: string;
          avgEmptyEpisodeMinutes: unknown;
          avgFullEpisodeMinutes: unknown;
          maxEmptyEpisodeMinutes: unknown;
          maxFullEpisodeMinutes: unknown;
          episodeCount: unknown;
        }>
      >`
        SELECT
          "stationId",
          COALESCE(AVG("durationMinutes") FILTER (WHERE "kind" = 'empty'), 0) AS "avgEmptyEpisodeMinutes",
          COALESCE(AVG("durationMinutes") FILTER (WHERE "kind" = 'full'), 0) AS "avgFullEpisodeMinutes",
          COALESCE(MAX("durationMinutes") FILTER (WHERE "kind" = 'empty'), 0) AS "maxEmptyEpisodeMinutes",
          COALESCE(MAX("durationMinutes") FILTER (WHERE "kind" = 'full'), 0) AS "maxFullEpisodeMinutes",
          COUNT(*)::int AS "episodeCount"
        FROM "StationCriticalEpisode"
        WHERE "monthKey" = ${monthKey}
        GROUP BY "stationId";
      `;
      return rows.map((row) => ({
        stationId: String(row.stationId),
        avgEmptyEpisodeMinutes: Number(row.avgEmptyEpisodeMinutes ?? 0),
        avgFullEpisodeMinutes: Number(row.avgFullEpisodeMinutes ?? 0),
        maxEmptyEpisodeMinutes: Number(row.maxEmptyEpisodeMinutes ?? 0),
        maxFullEpisodeMinutes: Number(row.maxFullEpisodeMinutes ?? 0),
        episodeCount: Number(row.episodeCount ?? 0),
      }));
    },

    async loadMonthlySeries(): Promise<InsightMonthlyRow[]> {
      const { fetchCachedMonthlyDemandCurve } = await import('@/lib/analytics-series');
      const rows = await fetchCachedMonthlyDemandCurve(REPORT_MONTHS_WINDOW);
      return rows.map((row) => ({
        monthKey: String(row.monthKey),
        demandScore: Number(row.demandScore),
        avgOccupancy: Number(row.avgOccupancy),
        activeStations: Number(row.activeStations),
        sampleCount: Number(row.sampleCount),
      }));
    },

    loadServiceCalendar(): Promise<ServiceCalendarConfig | undefined> {
      try {
        return Promise.resolve(getInstanceConfig().serviceCalendar);
      } catch {
        return Promise.resolve(undefined);
      }
    },
  };
}

export async function loadInsightsDataset(
  input: InsightsDatasetInput
): Promise<InsightsDataset> {
  const cityId = input.cityId?.trim() || resolveCityIdFromEnv();
  const targetMonthKey = isValidMonthKey(input.monthKey)
    ? input.monthKey
    : defaultInsightsMonthKey(input.nowIso, input.timeZone);
  try {
    return await loadInsightsDatasetFromSource(createLiveInsightsSource(), {
      ...input,
      cityId,
      monthKey: targetMonthKey,
    });
  } catch {
    // Degradación total: el catálogo queda vacío y no se cachea como bueno.
    return createEmptyInsightsDataset({
      cityId,
      targetMonthKey,
      nowIso: input.nowIso,
      degraded: true,
    });
  }
}
