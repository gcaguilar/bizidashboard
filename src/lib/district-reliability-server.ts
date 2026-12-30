import { prisma } from '@/lib/db';
import { fetchCachedStationDailyDemand, fetchCachedStationHourlyProfiles } from '@/lib/analytics-series';
import { fetchRankingsLite, fetchStations } from '@/lib/api';
import { withCache } from '@/lib/cache/cache';
import { getRollupVersion, ROLLUP_SERIES_TTL_SECONDS } from '@/lib/cache/rollup-version';
import { combineDataStates } from '@/lib/data-state';
import {
  buildDistrictProfile,
  DISTRICT_MONTHLY_EVOLUTION_MONTHS,
  type DistrictCriticalEpisodeInput,
  type DistrictMonthlyDemandInput,
  type DistrictProfileModel,
} from '@/lib/district-reliability';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  DISTRICT_COMPARISON_DAILY_DAYS,
  DISTRICT_COMPARISON_HOURLY_DAYS,
  type DistrictComparisonRankingPeriod,
} from '@/lib/district-comparison';
import { buildStationDistrictMap } from '@/lib/districts';
import { fetchDistrictCollection } from '@/lib/districts.server';
import {
  getLatestDistrictRecordedAt,
  resolveDistrictSnapshotDataState,
  type DistrictSeoRow,
} from '@/lib/seo-districts';

function finiteNumber(value: unknown, fallback = 0): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

/**
 * Episodios críticos de un solo periodo, agrupados por estación y tipo
 * (`empty` / `full`) en una única consulta agregada sobre
 * `StationCriticalEpisode`. Evita el N+1 y no cae a escanear `StationStatus`.
 * El resultado se cachea con la versión de rollups.
 */
export async function fetchCachedDistrictCriticalEpisodes(
  days = DISTRICT_COMPARISON_HOURLY_DAYS,
): Promise<Record<string, DistrictCriticalEpisodeInput>> {
  const safeDays = Math.max(1, Math.min(90, Math.floor(days)));
  const version = await getRollupVersion();
  return withCache(
    `district-reliability:critical-episodes:days=${safeDays}:rollup=${version}`,
    ROLLUP_SERIES_TTL_SECONDS,
    async () => {
      const rows = await prisma.$queryRaw<
        Array<{
          stationId: unknown;
          kind: unknown;
          episodeCount: unknown;
          avgDurationMinutes: unknown;
          maxDurationMinutes: unknown;
        }>
      >`
        SELECT
          "stationId",
          "kind",
          COUNT(*)::int AS "episodeCount",
          COALESCE(AVG("durationMinutes"), 0) AS "avgDurationMinutes",
          COALESCE(MAX("durationMinutes"), 0) AS "maxDurationMinutes"
        FROM "StationCriticalEpisode"
        WHERE "startedAt" >= NOW() - INTERVAL '1 day' * ${safeDays}
        GROUP BY "stationId", "kind"
      `;
      const map: Record<string, DistrictCriticalEpisodeInput> = {};
      for (const row of rows) {
        const stationId = String(row.stationId);
        const kind = String(row.kind);
        if (kind !== 'empty' && kind !== 'full') continue;
        const count = Math.max(0, Math.trunc(finiteNumber(row.episodeCount)));
        if (count <= 0) continue;
        const avg = finiteNumber(row.avgDurationMinutes);
        const max = finiteNumber(row.maxDurationMinutes, avg);
        const current =
          map[stationId] ?? {
            stationId,
            avgEmptyEpisodeMinutes: 0,
            avgFullEpisodeMinutes: 0,
            maxEmptyEpisodeMinutes: 0,
            maxFullEpisodeMinutes: 0,
            episodeCount: 0,
            emptyEpisodeCount: 0,
            fullEpisodeCount: 0,
          };
        if (kind === 'empty') {
          current.avgEmptyEpisodeMinutes = avg;
          current.maxEmptyEpisodeMinutes = max;
          current.emptyEpisodeCount = count;
        } else {
          current.avgFullEpisodeMinutes = avg;
          current.maxFullEpisodeMinutes = max;
          current.fullEpisodeCount = count;
        }
        current.episodeCount =
          (current.emptyEpisodeCount ?? 0) + (current.fullEpisodeCount ?? 0);
        map[stationId] = current;
      }
      return map;
    },
  );
}

