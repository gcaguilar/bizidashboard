import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Insight, InsightsCatalog } from '@/lib/insights/types';

const { getInsightsCatalogMock } = vi.hoisted(() => ({
  getInsightsCatalogMock: vi.fn(),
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
  getCachedPublicInsights: vi.fn(),
  getInsightBySlug: vi.fn(),
  getFeaturedInsight: vi.fn(),
}));

import { getHttpErrorStatus } from '@/lib/http-error';
import {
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
    copyEn: {
      title: 'Test pattern',
      summary: 'Test summary',
      interpretation: 'Test interpretation',
      methodology: 'Test methodology',
    },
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
      labelEn: 'complete period',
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
});

describe('insights server functions locale support', () => {
  it('returns English facets when the index loader requests en', async () => {
    getInsightsCatalogMock.mockResolvedValue(makeCatalog());
    const data = await getInsightsIndexData({ data: { locale: 'en' } });
    const weekend = data.facets.find((facet) => facet.type === 'weekend_pattern')!;
    expect(weekend.label).toBe('Weekend pattern');
    expect(weekend.description).toBe(
      'Difference in activity between weekdays and weekends.'
    );
  });

  it('keeps Spanish facets by default', async () => {
    getInsightsCatalogMock.mockResolvedValue(makeCatalog());
    const data = await getInsightsIndexData({ data: {} });
    const weekend = data.facets.find((facet) => facet.type === 'weekend_pattern')!;
    expect(weekend.label).toBe('Patrón de fin de semana');
  });

  it('localizes temporary 503 and missing-slug errors in English', async () => {
    getInsightsCatalogMock.mockResolvedValueOnce(
      makeCatalog([makeInsight()], { degraded: true })
    );
    const temporary = await getInsightDetailData({
      data: {
        year: '2026',
        month: '03',
        slug: 'weekend-pattern-2026-03',
        locale: 'en',
      },
    }).then(
      () => null,
      (error: unknown) => error
    );
    expect(getHttpErrorStatus(temporary)).toBe(503);
    expect((temporary as Error).message).toContain('temporarily');

    getInsightsCatalogMock.mockResolvedValueOnce(makeCatalog([makeInsight()]));
    const missing = await getInsightDetailData({
      data: {
        year: '2026',
        month: '03',
        slug: 'missing',
        locale: 'en',
      },
    }).then(
      () => null,
      (error: unknown) => error
    );
    expect(missing).toMatchObject({ isNotFound: true });
    expect(
      (missing as { data?: { description?: string } }).data?.description
    ).toBe('No published sheet exists for that slug in the selected month.');
  });
});
