import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DistrictSeoRow } from '@/lib/seo-districts';

const {
  buildStationDistrictMapMock,
  fetchCachedStationHourlyProfilesMock,
  fetchDistrictCollectionMock,
  fetchRankingsLiteMock,
  fetchStationsMock,
  getDistrictSeoSnapshotMock,
  getRollupVersionMock,
  withCacheMock,
} = vi.hoisted(() => ({
  buildStationDistrictMapMock: vi.fn(),
  fetchCachedStationHourlyProfilesMock: vi.fn(),
  fetchDistrictCollectionMock: vi.fn(),
  fetchRankingsLiteMock: vi.fn(),
  fetchStationsMock: vi.fn(),
  getDistrictSeoSnapshotMock: vi.fn(),
  getRollupVersionMock: vi.fn(),
  withCacheMock: vi.fn(),
}));

vi.mock('@/lib/seo-districts', () => ({
  getDistrictSeoSnapshot: getDistrictSeoSnapshotMock,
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
}));
vi.mock('@/lib/cache/cache', () => ({
  withCache: withCacheMock,
}));
vi.mock('@/lib/cache/rollup-version', () => ({
  getRollupVersion: getRollupVersionMock,
}));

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
    avgTurnover: 60,
    avgAvailabilityRisk: 2,
    topStations: [],
  },
];

beforeEach(() => {
  vi.clearAllMocks();

  getDistrictSeoSnapshotMock.mockResolvedValue({
    rows,
    generatedAt: '2026-05-02T10:00:00.000Z',
    recordedAt: '2026-05-02T09:55:00.000Z',
    dataState: 'ok',
    districtCollectionAvailable: true,
  });
  fetchStationsMock.mockResolvedValue({
    stations: [
      { id: 's1', name: 'Uno', lat: 41.65, lon: -0.88, capacity: 20, bikesAvailable: 6, anchorsFree: 4, recordedAt: '2026-05-02T09:55:00.000Z' },
      { id: 's2', name: 'Dos', lat: 41.66, lon: -0.89, capacity: 20, bikesAvailable: 6, anchorsFree: 4, recordedAt: '2026-05-02T09:55:00.000Z' },
      { id: 's3', name: 'Tres', lat: 41.67, lon: -0.90, capacity: 20, bikesAvailable: 6, anchorsFree: 4, recordedAt: '2026-05-02T09:55:00.000Z' },
    ],
    generatedAt: '2026-05-02T10:00:00.000Z',
    dataState: 'ok',
  });
  fetchDistrictCollectionMock.mockResolvedValue({ type: 'FeatureCollection', features: [] });
  buildStationDistrictMapMock.mockReturnValue(
    new Map([
      ['s1', 'Centro'],
      ['s2', 'Centro'],
      ['s3', 'Delicias'],
    ]),
  );
  fetchCachedStationHourlyProfilesMock.mockResolvedValue([]);
  fetchRankingsLiteMock.mockResolvedValue({
    type: 'turnover',
    limit: 1,
    rankings: [
      {
        id: 1,
        stationId: 's1',
        turnoverScore: 120,
        emptyHours: 1,
        fullHours: 2,
        totalHours: 336,
        windowStart: '2026-04-17T00:00:00.000Z',
        windowEnd: '2026-05-01T00:00:00.000Z',
      },
    ],
    generatedAt: '2026-05-02T10:00:00.000Z',
    dataState: 'ok',
  });
  getRollupVersionMock.mockResolvedValue('rollup-1');
  withCacheMock.mockImplementation(
    async (_key: string, _ttl: number, fetcher: () => Promise<unknown>) => fetcher(),
  );
});

describe('district overview server loader', () => {
  it('uses one batch of existing cached aggregates and caches by rollup version', async () => {
    const { loadDistrictOverviewData } = await import(
      '@/server-functions/district-overview.server'
    );
    const result = await loadDistrictOverviewData();

    expect(result.districts).toHaveLength(2);
    expect(result.periods.rankingStart).toBe('2026-04-17T00:00:00.000Z');
    expect(fetchCachedStationHourlyProfilesMock).toHaveBeenCalledTimes(1);
    expect(fetchCachedStationHourlyProfilesMock).toHaveBeenCalledWith(30);
    expect(fetchRankingsLiteMock).toHaveBeenCalledTimes(1);
    expect(fetchRankingsLiteMock).toHaveBeenCalledWith('turnover', 1);
    expect(getDistrictSeoSnapshotMock).toHaveBeenCalledTimes(1);
    expect(fetchStationsMock).toHaveBeenCalledTimes(1);
    expect(fetchDistrictCollectionMock).toHaveBeenCalledTimes(1);
    expect(withCacheMock).toHaveBeenCalledWith(
      'home:district-overview:v1:rollup=rollup-1',
      300,
      expect.any(Function),
    );
  });

  it('degrades missing aggregates to null shares and partial state without throwing', async () => {
    fetchStationsMock.mockRejectedValue(new Error('stations down'));
    fetchCachedStationHourlyProfilesMock.mockRejectedValue(new Error('hourly down'));
    fetchRankingsLiteMock.mockRejectedValue(new Error('ranking down'));

    const { loadDistrictOverviewData } = await import(
      '@/server-functions/district-overview.server'
    );
    const result = await loadDistrictOverviewData();

    expect(result.districts).toHaveLength(2);
    expect(result.districts[0]?.activityPerStation).toBeNull();
    expect(result.districts[0]?.historical.availabilityShare).toBeNull();
    expect(result.districts[0]?.historical.coverage.share).toBeNull();
    expect(result.dataState).toBe('partial');
  });
});
