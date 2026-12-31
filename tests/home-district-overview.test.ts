import { describe, expect, it } from 'vitest';
import type { DistrictSeoRow } from '@/lib/seo-districts';
import {
  buildDistrictHistoricalAvailability,
  buildDistrictOverviewData,
  buildDistrictOverviewProblem,
  buildDistrictOverviewRanking,
  DISTRICT_OVERVIEW_RANKING_SIZE,
  getDistrictOverviewCoverage,
  getDistrictOverviewMetricValue,
} from '@/lib/home-district-overview';

const rows: DistrictSeoRow[] = [
  {
    slug: 'centro',
    name: 'Centro',
    stationCount: 2,
    bikesAvailable: 12,
    anchorsFree: 8,
    capacity: 40,
    avgTurnover: 120,
    avgAvailabilityRisk: 4,
    topStations: [],
  },
  {
    slug: 'delicias',
    name: 'Delicias',
    stationCount: 1,
    bikesAvailable: 6,
    anchorsFree: 4,
    capacity: 20,
    avgTurnover: 80,
    avgAvailabilityRisk: 2,
    topStations: [],
  },
  {
    slug: 'actur',
    name: 'Actur',
    stationCount: 1,
    bikesAvailable: 8,
    anchorsFree: 2,
    capacity: 20,
    avgTurnover: 60,
    avgAvailabilityRisk: 1,
    topStations: [],
  },
  {
    slug: 'alminar',
    name: 'Alminar',
    stationCount: 1,
    bikesAvailable: 4,
    anchorsFree: 6,
    capacity: 20,
    avgTurnover: 40,
    avgAvailabilityRisk: 5,
    topStations: [],
  },
  {
    slug: 'casco',
    name: 'Casco',
    stationCount: 1,
    bikesAvailable: 7,
    anchorsFree: 3,
    capacity: 20,
    avgTurnover: 20,
    avgAvailabilityRisk: 3,
    topStations: [],
  },
  {
    slug: 'sur',
    name: 'Sur',
    stationCount: 1,
    bikesAvailable: 5,
    anchorsFree: 5,
    capacity: 20,
    avgTurnover: 100,
    avgAvailabilityRisk: 2,
    topStations: [],
  },
];

const stationDistricts = [
  { stationId: 'c1', districtSlug: 'centro' },
  { stationId: 'c2', districtSlug: 'centro' },
  { stationId: 'd1', districtSlug: 'delicias' },
  { stationId: 'a1', districtSlug: 'actur' },
  { stationId: 'l1', districtSlug: 'alminar' },
  { stationId: 'h1', districtSlug: 'casco' },
  { stationId: 's1', districtSlug: 'sur' },
];

const hourlyProfiles = [
  { stationId: 'c1', hour: 8, sampleCount: 100, emptyShare: 0.1, fullShare: 0.05 },
  { stationId: 'c2', hour: 18, sampleCount: 100, emptyShare: 0.1, fullShare: 0.05 },
  { stationId: 'd1', hour: 9, sampleCount: 100, emptyShare: 0.2, fullShare: 0.1 },
  { stationId: 'a1', hour: 17, sampleCount: 100, emptyShare: 0.05, fullShare: 0.05 },
  { stationId: 'l1', hour: 18, sampleCount: 100, emptyShare: 0.2, fullShare: 0.2 },
  { stationId: 'h1', hour: 19, sampleCount: 100, emptyShare: 0.1, fullShare: 0.1 },
  { stationId: 's1', hour: 7, sampleCount: 100, emptyShare: 0.02, fullShare: 0.03 },
];

function buildFixture() {
  return buildDistrictOverviewData({
    rows,
    stationDistricts,
    hourlyProfiles,
    rankingPeriod: {
      start: '2026-04-17T00:00:00.000Z',
      end: '2026-05-01T00:00:00.000Z',
    },
    rankingDataAvailable: true,
    generatedAt: '2026-05-02T10:00:00.000Z',
    recordedAt: '2026-05-02T09:55:00.000Z',
    dataState: 'ok',
    nowIso: '2026-05-15T10:00:00.000Z',
  });
}

describe('buildDistrictHistoricalAvailability', () => {
  it('weights station-hours from hourly profiles and reports coverage against district stations', () => {
    const result = buildDistrictHistoricalAvailability(
      new Set(['s1', 's2']),
      [
        { stationId: 's1', hour: 8, sampleCount: 100, emptyShare: 0.2, fullShare: 0.05 },
        { stationId: 's2', hour: 18, sampleCount: 300, emptyShare: 0.1, fullShare: 0.4 },
        { stationId: 's3', hour: 10, sampleCount: 999, emptyShare: 1, fullShare: 1 },
      ],
      3,
    );

    expect(result.hourlyStationCount).toBe(2);
    expect(result.hourlySampleCount).toBe(400);
    expect(result.coverage).toEqual({
      observedStations: 2,
      totalStations: 3,
      share: 2 / 3,
    });
    expect(result.emptyShare).toBeCloseTo(0.125);
    expect(result.fullShare).toBeCloseTo(0.3125);
    expect(result.availabilityShare).toBeCloseTo(0.5625);
    expect(result.problemShare).toBeCloseTo(0.4375);
    expect(result.peakHourServiceShare).toBeCloseTo(1 - 0.4375);
  });

  it('returns null shares and coverage without valid profiles', () => {
    const result = buildDistrictHistoricalAvailability(
      new Set(['s1']),
      [{ stationId: 's1', hour: 8, sampleCount: 0, emptyShare: 0.2, fullShare: 0.1 }],
      2,
    );

    expect(result.availabilityShare).toBeNull();
    expect(result.problemShare).toBeNull();
    expect(result.hourlySampleCount).toBe(0);
    expect(result.coverage).toEqual({ observedStations: 0, totalStations: 2, share: null });
  });
});

