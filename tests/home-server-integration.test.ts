import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Insight, InsightsCatalog } from '@/lib/insights/types';
import type { HomeDistribution } from '@/lib/home-distribution';
import type { StationSnapshot } from '@/lib/api-types';

const {
  getCachedPublicInsightsMock,
  getStationSeoRowsMock,
  fetchAlertsMock,
  fetchSharedDatasetSnapshotMock,
  fetchStatusMock,
  fetchComparableNetworkBaselineMock,
  buildHomeDistributionMock,
  selectDailyInsightMock,
} = vi.hoisted(() => ({
  getCachedPublicInsightsMock: vi.fn(),
  getStationSeoRowsMock: vi.fn(),
  fetchAlertsMock: vi.fn(),
  fetchSharedDatasetSnapshotMock: vi.fn(),
  fetchStatusMock: vi.fn(),
  fetchComparableNetworkBaselineMock: vi.fn(),
  buildHomeDistributionMock: vi.fn(),
  selectDailyInsightMock: vi.fn(),
}));

vi.mock('@/lib/insights/catalog', () => ({
  getCachedPublicInsights: getCachedPublicInsightsMock,
}));
vi.mock('@/lib/insights/home-daily', () => ({
  selectDailyInsight: selectDailyInsightMock,
}));
vi.mock('@/lib/home-distribution', () => ({
  buildHomeDistribution: buildHomeDistributionMock,
}));
vi.mock('@/lib/seo-stations', () => ({ getStationSeoRows: getStationSeoRowsMock }));
vi.mock('@/lib/seo-districts', () => ({
  slugifyDistrictName: (name: string) => name.toLowerCase(),
}));
vi.mock('@/lib/api', () => ({
  fetchAlerts: fetchAlertsMock,
  fetchSharedDatasetSnapshot: fetchSharedDatasetSnapshotMock,
  fetchStatus: fetchStatusMock,
}));
vi.mock('@/services/shared-data', () => ({
  buildFallbackDatasetSnapshot: vi.fn(),
  buildFallbackStatus: vi.fn(),
}));
vi.mock('@/lib/network-briefing-baseline', () => ({
  fetchComparableNetworkBaseline: fetchComparableNetworkBaselineMock,
}));

import { loadHomePageData } from '@/server-functions/home.server';

const NOW = new Date('2026-04-15T10:00:00.000Z');
const POLL_AT = '2026-04-15T09:59:00.000Z';
const OBSERVATION_AT = '2026-04-15T09:55:00.000Z';
const FUTURE_DATASET_AT = '2026-04-15T09:58:00.000Z';

function station(id: string, recordedAt = OBSERVATION_AT): StationSnapshot {
  return {
    id,
    name: `Estación ${id}`,
    lat: 41.65,
    lon: -0.88,
    capacity: 20,
    bikesAvailable: 8,
    anchorsFree: 12,
    recordedAt,
  };
}

function row(
  id: string,
  availability: { emptyHours: number; fullHours: number; totalHours: number } | null,
  recordedAt = OBSERVATION_AT
) {
  return {
    station: station(id, recordedAt),
    districtName: null,
    districtSlug: null,
    turnover: { turnoverScore: 0 },
    availability,
    currentOccupancy: 0.5,
  };
}

const insight: Insight = {
  id: 'zaragoza:2026-03:daily',
  cityId: 'zaragoza',
  slug: 'daily',
  type: 'weekend_pattern',
  title: 'Diario',
  summary: 'Resumen',
  interpretation: 'Interpretación',
  methodology: 'Metodología',
  entityType: 'network',
  entityId: 'zaragoza',
  entityName: 'zaragoza',
  districtSlug: null,
  metric: 'weekend_weekday_activity_gap',
  value: 100,
  baselineValue: 200,
  variation: -0.5,
  variationKind: 'ratio',
  unit: 'index',
  periodStart: '2026-03-01T00:00:00.000Z',
  periodEnd: '2026-03-31T23:59:59.999Z',
  comparisonStart: null,
  comparisonEnd: null,
  coverage: {
    coveredDays: 31,
    expectedDays: 31,
    sampleCount: 6200,
    isComplete: true,
    label: 'periodo completo',
  },
  relevanceScore: 70,
  noveltyScore: 60,
  magnitudeScore: 42,
  methodologyVersion: 'insights-v1',
  dataVersion: 'abc',
  status: 'published',
  generatedAt: '2026-04-05T12:00:00.000Z',
  publishedAt: '2026-04-05T12:00:00.000Z',
  updatedAt: '2026-04-05T12:00:00.000Z',
  indexable: true,
  chart: null,
  related: [],
  windowLabel: null,
};

const catalog: InsightsCatalog = {
  schemaVersion: 1,
  cityId: 'zaragoza',
  targetMonthKey: '2026-03',
  generatedAt: '2026-04-05T12:00:00.000Z',
  dataVersion: 'abc',
  methodologyVersion: 'insights-v1',
  insights: [insight],
  stats: { total: 1, indexable: 1, byType: { weekend_pattern: 1 } },
};

const distribution: HomeDistribution = {
  balanced: 1,
  low: 0,
  empty: 0,
  full: 0,
  invalid: 0,
  total: 1,
};

