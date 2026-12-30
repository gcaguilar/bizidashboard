import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DistrictSeoRow } from '@/lib/seo-districts';

const {
  buildStationDistrictMapMock,
  fetchCachedStationDailyDemandMock,
  fetchCachedStationHourlyProfilesMock,
  fetchDistrictCollectionMock,
  fetchRankingsLiteMock,
  fetchStationsMock,
  getDistrictSeoRowsMock,
} = vi.hoisted(() => ({
  buildStationDistrictMapMock: vi.fn(),
  fetchCachedStationDailyDemandMock: vi.fn(),
  fetchCachedStationHourlyProfilesMock: vi.fn(),
  fetchDistrictCollectionMock: vi.fn(),
  fetchRankingsLiteMock: vi.fn(),
  fetchStationsMock: vi.fn(),
  getDistrictSeoRowsMock: vi.fn(),
}));

vi.mock('@tanstack/react-start', () => {
  const createServerFn = () => {
    let validator: (input: unknown) => unknown = (input) => input;
    const builder = {
      validator: (next: (input: unknown) => unknown) => {
        validator = next;
        return builder;
      },
      handler: (fn: (context: { data: unknown }) => unknown) => async (options?: {
        data?: unknown;
      }) => fn({ data: validator(options?.data) }),
    };
    return builder;
  };
  return { createServerFn };
});

vi.mock('@/lib/seo-districts', () => ({
  getDistrictSeoRows: getDistrictSeoRowsMock,
}));

vi.mock('@/lib/api', () => ({
  fetchStations: fetchStationsMock,
  fetchRankingsLite: fetchRankingsLiteMock,
}));

vi.mock('@/lib/districts', () => ({
  buildStationDistrictMap: buildStationDistrictMapMock,
}));

vi.mock('@/lib/districts.server', () => ({
  fetchDistrictCollection: fetchDistrictCollectionMock,
}));

vi.mock('@/lib/analytics-series', () => ({
  fetchCachedStationHourlyProfiles: fetchCachedStationHourlyProfilesMock,
  fetchCachedStationDailyDemand: fetchCachedStationDailyDemandMock,
}));

const rows: DistrictSeoRow[] = [
  {
    slug: 'centro',
    name: 'Centro',
    stationCount: 1,
    bikesAvailable: 5,
    anchorsFree: 5,
    capacity: 20,
    avgTurnover: 80,
    avgAvailabilityRisk: 3,
    topStations: [],
  },
  {
    slug: 'delicias',
    name: 'Delicias',
    stationCount: 1,
    bikesAvailable: 6,
    anchorsFree: 4,
    capacity: 20,
    avgTurnover: 60,
    avgAvailabilityRisk: 5,
    topStations: [],
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  getDistrictSeoRowsMock.mockResolvedValue(rows);
  fetchStationsMock.mockResolvedValue({
    stations: [
      { id: 's1', name: 'Uno', lat: 41.65, lon: -0.88, capacity: 20, bikesAvailable: 5, anchorsFree: 5, recordedAt: '2026-12-30T10:00:00.000Z' },
      { id: 's2', name: 'Dos', lat: 41.66, lon: -0.89, capacity: 20, bikesAvailable: 6, anchorsFree: 4, recordedAt: '2026-12-30T10:00:00.000Z' },
    ],
    generatedAt: '2026-12-30T10:00:00.000Z',
    dataState: 'ok',
  });
  fetchDistrictCollectionMock.mockResolvedValue({ type: 'FeatureCollection', features: [] });
  buildStationDistrictMapMock.mockReturnValue(
    new Map([
      ['s1', 'Centro'],
      ['s2', 'Delicias'],
    ]),
  );
  fetchRankingsLiteMock.mockResolvedValue({
    type: 'turnover',
    limit: 1,
    rankings: [
      {
        id: 1,
        stationId: 's1',
        turnoverScore: 80,
        emptyHours: 1,
        fullHours: 2,
        totalHours: 336,
        windowStart: '2026-12-16T00:00:00.000Z',
        windowEnd: '2026-12-30T00:00:00.000Z',
      },
    ],
    generatedAt: '2026-12-30T10:00:00.000Z',
    dataState: 'ok',
  });
  fetchCachedStationHourlyProfilesMock.mockResolvedValue([
    { stationId: 's1', hour: 8, sampleCount: 10, emptyShare: 0.1, fullShare: 0, avgBikes: 4, avgAnchors: 8, avgOccupancy: 0.3 },
    { stationId: 's2', hour: 18, sampleCount: 10, emptyShare: 0, fullShare: 0.2, avgBikes: 6, avgAnchors: 4, avgOccupancy: 0.3 },
  ]);
  fetchCachedStationDailyDemandMock.mockResolvedValue([
    { stationId: 's1', day: '2026-12-01', demandScore: 10, avgOccupancy: 0.3, sampleCount: 1 },
    { stationId: 's2', day: '2026-12-01', demandScore: 20, avgOccupancy: 0.3, sampleCount: 1 },
  ]);
});

