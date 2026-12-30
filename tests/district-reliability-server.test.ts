import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DistrictSeoRow } from '@/lib/seo-districts';

const {
  buildStationDistrictMapMock,
  fetchCachedStationDailyDemandMock,
  fetchCachedStationHourlyProfilesMock,
  fetchDistrictCollectionMock,
  fetchRankingsLiteMock,
  fetchStationsMock,
  getCriticalEpisodesMock,
  withCacheMock,
} = vi.hoisted(() => ({
  buildStationDistrictMapMock: vi.fn(),
  fetchCachedStationDailyDemandMock: vi.fn(),
  fetchCachedStationHourlyProfilesMock: vi.fn(),
  fetchDistrictCollectionMock: vi.fn(),
  fetchRankingsLiteMock: vi.fn(),
  fetchStationsMock: vi.fn(),
  getCriticalEpisodesMock: vi.fn(),
  withCacheMock: vi.fn(),
}));

vi.mock('@/analytics/queries/rebalancing', () => ({
  getCriticalEpisodes: getCriticalEpisodesMock,
}));

vi.mock('@/lib/analytics-series', () => ({
  fetchCachedStationHourlyProfiles: fetchCachedStationHourlyProfilesMock,
  fetchCachedStationDailyDemand: fetchCachedStationDailyDemandMock,
}));

vi.mock('@/lib/api', () => ({
  fetchStations: fetchStationsMock,
  fetchRankingsLite: fetchRankingsLiteMock,
}));

vi.mock('@/lib/cache/cache', () => ({
  withCache: withCacheMock,
}));

vi.mock('@/lib/cache/rollup-version', () => ({
  getRollupVersion: vi.fn().mockResolvedValue('rollup-2026-12-30'),
  ROLLUP_SERIES_TTL_SECONDS: 7200,
}));

vi.mock('@/lib/districts', () => ({
  buildStationDistrictMap: buildStationDistrictMapMock,
}));

vi.mock('@/lib/districts.server', () => ({
  fetchDistrictCollection: fetchDistrictCollectionMock,
}));

