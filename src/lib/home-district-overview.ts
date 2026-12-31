import type { DataState } from '@/lib/data-state';
import {
  DISTRICT_COMPARISON_HOURLY_DAYS,
  DISTRICT_COMPARISON_PEAK_HOURS,
  type DistrictHourlyProfileInput,
  type DistrictStationAssignment,
} from '@/lib/district-comparison';
import type { DistrictSeoRow } from '@/lib/seo-districts';

/**
 * Lightweight home model for the districts ranking.
 *
 * It is built only from aggregates that already exist (district snapshot,
 * station-to-district assignment and 30-day hourly profiles) so the home can
 * lazy-load it independently without per-district queries or raw monthly scans.
 */
export const DISTRICT_OVERVIEW_HOURLY_DAYS = DISTRICT_COMPARISON_HOURLY_DAYS;
export const DISTRICT_OVERVIEW_RANKING_SIZE = 5;
export const DISTRICT_OVERVIEW_MIN_COVERAGE = 0.6;
export const DISTRICT_OVERVIEW_PROBLEM_THRESHOLD = 0.15;

export const DISTRICT_OVERVIEW_METRICS = ['availability', 'activity', 'problems'] as const;
export type DistrictOverviewMetric = (typeof DISTRICT_OVERVIEW_METRICS)[number];

export type DistrictOverviewHistoricalCoverage = {
  observedStations: number;
  totalStations: number;
  share: number | null;
};

export type DistrictOverviewHistoricalAvailability = {
  hourlyDays: number;
  hourlyStationCount: number;
  hourlySampleCount: number;
  coverage: DistrictOverviewHistoricalCoverage;
  bikeAvailabilityShare: number | null;
  anchorAvailabilityShare: number | null;
  /** Weighted station-hours with service (neither empty nor full). */
  availabilityShare: number | null;
  problemShare: number | null;
  emptyShare: number | null;
  fullShare: number | null;
  peakHourServiceShare: number | null;
};

export type DistrictOverviewProblem = {
  kind: 'empty' | 'full' | 'none' | 'unavailable';
  share: number | null;
  emptyShare: number | null;
  fullShare: number | null;
};

export type DistrictOverviewDistrict = {
  slug: string;
  name: string;
  stationCount: number;
  bikesAvailable: number;
  anchorsFree: number;
  capacity: number;
  occupancy: number | null;
  activityPerStation: number | null;
  activityPer100Anchors: number | null;
  availabilityRiskHoursPerStation: number | null;
  historical: DistrictOverviewHistoricalAvailability;
  problem: DistrictOverviewProblem;
};

export type DistrictOverviewPeriods = {
  snapshotAt: string | null;
  rankingStart: string | null;
  rankingEnd: string | null;
  hourlyDays: number;
};

export type DistrictOverviewData = {
  districts: DistrictOverviewDistrict[];
  generatedAt: string | null;
  recordedAt: string | null;
  dataState: DataState;
  periods: DistrictOverviewPeriods;
};

export type DistrictOverviewRankingPeriod = {
  start: string | null;
  end: string | null;
};

export type BuildDistrictOverviewInput = {
  rows: readonly DistrictSeoRow[];
  stationDistricts: readonly DistrictStationAssignment[];
  hourlyProfiles: readonly DistrictHourlyProfileInput[];
  rankingPeriod?: DistrictOverviewRankingPeriod | null;
  rankingDataAvailable?: boolean;
  generatedAt?: string | null;
  recordedAt?: string | null;
  dataState?: DataState;
  nowIso?: string;
};