function mockSources(
  rows: ReturnType<typeof row>[] = [row('a', { emptyHours: 1, fullHours: 1, totalHours: 10 })],
  datasetOverrides: { lastSampleAt?: string | null; lastRecordedAt?: string | null } = {}
) {
  getStationSeoRowsMock.mockResolvedValue(rows);
  fetchStatusMock.mockResolvedValue({
    quality: { freshness: { lastUpdated: POLL_AT } },
    pipeline: { healthStatus: 'healthy' },
  });
  fetchSharedDatasetSnapshotMock.mockResolvedValue({
    coverage: {
      totalDays: 30,
      lastRecordedAt: datasetOverrides.lastRecordedAt ?? null,
    },
    lastUpdated: {
      lastSampleAt:
        datasetOverrides.lastSampleAt === undefined ? OBSERVATION_AT : datasetOverrides.lastSampleAt,
    },
  });
  fetchAlertsMock.mockResolvedValue({ limit: 20, alerts: [], generatedAt: POLL_AT });
  fetchComparableNetworkBaselineMock.mockResolvedValue(null);
  getCachedPublicInsightsMock.mockResolvedValue(catalog);
  buildHomeDistributionMock.mockReturnValue(distribution);
  selectDailyInsightMock.mockReturnValue(insight);
}

describe('home server integrations', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    getCachedPublicInsightsMock.mockReset();
    getStationSeoRowsMock.mockReset();
    fetchAlertsMock.mockReset();
    fetchSharedDatasetSnapshotMock.mockReset();
    fetchStatusMock.mockReset();
    fetchComparableNetworkBaselineMock.mockReset();
    buildHomeDistributionMock.mockReset();
    selectDailyInsightMock.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('builds distribution from the same station snapshots and selects the daily insight', async () => {
    mockSources();

    const data = await loadHomePageData('es');

    expect(buildHomeDistributionMock).toHaveBeenCalledTimes(1);
    expect(buildHomeDistributionMock).toHaveBeenCalledWith([station('a')]);
    expect(data.distribution).toEqual(distribution);
    expect(selectDailyInsightMock).toHaveBeenCalledWith(catalog.insights, NOW);
    expect(data.featuredInsight).toEqual(insight);
    expect(data.featuredInsightMonthKey).toBe('2026-03');
    expect(data.generatedAt).toBe(NOW.toISOString());
  });

  it('takes lastSampleAt from the latest real observation, not from generatedAt or poll time', async () => {
    mockSources(
      [
        row('a', { emptyHours: 1, fullHours: 1, totalHours: 10 }, OBSERVATION_AT),
        row('b', { emptyHours: 1, fullHours: 1, totalHours: 10 }, FUTURE_DATASET_AT),
      ],
      { lastSampleAt: OBSERVATION_AT }
    );

    const data = await loadHomePageData();

    expect(data.lastSampleAt).toBe(FUTURE_DATASET_AT);
    expect(data.generatedAt).toBe(NOW.toISOString());

    mockSources([], { lastSampleAt: null, lastRecordedAt: null });
    const empty = await loadHomePageData();
    expect(empty.lastSampleAt).toBeNull();
  });

  it('unions deduplicated top 5 empty and top 5 full share stations on valid samples', async () => {
    const rows = [
      row('empty-1', { emptyHours: 90, fullHours: 0, totalHours: 100 }),
      row('empty-2', { emptyHours: 80, fullHours: 0, totalHours: 100 }),
      row('empty-3', { emptyHours: 70, fullHours: 0, totalHours: 100 }),
      row('empty-4', { emptyHours: 60, fullHours: 0, totalHours: 100 }),
      row('empty-5', { emptyHours: 50, fullHours: 0, totalHours: 100 }),
      row('empty-6', { emptyHours: 40, fullHours: 0, totalHours: 100 }),
      row('both', { emptyHours: 85, fullHours: 86, totalHours: 100 }),
      row('full-1', { emptyHours: 0, fullHours: 90, totalHours: 100 }),
      row('full-2', { emptyHours: 0, fullHours: 80, totalHours: 100 }),
      row('full-3', { emptyHours: 0, fullHours: 70, totalHours: 100 }),
      row('full-4', { emptyHours: 0, fullHours: 60, totalHours: 100 }),
      row('full-5', { emptyHours: 0, fullHours: 50, totalHours: 100 }),
      row('invalid-zero', { emptyHours: 1, fullHours: 1, totalHours: 0 }),
      row('invalid-nan', { emptyHours: Number.NaN, fullHours: 1, totalHours: 10 }),
      row('no-availability', null),
    ];
    mockSources(rows);

    const data = await loadHomePageData();
    const ids = data.problemStations.map((entry) => entry.station.id);

    expect(ids).toHaveLength(9);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => id === 'both')).toHaveLength(1);
    expect(ids).toContain('empty-4');
    expect(ids).not.toContain('empty-5');
    expect(ids).not.toContain('empty-6');
    expect(ids).toContain('full-4');
    expect(ids).not.toContain('full-5');
    expect(ids).not.toContain('invalid-zero');
    expect(ids).not.toContain('invalid-nan');
    expect(ids).not.toContain('no-availability');
  });

  it('isolates distribution and daily insight failures', async () => {
    mockSources();
    buildHomeDistributionMock.mockImplementation(() => {
      throw new Error('distribution failed');
    });
    selectDailyInsightMock.mockImplementation(() => {
      throw new Error('insight failed');
    });

    const data = await loadHomePageData();

    expect(data.distribution).toBeNull();
    expect(data.featuredInsight).toBeNull();
    expect(data.featuredInsightMonthKey).toBeNull();
    expect(data.mostUsedStations).toEqual([]);
  });
});