const rows: DistrictSeoRow[] = [
  {
    slug: 'centro',
    name: 'Centro',
    stationCount: 2,
    bikesAvailable: 10,
    anchorsFree: 20,
    capacity: 40,
    avgTurnover: 100,
    avgAvailabilityRisk: 4,
    topStations: [],
  },
  {
    slug: 'delicias',
    name: 'Delicias',
    stationCount: 1,
    bikesAvailable: 5,
    anchorsFree: 5,
    capacity: 20,
    avgTurnover: 60,
    avgAvailabilityRisk: 6,
    topStations: [],
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  withCacheMock.mockImplementation(async (_key: string, _ttl: number, fetcher: () => Promise<unknown>) =>
    fetcher(),
  );
  fetchStationsMock.mockResolvedValue({
    stations: [
      { id: 's1', name: 'Uno', lat: 41.65, lon: -0.88, capacity: 20, bikesAvailable: 5, anchorsFree: 10, recordedAt: '2026-12-30T10:00:00.000Z' },
      { id: 's2', name: 'Dos', lat: 41.66, lon: -0.89, capacity: 20, bikesAvailable: 5, anchorsFree: 10, recordedAt: '2026-12-30T10:00:00.000Z' },
      { id: 's3', name: 'Tres', lat: 41.67, lon: -0.90, capacity: 20, bikesAvailable: 5, anchorsFree: 5, recordedAt: '2026-12-30T10:00:00.000Z' },
    ],
    generatedAt: '2026-12-30T10:00:00.000Z',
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
  fetchRankingsLiteMock.mockResolvedValue({
    type: 'turnover',
    limit: 1,
    rankings: [
      {
        id: 1,
        stationId: 's1',
        turnoverScore: 100,
        emptyHours: 1,
        fullHours: 2,
        totalHours: 720,
        windowStart: '2026-12-01T00:00:00.000Z',
        windowEnd: '2026-12-30T00:00:00.000Z',
      },
    ],
    generatedAt: '2026-12-30T10:00:00.000Z',
    dataState: 'ok',
  });
  fetchCachedStationHourlyProfilesMock.mockResolvedValue([
    { stationId: 's1', hour: 8, sampleCount: 40, emptyShare: 0.2, fullShare: 0, avgBikes: 4, avgAnchors: 8, avgOccupancy: 0.3 },
    { stationId: 's2', hour: 12, sampleCount: 40, emptyShare: 0, fullShare: 0.5, avgBikes: 6, avgAnchors: 4, avgOccupancy: 0.3 },
    { stationId: 's3', hour: 18, sampleCount: 40, emptyShare: 0, fullShare: 0.25, avgBikes: 6, avgAnchors: 4, avgOccupancy: 0.3 },
  ]);
  fetchCachedStationDailyDemandMock.mockResolvedValue([
    { stationId: 's1', day: '2026-12-01', demandScore: 10, avgOccupancy: 0.3, sampleCount: 2 },
    { stationId: 's2', day: '2026-12-01', demandScore: 20, avgOccupancy: 0.3, sampleCount: 2 },
    { stationId: 's3', day: '2026-12-01', demandScore: 12, avgOccupancy: 0.3, sampleCount: 2 },
  ]);
  getCriticalEpisodesMock.mockResolvedValue({
    s1: {
      stationId: 's1',
      avgEmptyEpisodeMinutes: 20,
      avgFullEpisodeMinutes: 10,
      maxEmptyEpisodeMinutes: 40,
      maxFullEpisodeMinutes: 20,
      episodeCount: 2,
    },
  });
});

describe('loadDistrictProfileAnalytics', () => {
  it('loads cached all-station aggregates once and builds the district profile', async () => {
    const { loadDistrictProfileAnalytics } = await import('@/lib/district-reliability-server');
    const profile = await loadDistrictProfileAnalytics({
      rows,
      districtSlug: 'centro',
      nowIso: '2026-12-30T10:00:00.000Z',
    });

    expect(profile).not.toBeNull();
    if (!profile) return;
    expect(profile.slug).toBe('centro');
    expect(profile.indicators.hourlyStationCount).toBe(2);
    expect(profile.indicators.dailyActivityPerStation).toBeCloseTo(15);
    expect(profile.reliability.hasSufficientEvidence).toBe(true);
    expect(profile.reliability.score).not.toBeNull();
    expect(profile.dataState).toBe('ok');
    expect(profile.generatedAt).toBe('2026-12-30T10:00:00.000Z');
    expect(profile.recordedAt).toBe('2026-12-30T10:00:00.000Z');
    expect(profile.reliability.dataState).toBe('ok');
    expect(profile.reliability.recordedAt).toBe('2026-12-30T10:00:00.000Z');
    expect(profile.periods.ranking).toEqual({
      start: '2026-12-01T00:00:00.000Z',
      end: '2026-12-30T00:00:00.000Z',
    });

    expect(fetchStationsMock).toHaveBeenCalledTimes(1);
    expect(fetchCachedStationHourlyProfilesMock).toHaveBeenCalledTimes(1);
    expect(fetchCachedStationHourlyProfilesMock).toHaveBeenCalledWith(30);
    expect(fetchCachedStationDailyDemandMock).toHaveBeenCalledTimes(1);
    expect(fetchCachedStationDailyDemandMock).toHaveBeenCalledWith(90);
    expect(fetchRankingsLiteMock).toHaveBeenCalledTimes(1);
    expect(getCriticalEpisodesMock).toHaveBeenCalledTimes(1);
    expect(getCriticalEpisodesMock).toHaveBeenCalledWith(30);
    expect(withCacheMock).toHaveBeenCalledTimes(1);
    expect(withCacheMock.mock.calls[0]?.[0]).toContain('district-reliability:critical-episodes');
  });

  it('degrades to an insufficient reliability score when critical episodes are unavailable', async () => {
    getCriticalEpisodesMock.mockRejectedValue(new Error('episodes unavailable'));
    const { loadDistrictProfileAnalytics } = await import('@/lib/district-reliability-server');
    const profile = await loadDistrictProfileAnalytics({
      rows,
      districtSlug: 'centro',
      nowIso: '2026-12-30T10:00:00.000Z',
    });

    expect(profile).not.toBeNull();
    expect(profile?.reliability.hasSufficientEvidence).toBe(false);
    expect(profile?.reliability.score).toBeNull();
    expect(profile?.reliability.reasons.join(' ')).toContain('episodios críticos');
    expect(profile?.indicators.hourlyStationCount).toBe(2);
  });

  it('marks the profile stale when the station snapshot is older than the freshness threshold', async () => {
    fetchStationsMock.mockResolvedValue({
      stations: [
        { id: 's1', name: 'Uno', lat: 41.65, lon: -0.88, capacity: 20, bikesAvailable: 5, anchorsFree: 10, recordedAt: '2026-12-30T09:00:00.000Z' },
        { id: 's2', name: 'Dos', lat: 41.66, lon: -0.89, capacity: 20, bikesAvailable: 5, anchorsFree: 10, recordedAt: '2026-12-30T09:00:00.000Z' },
      ],
      generatedAt: '2026-12-30T10:00:00.000Z',
      dataState: 'ok',
    });
    const { loadDistrictProfileAnalytics } = await import('@/lib/district-reliability-server');
    const profile = await loadDistrictProfileAnalytics({
      rows,
      districtSlug: 'centro',
      nowIso: '2026-12-30T10:00:00.000Z',
    });

    expect(profile?.dataState).toBe('stale');
    expect(profile?.recordedAt).toBe('2026-12-30T09:00:00.000Z');
    expect(profile?.reliability.dataState).toBe('stale');
    expect(profile?.reliability.recordedAt).toBe('2026-12-30T09:00:00.000Z');
  });

  it('returns null for an unknown district without querying extra sources', async () => {
    const { loadDistrictProfileAnalytics } = await import('@/lib/district-reliability-server');
    const profile = await loadDistrictProfileAnalytics({
      rows,
      districtSlug: 'inexistente',
      nowIso: '2026-12-30T10:00:00.000Z',
    });

    expect(profile).toBeNull();
    expect(fetchStationsMock).toHaveBeenCalledTimes(1);
  });
});