describe('getDistrictComparisonPageData', () => {
  it('loads aggregate comparison data, validates relation and maps stations to districts', async () => {
    const { getDistrictComparisonPageData } = await import(
      '@/server-functions/district-comparison'
    );
    const data = await getDistrictComparisonPageData({
      data: { a: 'centro', b: 'delicias' },
    });

    expect(data.comparison.left.slug).toBe('centro');
    expect(data.comparison.right.slug).toBe('delicias');
    expect(data.comparison.left.indicators.problemShare).toBeCloseTo(0.1);
    expect(data.comparison.right.indicators.problemShare).toBeCloseTo(0.2);
    expect(data.comparison.periods.ranking).toEqual({
      start: '2026-12-16T00:00:00.000Z',
      end: '2026-12-30T00:00:00.000Z',
    });
    expect(data.dataState).toBe('ok');
    expect(fetchCachedStationHourlyProfilesMock).toHaveBeenCalledWith(30);
    expect(fetchCachedStationDailyDemandMock).toHaveBeenCalledWith(90);
  });

  it('canonicalizes reversed pairs in the loader and rejects unknown or equal districts', async () => {
    const { getDistrictComparisonPageData } = await import(
      '@/server-functions/district-comparison'
    );
    const reversed = await getDistrictComparisonPageData({
      data: { a: 'delicias', b: 'centro' },
    });
    expect(reversed.comparison.left.slug).toBe('centro');
    expect(reversed.comparison.right.slug).toBe('delicias');

    await expect(
      getDistrictComparisonPageData({ data: { a: 'centro', b: 'centro' } }),
    ).rejects.toMatchObject({ isNotFound: true });
    await expect(
      getDistrictComparisonPageData({ data: { a: 'centro', b: 'inexistente' } }),
    ).rejects.toMatchObject({ isNotFound: true });
  });

  it('localizes the comparison payload when locale is en while keeping legacy calls in Spanish', async () => {
    const { getDistrictComparisonPageData } = await import(
      '@/server-functions/district-comparison'
    );
    const english = await getDistrictComparisonPageData({
      data: { a: 'centro', b: 'delicias', locale: 'en' },
    });
    expect(english.comparison.metrics[0]?.label).toBe('Available bikes right now');
    expect(english.comparison.periods.hourly.label).toBe('last 30 days');
    expect(english.comparison.periods.daily.label).toBe('last 90 days');
    expect(english.comparison.left.option.primaryLabel).toBe('Average activity');
    expect(JSON.stringify(english.comparison)).not.toContain('Sin datos');
    expect(JSON.stringify(english.comparison)).not.toContain('últimos');

    const legacy = await getDistrictComparisonPageData({
      data: { a: 'centro', b: 'delicias' },
    });
    expect(legacy.comparison.metrics[0]?.label).toBe('Bicis disponibles ahora');
    expect(legacy.comparison.periods.hourly.label).toBe('últimos 30 días');
  });

  it('degrades to partial data without inventing zeroed series when aggregates are missing', async () => {
    fetchCachedStationHourlyProfilesMock.mockResolvedValue([]);
    fetchCachedStationDailyDemandMock.mockResolvedValue([]);
    fetchRankingsLiteMock.mockResolvedValue({
      type: 'turnover',
      limit: 1,
      rankings: [],
      generatedAt: '2026-12-30T10:00:00.000Z',
      dataState: 'no_coverage',
    });

    const { getDistrictComparisonPageData } = await import(
      '@/server-functions/district-comparison'
    );
    const data = await getDistrictComparisonPageData({
      data: { a: 'centro', b: 'delicias' },
    });

    expect(data.comparison.left.indicators.problemShare).toBeNull();
    expect(data.comparison.left.indicators.activityPerStation).toBeNull();
    expect(data.comparison.left.indicators.dailyActivityPerStation).toBeNull();
    expect(data.dataState).toBe('partial');
  });
});