/**
 * Serie mensual de demanda y ocupación por estación desde `DailyStationStat`.
 * Una única consulta agregada y acotada a 12 meses como máximo, cacheada con
 * la versión de rollups. El modelo filtra después las estaciones asignadas a
 * cada barrio, de modo que la misma entrada alimenta la mediana de todos.
 */
export async function fetchCachedDistrictMonthlyDemand(
  months = DISTRICT_MONTHLY_EVOLUTION_MONTHS,
): Promise<DistrictMonthlyDemandInput[]> {
  const safeMonths = Math.max(
    1,
    Math.min(DISTRICT_MONTHLY_EVOLUTION_MONTHS, Math.floor(months)),
  );
  const version = await getRollupVersion();
  return withCache(
    `district-reliability:monthly-demand:months=${safeMonths}:rollup=${version}`,
    ROLLUP_SERIES_TTL_SECONDS,
    async () => {
      const rows = await prisma.$queryRaw<
        Array<{
          stationId: unknown;
          monthKey: unknown;
          demandScore: unknown;
          avgOccupancy: unknown;
          sampleCount: unknown;
          observedDays: unknown;
        }>
      >`
        SELECT
          "stationId",
          TO_CHAR("bucketDate", 'YYYY-MM') AS "monthKey",
          COALESCE(
            SUM(("bikesMax" - "bikesMin") + ("anchorsMax" - "anchorsMin")),
            0
          ) AS "demandScore",
          COALESCE(
            SUM("occupancyAvg" * "sampleCount") / NULLIF(SUM("sampleCount"), 0),
            AVG("occupancyAvg"),
            0
          ) AS "avgOccupancy",
          COALESCE(SUM("sampleCount"), 0)::int AS "sampleCount",
          COUNT(DISTINCT "bucketDate")::int AS "observedDays"
        FROM "DailyStationStat"
        WHERE "bucketDate" >= DATE_TRUNC('month', CURRENT_DATE::timestamp) - INTERVAL '1 month' * (${safeMonths} - 1)
          AND "bucketDate" < DATE_TRUNC('month', CURRENT_DATE::timestamp) + INTERVAL '1 month'
        GROUP BY "stationId", TO_CHAR("bucketDate", 'YYYY-MM')
        ORDER BY "monthKey" ASC, "stationId" ASC
      `;
      return rows.map((row) => ({
        stationId: String(row.stationId),
        monthKey: String(row.monthKey),
        demandScore: finiteNumber(row.demandScore),
        avgOccupancy: finiteNumber(row.avgOccupancy),
        sampleCount: Math.max(0, Math.trunc(finiteNumber(row.sampleCount))),
        observedDays: Math.max(0, Math.trunc(finiteNumber(row.observedDays))),
      }));
    },
  );
}

function getRankingPeriod(
  response: Awaited<ReturnType<typeof fetchRankingsLite>> | null,
): DistrictComparisonRankingPeriod | null {
  const row = response?.rankings[0];
  if (!row) return null;
  return {
    start: row.windowStart ?? null,
    end: row.windowEnd ?? null,
  };
}

export type LoadDistrictProfileAnalyticsInput = {
  rows: readonly DistrictSeoRow[];
  districtSlug: string;
  nowIso?: string;
  locale?: Locale;
};

