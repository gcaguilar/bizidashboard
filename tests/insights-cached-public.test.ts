import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Insight, InsightsCatalog } from '@/lib/insights/types';

const { getCachedJsonMock, setCachedJsonMock, deleteCachedJsonMock, withCacheMock } = vi.hoisted(() => ({
  getCachedJsonMock: vi.fn(),
  setCachedJsonMock: vi.fn(),
  deleteCachedJsonMock: vi.fn(),
  withCacheMock: vi.fn(),
}));

vi.mock('@/lib/cache/cache', () => ({
  getCachedJson: getCachedJsonMock,
  setCachedJson: setCachedJsonMock,
  deleteCachedJson: deleteCachedJsonMock,
  withCache: withCacheMock,
}));

import { getCachedPublicInsights, insightsCatalogCacheKey } from '@/lib/insights/catalog';
import { DEFAULT_INSIGHTS_CONFIG } from '@/lib/insights/config';

const NOW = new Date('2026-04-15T10:00:00.000Z');
const MONTH_KEY = '2026-03';

function makeInsight(overrides: Partial<Insight> = {}): Insight {
  return {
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
    ...overrides,
  };
}

function makeCatalog(overrides: Partial<InsightsCatalog> = {}): InsightsCatalog {
  const indexable = makeInsight();
  const nonIndexable = makeInsight({ slug: 'non-indexable', indexable: false });
  return {
    schemaVersion: 1,
    cityId: 'zaragoza',
    targetMonthKey: MONTH_KEY,
    generatedAt: NOW.toISOString(),
    dataVersion: 'abc',
    methodologyVersion: 'insights-v1',
    insights: [indexable, nonIndexable],
    stats: { total: 2, indexable: 1, byType: { weekend_pattern: 2 } },
    ...overrides,
  };
}

describe('getCachedPublicInsights', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    getCachedJsonMock.mockReset();
    setCachedJsonMock.mockReset();
    deleteCachedJsonMock.mockReset();
    withCacheMock.mockReset();
    getCachedJsonMock.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads only the cached catalog and never regenerates or writes when cache is empty', async () => {
    const result = await getCachedPublicInsights();

    expect(result).toBeNull();
    expect(getCachedJsonMock).toHaveBeenCalledTimes(1);
    expect(getCachedJsonMock).toHaveBeenCalledWith(
      insightsCatalogCacheKey('zaragoza', MONTH_KEY, DEFAULT_INSIGHTS_CONFIG)
    );
    expect(setCachedJsonMock).not.toHaveBeenCalled();
    expect(withCacheMock).not.toHaveBeenCalled();
    expect(deleteCachedJsonMock).not.toHaveBeenCalled();
  });

  it('returns only indexable insights and recomputes public stats', async () => {
    getCachedJsonMock.mockResolvedValue(makeCatalog());

    const result = await getCachedPublicInsights();

    expect(result).not.toBeNull();
    expect(result?.insights).toHaveLength(1);
    expect(result?.insights.every((insight) => insight.indexable)).toBe(true);
    expect(result?.stats).toEqual({
      total: 1,
      indexable: 1,
      byType: { weekend_pattern: 1 },
    });
    expect(result?.targetMonthKey).toBe(MONTH_KEY);
    expect(setCachedJsonMock).not.toHaveBeenCalled();
    expect(withCacheMock).not.toHaveBeenCalled();
  });

  it('returns null for degraded catalogs', async () => {
    getCachedJsonMock.mockResolvedValue(makeCatalog({ degraded: true }));

    await expect(getCachedPublicInsights()).resolves.toBeNull();
  });

  it('returns null when the catalog has no indexable insights', async () => {
    getCachedJsonMock.mockResolvedValue(
      makeCatalog({
        insights: [makeInsight({ indexable: false })],
        stats: { total: 1, indexable: 0, byType: { weekend_pattern: 1 } },
      })
    );

    await expect(getCachedPublicInsights()).resolves.toBeNull();
  });

  it('returns null for catalogs from another city, month or schema', async () => {
    getCachedJsonMock.mockResolvedValueOnce(makeCatalog({ cityId: 'other-city' }));
    await expect(getCachedPublicInsights()).resolves.toBeNull();

    getCachedJsonMock.mockResolvedValueOnce(makeCatalog({ targetMonthKey: '2026-04' }));
    await expect(getCachedPublicInsights()).resolves.toBeNull();

    getCachedJsonMock.mockResolvedValueOnce(makeCatalog({ schemaVersion: 2 }));
    await expect(getCachedPublicInsights()).resolves.toBeNull();
  });

  it('does not serve a freshly closed month before the seal grace period', async () => {
    vi.setSystemTime(new Date('2026-04-01T01:00:00.000Z'));
    getCachedJsonMock.mockResolvedValue(makeCatalog());

    await expect(getCachedPublicInsights()).resolves.toBeNull();
    expect(getCachedJsonMock).not.toHaveBeenCalled();
  });
});
