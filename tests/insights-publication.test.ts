import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Insight, InsightsCatalog, InsightType } from '@/lib/insights/types';

const {
  getInsightsCatalogMock,
  getCachedPublicInsightsMock,
  getInsightBySlugMock,
  getFeaturedInsightMock,
} = vi.hoisted(() => ({
  getInsightsCatalogMock: vi.fn(),
  getCachedPublicInsightsMock: vi.fn(),
  getInsightBySlugMock: vi.fn(),
  getFeaturedInsightMock: vi.fn(),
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

vi.mock('@/lib/insights/catalog', () => ({
  getInsightsCatalog: getInsightsCatalogMock,
  getCachedPublicInsights: getCachedPublicInsightsMock,
  getInsightBySlug: getInsightBySlugMock,
  getFeaturedInsight: getFeaturedInsightMock,
}));

import { getHttpErrorStatus, isClientError } from '@/lib/http-error';
import {
  getFeaturedInsightData,
  getInsightDetailData,
  getInsightsIndexData,
} from '@/server-functions/insights';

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

function makeCatalog(
  insights: Insight[] = [makeInsight()],
  overrides: Partial<InsightsCatalog> = {}
): InsightsCatalog {
  return {
    schemaVersion: 1,
    cityId: 'zaragoza',
    targetMonthKey: '2026-03',
    generatedAt: '2026-04-05T12:00:00.000Z',
    dataVersion: 'abc',
    methodologyVersion: 'insights-v1',
    insights,
    stats: {
      total: insights.length,
      indexable: insights.filter((insight) => insight.indexable).length,
      byType: {},
    },
    ...overrides,
  };
}

beforeEach(() => {
  getInsightsCatalogMock.mockReset();
  getCachedPublicInsightsMock.mockReset();
  getInsightBySlugMock.mockReset();
  getFeaturedInsightMock.mockReset();
});

describe('insights publication server functions', () => {
  it('hides every finding from a degraded catalog on the index', async () => {
    getInsightsCatalogMock.mockResolvedValue(
      makeCatalog([makeInsight()], { degraded: true })
    );

    const data = await getInsightsIndexData({ data: {} });

    expect(data.degraded).toBe(true);
    expect(data.insights).toEqual([]);
    expect(data.featured).toBeNull();
    expect(data.hasAnyInsights).toBe(false);
    expect(data.catalog.insights).toEqual([]);
    expect(data.catalog.stats).toEqual({ total: 0, indexable: 0, byType: {} });
    expect(data.facets.every((facet) => facet.count === 0)).toBe(true);
    expect(data.facets.every((facet) => facet.indexableCount === 0)).toBe(true);
  });

  it('selects featured only from indexable insights in the active filter', async () => {
    const nonIndexable = makeInsight({
      id: 'a-non-indexable',
      slug: 'a-non-indexable',
      type: 'station_improvement',
      indexable: false,
    });
    const indexableSelected = makeInsight({
      id: 'a-indexable',
      slug: 'a-indexable',
      type: 'station_improvement',
      indexable: true,
    });
    const indexableOther = makeInsight({
      id: 'b-indexable',
      slug: 'b-indexable',
      type: 'weekend_pattern',
      indexable: true,
    });
    getInsightsCatalogMock.mockResolvedValue(
      makeCatalog([nonIndexable, indexableSelected, indexableOther])
    );

    const all = await getInsightsIndexData({ data: {} });
    expect(all.featured?.id).toBe(indexableSelected.id);

    const filtered = await getInsightsIndexData({
      data: { type: 'station_improvement' },
    });
    expect(filtered.insights.map((insight) => insight.id)).toEqual([
      nonIndexable.id,
      indexableSelected.id,
    ]);
    expect(filtered.featured?.id).toBe(indexableSelected.id);

    getInsightsCatalogMock.mockResolvedValue(makeCatalog([nonIndexable]));
    const noFeatured = await getInsightsIndexData({
      data: { type: 'station_improvement' as InsightType },
    });
    expect(noFeatured.featured).toBeNull();
  });

  it('distinguishes a degraded catalog failure from a real missing slug', async () => {
    getInsightsCatalogMock.mockResolvedValueOnce(
      makeCatalog([makeInsight()], { degraded: true })
    );
    const temporary = await getInsightDetailData({
      data: { year: '2026', month: '03', slug: 'weekend-pattern-2026-03' },
    }).then(
      () => null,
      (error: unknown) => error
    );
    expect(temporary).not.toBeNull();
    expect(temporary).not.toMatchObject({ isNotFound: true });
    expect(getHttpErrorStatus(temporary)).toBe(503);
    expect(isClientError(temporary)).toBe(false);
    expect((temporary as Error).message).toContain('temporalmente');

    getInsightsCatalogMock.mockResolvedValueOnce(makeCatalog([makeInsight()]));
    const missing = await getInsightDetailData({
      data: { year: '2026', month: '03', slug: 'no-existe' },
    }).then(
      () => null,
      (error: unknown) => error
    );
    expect(missing).toMatchObject({ isNotFound: true });
  });

  it('never regenerates arbitrary months from the detail loader', async () => {
    const outside = await getInsightDetailData({
      data: { year: '2020', month: '01', slug: 'weekend-pattern-2026-03' },
    }).then(
      () => null,
      (error: unknown) => error
    );
    expect(outside).toMatchObject({ isNotFound: true });
    expect(getInsightsCatalogMock).not.toHaveBeenCalled();

    getInsightsCatalogMock.mockResolvedValue(makeCatalog([makeInsight()]));
    await getInsightDetailData({
      data: { year: '2026', month: '03', slug: 'weekend-pattern-2026-03' },
    });
    expect(getInsightsCatalogMock).toHaveBeenCalledWith({
      monthKey: '2026-03',
      readOnly: true,
    });
  });

  it('returns only the detail payload needed by the page, without the full catalog', async () => {
    const main = makeInsight();
    const related = makeInsight({
      id: 'related',
      slug: 'related',
      type: 'weekend_pattern',
      title: 'Relacionado',
    });
    const fullCatalog = makeCatalog([main, related]);
    getInsightsCatalogMock.mockResolvedValue(fullCatalog);

    const data = await getInsightDetailData({
      data: { year: '2026', month: '03', slug: main.slug },
    });

    expect(Object.keys(data).sort()).toEqual([
      'generatedAt',
      'insight',
      'monthKey',
      'relatedInsights',
    ]);
    expect(data).toEqual({
      insight: main,
      monthKey: '2026-03',
      relatedInsights: [related],
      generatedAt: fullCatalog.generatedAt,
    });
    expect('catalog' in data).toBe(false);
  });

  it('serves the integrations featured insight from the public cache only', async () => {
    const nonIndexable = makeInsight({ id: 'draft', slug: 'draft', indexable: false });
    const indexable = makeInsight({ id: 'cached', slug: 'cached', indexable: true });
    getCachedPublicInsightsMock.mockResolvedValue(
      makeCatalog([nonIndexable, indexable])
    );

    await expect(getFeaturedInsightData()).resolves.toEqual(indexable);
    expect(getCachedPublicInsightsMock).toHaveBeenCalledTimes(1);
    expect(getInsightsCatalogMock).not.toHaveBeenCalled();
    expect(getInsightBySlugMock).not.toHaveBeenCalled();
    expect(getFeaturedInsightMock).not.toHaveBeenCalled();

    getCachedPublicInsightsMock.mockResolvedValueOnce(null);
    await expect(getFeaturedInsightData()).resolves.toBeNull();
  });
});