export async function loadDistrictProfileAnalytics(
  input: LoadDistrictProfileAnalyticsInput,
): Promise<DistrictProfileModel | null> {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const [
    stationsResponse,
    districtCollection,
    hourlyProfiles,
    dailyDemand,
    rankingResponse,
    criticalEpisodesResult,
    monthlyDemandResult,
  ] = await Promise.all([
    fetchStations().catch(() => null),
    fetchDistrictCollection().catch(() => null),
    fetchCachedStationHourlyProfiles(DISTRICT_COMPARISON_HOURLY_DAYS).catch(() => []),
    fetchCachedStationDailyDemand(DISTRICT_COMPARISON_DAILY_DAYS).catch(() => []),
    fetchRankingsLite('turnover', 1).catch(() => null),
    fetchCachedDistrictCriticalEpisodes(DISTRICT_COMPARISON_HOURLY_DAYS)
      .then((data) => ({ available: true, data }))
      .catch(() => ({ available: false, data: {} as Record<string, DistrictCriticalEpisodeInput> })),
    fetchCachedDistrictMonthlyDemand(DISTRICT_MONTHLY_EVOLUTION_MONTHS)
      .then((data) => ({ available: true, data }))
      .catch(() => ({ available: false, data: [] as DistrictMonthlyDemandInput[] })),
  ]);

  const stations = stationsResponse?.stations ?? [];
  const recordedAt = getLatestDistrictRecordedAt(stations);
  const nowMs = Number.isFinite(Date.parse(nowIso)) ? Date.parse(nowIso) : Date.now();
  const rankingState = rankingResponse ? rankingResponse.dataState : 'no_coverage';
  const snapshotState = resolveDistrictSnapshotDataState({
    failed: stationsResponse === null,
    responseState: stationsResponse?.dataState ?? null,
    stations,
    rankingStates: [rankingState],
    hasDistrictCollection: districtCollection !== null,
    nowMs,
  });
  const dataState = combineDataStates([
    snapshotState,
    hourlyProfiles.length > 0 ? 'ok' : 'no_coverage',
    dailyDemand.length > 0 ? 'ok' : 'no_coverage',
    criticalEpisodesResult.available ? 'ok' : 'no_coverage',
    monthlyDemandResult.available && monthlyDemandResult.data.length > 0
      ? 'ok'
      : 'no_coverage',
  ]);

  const districtSlugByName = new Map(input.rows.map((row) => [row.name, row.slug]));
  const stationDistricts: Array<{ stationId: string; districtSlug: string }> = [];
  if (stationsResponse && districtCollection) {
    const stationDistrictNames = buildStationDistrictMap(
      stationsResponse.stations.map((station) => ({
        id: station.id,
        lat: station.lat,
        lon: station.lon,
      })),
      districtCollection,
    );
    for (const [stationId, districtName] of stationDistrictNames) {
      const districtSlug = districtSlugByName.get(districtName);
      if (districtSlug) stationDistricts.push({ stationId, districtSlug });
    }
  }

  const rankingDataAvailable = (rankingResponse?.rankings.length ?? 0) > 0;
  return buildDistrictProfile({
    districtSlug: input.districtSlug,
    rows: input.rows,
    stationDistricts,
    hourlyProfiles,
    dailyDemand,
    monthlyDemand: monthlyDemandResult.data,
    monthlyDemandAvailable: monthlyDemandResult.available,
    monthlyWindowMonths: DISTRICT_MONTHLY_EVOLUTION_MONTHS,
    criticalEpisodes: criticalEpisodesResult.data,
    criticalEpisodesAvailable: criticalEpisodesResult.available,
    rankingPeriod: getRankingPeriod(rankingResponse),
    rankingDataAvailable,
    generatedAt: stationsResponse?.generatedAt ?? null,
    recordedAt,
    dataState,
    nowIso,
    hourlyDays: DISTRICT_COMPARISON_HOURLY_DAYS,
    dailyDays: DISTRICT_COMPARISON_DAILY_DAYS,
    locale: input.locale ?? DEFAULT_LOCALE,
  });
}