export type DistrictOverviewRankingEntry = {
  district: DistrictOverviewDistrict;
  value: number;
  coverage: DistrictOverviewHistoricalCoverage;
};

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function toNonNegativeNumber(value: unknown): number {
  const numeric = toFiniteNumber(value);
  return numeric !== null && numeric > 0 ? numeric : 0;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function isPeakHour(hour: number): boolean {
  const normalized = ((Math.trunc(hour) % 24) + 24) % 24;
  return (DISTRICT_COMPARISON_PEAK_HOURS as readonly number[]).includes(normalized);
}

export function buildDistrictHistoricalAvailability(
  stationIds: ReadonlySet<string>,
  profiles: readonly DistrictHourlyProfileInput[],
  totalStations: number = stationIds.size,
): DistrictOverviewHistoricalAvailability {
  let totalSamples = 0;
  let emptyWeighted = 0;
  let fullWeighted = 0;
  let peakSamples = 0;
  let peakServiceWeighted = 0;
  const stations = new Set<string>();

  for (const row of profiles) {
    if (!stationIds.has(row.stationId)) continue;

    const samples = toFiniteNumber(row.sampleCount);
    if (samples === null || samples <= 0) continue;

    const emptyShare = toFiniteNumber(row.emptyShare);
    const fullShare = toFiniteNumber(row.fullShare);
    if (emptyShare === null && fullShare === null) continue;

    const hour = toFiniteNumber(row.hour);
    if (hour === null) continue;

    const empty = clamp01(emptyShare ?? 0);
    const full = clamp01(fullShare ?? 0);
    const unavailable = clamp01(empty + full);

    totalSamples += samples;
    emptyWeighted += empty * samples;
    fullWeighted += full * samples;
    stations.add(row.stationId);

    if (isPeakHour(hour)) {
      peakSamples += samples;
      peakServiceWeighted += (1 - unavailable) * samples;
    }
  }

  const safeTotal = Math.max(0, Math.trunc(totalStations));
  const observedStations = totalSamples > 0 ? stations.size : 0;
  const coverageShare =
    safeTotal > 0 && observedStations > 0
      ? clamp01(observedStations / safeTotal)
      : null;
  const coverage = {
    observedStations,
    totalStations: safeTotal,
    share: coverageShare,
  };

  if (totalSamples <= 0) {
    return {
      hourlyDays: DISTRICT_OVERVIEW_HOURLY_DAYS,
      hourlyStationCount: 0,
      hourlySampleCount: 0,
      coverage,
      bikeAvailabilityShare: null,
      anchorAvailabilityShare: null,
      availabilityShare: null,
      problemShare: null,
      emptyShare: null,
      fullShare: null,
      peakHourServiceShare: null,
    };
  }

  const emptyShare = clamp01(emptyWeighted / totalSamples);
  const fullShare = clamp01(fullWeighted / totalSamples);
  const problemShare = clamp01(emptyShare + fullShare);

  return {
    hourlyDays: DISTRICT_OVERVIEW_HOURLY_DAYS,
    hourlyStationCount: observedStations,
    hourlySampleCount: Math.round(totalSamples),
    coverage,
    bikeAvailabilityShare: clamp01(1 - emptyShare),
    anchorAvailabilityShare: clamp01(1 - fullShare),
    availabilityShare: clamp01(1 - problemShare),
    problemShare,
    emptyShare,
    fullShare,
    peakHourServiceShare: peakSamples > 0 ? clamp01(peakServiceWeighted / peakSamples) : null,
  };
}

export function buildDistrictOverviewProblem(
  historical: Pick<
    DistrictOverviewHistoricalAvailability,
    'emptyShare' | 'fullShare' | 'problemShare'
  >,
): DistrictOverviewProblem {
  if (historical.emptyShare === null || historical.fullShare === null) {
    return { kind: 'unavailable', share: null, emptyShare: null, fullShare: null };
  }

  const emptyShare = clamp01(historical.emptyShare);
  const fullShare = clamp01(historical.fullShare);

  if (emptyShare >= fullShare && emptyShare >= DISTRICT_OVERVIEW_PROBLEM_THRESHOLD) {
    return { kind: 'empty', share: emptyShare, emptyShare, fullShare };
  }

  if (fullShare > emptyShare && fullShare >= DISTRICT_OVERVIEW_PROBLEM_THRESHOLD) {
    return { kind: 'full', share: fullShare, emptyShare, fullShare };
  }

  return {
    kind: 'none',
    share: historical.problemShare ?? Math.max(emptyShare, fullShare),
    emptyShare,
    fullShare,
  };
}

export function getDistrictOverviewMetricValue(
  district: DistrictOverviewDistrict,
  metric: DistrictOverviewMetric,
): number | null {
  switch (metric) {
    case 'availability':
      return district.historical.availabilityShare;
    case 'activity':
      return district.activityPer100Anchors;
    case 'problems':
      return district.historical.problemShare;
  }
}

export function getDistrictOverviewCoverage(
  district: DistrictOverviewDistrict,
  metric: DistrictOverviewMetric,
): DistrictOverviewHistoricalCoverage {
  if (metric === 'activity') {
    return {
      observedStations: district.stationCount,
      totalStations: district.stationCount,
      share: district.stationCount > 0 ? 1 : null,
    };
  }
  return district.historical.coverage;
}

/**
 * Ranks distinct districts by one metric. Historical metrics require enough
 * station coverage (at least 60% of the district stations with hourly
 * profiles); activity only includes districts with a complete ranking cut.
 */
export function buildDistrictOverviewRanking(
  data: Pick<DistrictOverviewData, 'districts'>,
  metric: DistrictOverviewMetric,
  limit: number = DISTRICT_OVERVIEW_RANKING_SIZE,
): DistrictOverviewRankingEntry[] {
  const entries: DistrictOverviewRankingEntry[] = [];

  for (const district of data.districts) {
    if (district.stationCount <= 0) continue;
    const value = getDistrictOverviewMetricValue(district, metric);
    if (value === null || !Number.isFinite(value)) continue;

    const coverage = getDistrictOverviewCoverage(district, metric);
    if (
      coverage.share === null ||
      coverage.share < DISTRICT_OVERVIEW_MIN_COVERAGE
    ) {
      continue;
    }

    entries.push({ district, value, coverage });
  }

  return entries
    .sort(
      (left, right) =>
        right.value - left.value ||
        left.district.name.localeCompare(right.district.name, 'es'),
    )
    .slice(0, Math.max(0, Math.trunc(limit)));
}

/**
 * Builds the complete home district payload from cached aggregates. Missing
 * series stay `null`; nothing is replaced with invented zeroes.
 */
export function buildDistrictOverviewData(input: BuildDistrictOverviewInput): DistrictOverviewData {
  const rankingDataAvailable = input.rankingDataAvailable ?? true;
  const stationIdsByDistrict = new Map<string, Set<string>>();

  for (const assignment of input.stationDistricts) {
    const current = stationIdsByDistrict.get(assignment.districtSlug) ?? new Set<string>();
    current.add(assignment.stationId);
    stationIdsByDistrict.set(assignment.districtSlug, current);
  }

  const districts = input.rows.map((row): DistrictOverviewDistrict => {
    const stationIds = stationIdsByDistrict.get(row.slug) ?? new Set<string>();
    const stationCount = Math.max(0, Math.trunc(toNonNegativeNumber(row.stationCount)));
    const capacity = toNonNegativeNumber(row.capacity);
    const bikesAvailable = toNonNegativeNumber(row.bikesAvailable);
    const anchorsFree = toNonNegativeNumber(row.anchorsFree);
    const occupancy = capacity > 0 ? clamp01(bikesAvailable / capacity) : null;
    const activityPerStation =
      rankingDataAvailable && !row.incompleteTurnover
        ? toFiniteNumber(row.avgTurnover)
        : null;
    const averageCapacityPerStation =
      stationCount > 0 && capacity > 0 ? capacity / stationCount : null;
    const activityPer100Anchors =
      activityPerStation !== null &&
      averageCapacityPerStation !== null &&
      averageCapacityPerStation > 0
        ? (activityPerStation / averageCapacityPerStation) * 100
        : null;
    const availabilityRiskHoursPerStation =
      rankingDataAvailable && !row.incompleteAvailability
        ? toFiniteNumber(row.avgAvailabilityRisk)
        : null;
    const historical = buildDistrictHistoricalAvailability(
      stationIds,
      input.hourlyProfiles,
      stationCount,
    );

    return {
      slug: row.slug,
      name: row.name,
      stationCount,
      bikesAvailable,
      anchorsFree,
      capacity,
      occupancy,
      activityPerStation,
      activityPer100Anchors,
      availabilityRiskHoursPerStation,
      historical,
      problem: buildDistrictOverviewProblem(historical),
    };
  });

  return {
    districts,
    generatedAt: input.generatedAt ?? null,
    recordedAt: input.recordedAt ?? null,
    dataState: input.dataState ?? 'ok',
    periods: {
      snapshotAt: input.recordedAt ?? input.generatedAt ?? null,
      rankingStart: input.rankingPeriod?.start ?? null,
      rankingEnd: input.rankingPeriod?.end ?? null,
      hourlyDays: DISTRICT_OVERVIEW_HOURLY_DAYS,
    },
  };
}
