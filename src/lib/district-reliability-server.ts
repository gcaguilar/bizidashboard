import { getCriticalEpisodes } from '@/analytics/queries/rebalancing';
import { fetchCachedStationDailyDemand, fetchCachedStationHourlyProfiles } from '@/lib/analytics-series';
import { fetchRankingsLite, fetchStations } from '@/lib/api';
import { withCache } from '@/lib/cache/cache';
import { getRollupVersion, ROLLUP_SERIES_TTL_SECONDS } from '@/lib/cache/rollup-version';
import { combineDataStates } from '@/lib/data-state';
import {
  buildDistrictProfile,
  type DistrictCriticalEpisodeInput,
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

/**
 * Agregado de episodios críticos reutilizado por la ficha de barrio. Se lee
 * una sola vez para toda la red (no por estación) y se cachea con la misma
 * versión de rollups que el resto de series históricas.
 */
export async function fetchCachedDistrictCriticalEpisodes(
  days = DISTRICT_COMPARISON_HOURLY_DAYS,
): Promise<Record<string, DistrictCriticalEpisodeInput>> {
  const safeDays = Math.max(1, Math.min(90, Math.floor(days)));
  const version = await getRollupVersion();
  return withCache(
    `district-reliability:critical-episodes:days=${safeDays}:rollup=${version}`,
    ROLLUP_SERIES_TTL_SECONDS,
    () => getCriticalEpisodes(safeDays),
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
  ] = await Promise.all([
    fetchStations().catch(() => null),
    fetchDistrictCollection().catch(() => null),
    fetchCachedStationHourlyProfiles(DISTRICT_COMPARISON_HOURLY_DAYS).catch(() => []),
    fetchCachedStationDailyDemand(DISTRICT_COMPARISON_DAILY_DAYS).catch(() => []),
    fetchRankingsLite('turnover', 1).catch(() => null),
    fetchCachedDistrictCriticalEpisodes(DISTRICT_COMPARISON_HOURLY_DAYS)
      .then((data) => ({ available: true, data }))
      .catch(() => ({ available: false, data: {} as Record<string, DistrictCriticalEpisodeInput> })),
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
