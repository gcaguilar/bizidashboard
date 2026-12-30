import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Insight, InsightsCatalog } from '@/lib/insights/types';

const {
  getCachedPublicInsightsMock,
  getStationSeoRowsMock,
  fetchAlertsMock,
  fetchSharedDatasetSnapshotMock,
  fetchStatusMock,
  fetchComparableNetworkBaselineMock,
} = vi.hoisted(() => ({
  getCachedPublicInsightsMock: vi.fn(),
  getStationSeoRowsMock: vi.fn(),
  fetchAlertsMock: vi.fn(),
  fetchSharedDatasetSnapshotMock: vi.fn(),
  fetchStatusMock: vi.fn(),
  fetchComparableNetworkBaselineMock: vi.fn(),
}));

vi.mock('@/lib/insights/catalog', () => ({
  getCachedPublicInsights: getCachedPublicInsightsMock,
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
const UPDATED_AT = '2026-04-15T09:59:00.000Z';

const insight: Insight = {
  id: 'zaragoza:2026-03:weekend-pattern-2026-03',
  cityId: 'zaragoza',
  slug: 'weekend-pattern-2026-03',
  type: 'weekend_pattern',
  title: 'Patrón de prueba',
  summary: 'Resumen de prueba',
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

function catalog(): InsightsCatalog {
  return {
    schemaVersion: 1,
    cityId: 'zaragoza',
    targetMonthKey: '2026-03',
    generatedAt: '2026-04-05T12:00:00.000Z',
    dataVersion: 'abc',
    methodologyVersion: 'insights-v1',
    insights: [insight],
    stats: { total: 1, indexable: 1, byType: { weekend_pattern: 1 } },
  };
}

describe('home featured insight', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    getCachedPublicInsightsMock.mockReset();
    getStationSeoRowsMock.mockReset();
    fetchAlertsMock.mockReset();
    fetchSharedDatasetSnapshotMock.mockReset();
    fetchStatusMock.mockReset();
    fetchComparableNetworkBaselineMock.mockReset();

    getStationSeoRowsMock.mockResolvedValue([]);
    fetchStatusMock.mockResolvedValue({
      quality: { freshness: { lastUpdated: UPDATED_AT } },
      pipeline: { healthStatus: 'healthy' },
    });
    fetchSharedDatasetSnapshotMock.mockResolvedValue({
      coverage: { totalDays: 1 },
      lastUpdated: { lastSampleAt: UPDATED_AT },
    });
    fetchAlertsMock.mockResolvedValue({ limit: 20, alerts: [], generatedAt: UPDATED_AT });
    fetchComparableNetworkBaselineMock.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('uses the cache-only public catalog and exposes its month for links', async () => {
    getCachedPublicInsightsMock.mockResolvedValue(catalog());

    const data = await loadHomePageData('en');

    expect(getCachedPublicInsightsMock).toHaveBeenCalledWith();
    expect(data.featuredInsight).toEqual(insight);
    expect(data.featuredInsightMonthKey).toBe('2026-03');
  });

  it('has no featured insight when the public cache is unavailable or empty', async () => {
    getCachedPublicInsightsMock.mockResolvedValue(null);

    const data = await loadHomePageData('en');

    expect(data.featuredInsight).toBeNull();
    expect(data.featuredInsightMonthKey).toBeNull();
  });
});
