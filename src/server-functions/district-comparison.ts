import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import {
  buildDistrictComparison,
  DISTRICT_COMPARISON_DAILY_DAYS,
  DISTRICT_COMPARISON_HOURLY_DAYS,
  resolveDistrictComparisonPair,
  type DistrictComparisonModel,
  type DistrictComparisonRankingPeriod,
  type DistrictStationAssignment,
} from '@/lib/district-comparison';
import { fetchCachedStationDailyDemand, fetchCachedStationHourlyProfiles } from '@/lib/analytics-series';
import { fetchRankingsLite, fetchStations } from '@/lib/api';
import { combineDataStates, type DataState } from '@/lib/data-state';
import { buildStationDistrictMap } from '@/lib/districts';
import { fetchDistrictCollection } from '@/lib/districts.server';
import { getDistrictSeoRows } from '@/lib/seo-districts';
import { inputValidator } from '@/server-functions/input-validator';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/i18n/locales';

const DistrictComparisonInputSchema = z.object({
  a: z.string().trim().min(1).max(96),
  b: z.string().trim().min(1).max(96),
  locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
});

export type DistrictComparisonPageData = {
  comparison: DistrictComparisonModel;
  dataState: DataState;
};

function getRankingPeriod(
  response: Awaited<ReturnType<typeof fetchRankingsLite>> | null,
): DistrictComparisonRankingPeriod | null {
  const row = response?.rankings[0];
  if (!row) {
    return null;
  }

  return {
    start: row.windowStart ?? null,
    end: row.windowEnd ?? null,
  };
}

export const getDistrictComparisonPageData = createServerFn({ method: 'GET' })
  .validator(inputValidator(DistrictComparisonInputSchema))
  .handler(async ({ data }: { data: { a: string; b: string; locale: Locale } }): Promise<DistrictComparisonPageData> => {
    const pair = resolveDistrictComparisonPair(data.a, data.b);
    if (!pair) {
      throw notFound();
    }

    const nowIso = new Date().toISOString();
    const [
      rows,
      stationsResponse,
      districtCollection,
      hourlyProfiles,
      dailyDemand,
      rankingResponse,
    ] = await Promise.all([
      getDistrictSeoRows().catch(() => []),
      fetchStations().catch(() => ({
        stations: [],
        generatedAt: nowIso,
        dataState: 'error' as const,
      })),
      fetchDistrictCollection().catch(() => null),
      fetchCachedStationHourlyProfiles(DISTRICT_COMPARISON_HOURLY_DAYS).catch(() => []),
      fetchCachedStationDailyDemand(DISTRICT_COMPARISON_DAILY_DAYS).catch(() => []),
      fetchRankingsLite('turnover', 1).catch(() => null),
    ]);

    const districtSlugByName = new Map(rows.map((row) => [row.name, row.slug]));
    const stationDistrictNames = districtCollection
      ? buildStationDistrictMap(
          stationsResponse.stations.map((station) => ({
            id: station.id,
            lat: station.lat,
            lon: station.lon,
          })),
          districtCollection,
        )
      : new Map<string, string>();
    const stationDistricts: DistrictStationAssignment[] = [];
    for (const [stationId, districtName] of stationDistrictNames) {
      const districtSlug = districtSlugByName.get(districtName);
      if (districtSlug) {
        stationDistricts.push({ stationId, districtSlug });
      }
    }

    const rankingDataAvailable = (rankingResponse?.rankings.length ?? 0) > 0;
    const rankingPeriod = getRankingPeriod(rankingResponse);
    const comparison = buildDistrictComparison({
      leftSlug: pair.left,
      rightSlug: pair.right,
      rows,
      stationDistricts,
      hourlyProfiles,
      dailyDemand,
      rankingPeriod,
      rankingDataAvailable,
      generatedAt: stationsResponse.generatedAt ?? nowIso,
      hourlyDays: DISTRICT_COMPARISON_HOURLY_DAYS,
      dailyDays: DISTRICT_COMPARISON_DAILY_DAYS,
      locale: data.locale ?? DEFAULT_LOCALE,
    });

    if (!comparison) {
      throw notFound();
    }

    const dataState = combineDataStates([
      stationsResponse.dataState,
      rankingDataAvailable ? 'ok' : 'no_coverage',
      hourlyProfiles.length > 0 ? 'ok' : 'no_coverage',
      dailyDemand.length > 0 ? 'ok' : 'no_coverage',
      comparison.left.indicators.hourlySampleCount > 0 &&
      comparison.right.indicators.hourlySampleCount > 0
        ? 'ok'
        : 'no_coverage',
      comparison.left.indicators.dailyStationDays > 0 &&
      comparison.right.indicators.dailyStationDays > 0
        ? 'ok'
        : 'no_coverage',
    ]);

    return { comparison, dataState };
  });
