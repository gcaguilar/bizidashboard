import { fetchCachedStationHourlyProfiles } from '@/lib/analytics-series';
import { fetchRankingsLite, fetchStations } from '@/lib/api';
import { withCache } from '@/lib/cache/cache';
import { CacheTTL } from '@/lib/cache/config';
import { getRollupVersion } from '@/lib/cache/rollup-version';
import { combineDataStates } from '@/lib/data-state';
import { buildStationDistrictMap } from '@/lib/districts';
import { fetchDistrictCollection } from '@/lib/districts.server';
import {
  buildDistrictOverviewData,
  DISTRICT_OVERVIEW_HOURLY_DAYS,
  type DistrictOverviewData,
  type DistrictOverviewRankingPeriod,
} from '@/lib/home-district-overview';
import { getDistrictSeoSnapshot } from '@/lib/seo-districts';
import type { DistrictStationAssignment } from '@/lib/district-comparison';

function getRankingPeriod(
  response: Awaited<ReturnType<typeof fetchRankingsLite>> | null,
): DistrictOverviewRankingPeriod | null {
  const row = response?.rankings[0];
  if (!row) return null;
  return {
    start: row.windowStart ?? null,
    end: row.windowEnd ?? null,
  };
}

async function loadDistrictOverviewAggregates(): Promise<DistrictOverviewData> {
  const nowIso = new Date().toISOString();
  // One parallel batch of existing cached aggregates: no per-district queries.
  const [snapshot, stationsResponse, districtCollection, hourlyProfiles, rankingResponse] =
    await Promise.all([
      getDistrictSeoSnapshot(),
      fetchStations().catch(() => null),
      fetchDistrictCollection().catch(() => null),
      fetchCachedStationHourlyProfiles(DISTRICT_OVERVIEW_HOURLY_DAYS).catch(() => []),
      fetchRankingsLite('turnover', 1).catch(() => null),
    ]);

  const districtSlugByName = new Map(snapshot.rows.map((row) => [row.name, row.slug]));
  const stationDistricts: DistrictStationAssignment[] = [];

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
      if (districtSlug) {
        stationDistricts.push({ stationId, districtSlug });
      }
    }
  }

  const rankingDataAvailable = (rankingResponse?.rankings.length ?? 0) > 0;
  const dataState = combineDataStates([
    snapshot.dataState,
    hourlyProfiles.length > 0 ? 'ok' : 'no_coverage',
  ]);

  return buildDistrictOverviewData({
    rows: snapshot.rows,
    stationDistricts,
    hourlyProfiles,
    rankingPeriod: getRankingPeriod(rankingResponse),
    rankingDataAvailable,
    generatedAt: snapshot.generatedAt ?? nowIso,
    recordedAt: snapshot.recordedAt,
    dataState,
    nowIso,
  });
}

/**
 * Cached independent loader for the home districts ranking. Reuses the existing
 * cached aggregates (district snapshot, 30-day hourly profiles and the latest
 * ranking window) instead of issuing new heavy per-district queries.
 */
export async function loadDistrictOverviewData(): Promise<DistrictOverviewData> {
  const version = await getRollupVersion();
  return withCache(
    `home:district-overview:v1:rollup=${version}`,
    CacheTTL.ANALYTICS,
    loadDistrictOverviewAggregates,
  );
}