describe('buildDistrictOverviewProblem', () => {
  it('highlights the dominant real problem only above the 15% threshold', () => {
    expect(
      buildDistrictOverviewProblem({ emptyShare: 0.6, fullShare: 0.1, problemShare: 0.7 }).kind,
    ).toBe('empty');
    expect(
      buildDistrictOverviewProblem({ emptyShare: 0.1, fullShare: 0.3, problemShare: 0.4 }).kind,
    ).toBe('full');
    expect(
      buildDistrictOverviewProblem({ emptyShare: 0.05, fullShare: 0.08, problemShare: 0.13 }).kind,
    ).toBe('none');
    expect(
      buildDistrictOverviewProblem({ emptyShare: null, fullShare: null, problemShare: null }).kind,
    ).toBe('unavailable');
  });
});

describe('buildDistrictOverviewData and ranking', () => {
  it('builds real aggregates and normalised activity without invented values', () => {
    const data = buildFixture();
    const centro = data.districts.find((district) => district.slug === 'centro');

    expect(centro).toBeDefined();
    expect(centro?.activityPerStation).toBe(120);
    expect(centro?.activityPer100Anchors).toBeCloseTo(600);
    expect(centro?.historical.availabilityShare).toBeCloseTo(0.85);
    expect(centro?.historical.coverage.share).toBe(1);
    expect(data.periods.hourlyDays).toBe(30);
    expect(data.periods.rankingStart).toBe('2026-04-17T00:00:00.000Z');
    expect(getDistrictOverviewMetricValue(centro!, 'availability')).toBeCloseTo(0.85);
    expect(getDistrictOverviewMetricValue(centro!, 'activity')).toBeCloseTo(600);
    expect(getDistrictOverviewMetricValue(centro!, 'problems')).toBeCloseTo(0.15);
  });

  it('returns five distinct districts per metric sorted by the selected metric', () => {
    const data = buildFixture();
    const availability = buildDistrictOverviewRanking(data, 'availability');
    const activity = buildDistrictOverviewRanking(data, 'activity');
    const problems = buildDistrictOverviewRanking(data, 'problems');

    for (const ranking of [availability, activity, problems]) {
      expect(ranking).toHaveLength(DISTRICT_OVERVIEW_RANKING_SIZE);
      expect(new Set(ranking.map((entry) => entry.district.slug)).size).toBe(5);
    }

    expect(availability.map((entry) => entry.district.slug)).toEqual([
      'sur',
      'actur',
      'centro',
      'casco',
      'delicias',
    ]);
    expect(activity.map((entry) => entry.district.slug)).toEqual([
      'centro',
      'sur',
      'delicias',
      'actur',
      'alminar',
    ]);
    expect(problems.map((entry) => entry.district.slug)).toEqual([
      'alminar',
      'delicias',
      'casco',
      'centro',
      'actur',
    ]);
    expect(availability[2]?.coverage).toEqual({
      observedStations: 2,
      totalStations: 2,
      share: 1,
    });
  });

  it('excludes districts below the historical coverage threshold and incomplete activity', () => {
    const partialRows: DistrictSeoRow[] = [
      {
        slug: 'parcial',
        name: 'Parcial',
        stationCount: 2,
        bikesAvailable: 10,
        anchorsFree: 10,
        capacity: 40,
        avgTurnover: 100,
        avgAvailabilityRisk: 2,
        topStations: [],
      },
      {
        slug: 'incompleto',
        name: 'Incompleto',
        stationCount: 1,
        bikesAvailable: 5,
        anchorsFree: 5,
        capacity: 20,
        avgTurnover: 300,
        avgAvailabilityRisk: 1,
        incompleteTurnover: true,
        topStations: [],
      },
    ];
    const data = buildDistrictOverviewData({
      rows: partialRows,
      stationDistricts: [
        { stationId: 'p1', districtSlug: 'parcial' },
        { stationId: 'p2', districtSlug: 'parcial' },
        { stationId: 'i1', districtSlug: 'incompleto' },
      ],
      hourlyProfiles: [
        { stationId: 'p1', hour: 8, sampleCount: 50, emptyShare: 0.1, fullShare: 0.1 },
        { stationId: 'i1', hour: 8, sampleCount: 50, emptyShare: 0.05, fullShare: 0.05 },
      ],
      rankingDataAvailable: true,
    });

    expect(buildDistrictOverviewRanking(data, 'availability').map((entry) => entry.district.slug)).toEqual([
      'incompleto',
    ]);
    expect(buildDistrictOverviewRanking(data, 'activity').map((entry) => entry.district.slug)).toEqual([
      'parcial',
    ]);
    const parcial = data.districts.find((district) => district.slug === 'parcial')!;
    expect(getDistrictOverviewCoverage(parcial, 'availability')).toEqual({
      observedStations: 1,
      totalStations: 2,
      share: 0.5,
    });
  });
});
