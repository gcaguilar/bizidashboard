import { beforeEach, describe, expect, it, vi } from 'vitest';
import { growthOgPath } from '@/lib/growth-og';
import { buildLocaleAlternates, localizedUrl } from '@/lib/i18n/seo';
import { getDefaultSocialImagePath, getSiteUrl } from '@/lib/site';
import { appRoutes } from '@/lib/routes';
import type { Insight } from '@/lib/insights/types';

const { getInsightsIndexDataMock, getInsightDetailDataMock } = vi.hoisted(() => ({
  getInsightsIndexDataMock: vi.fn(),
  getInsightDetailDataMock: vi.fn(),
}));

vi.mock('@/server-functions/insights', () => ({
  getInsightsIndexData: getInsightsIndexDataMock,
  getInsightDetailData: getInsightDetailDataMock,
}));

import { Route as InsightsIndexRoute } from '@/app/descubre/index';
import { Route as InsightDetailRoute } from '@/app/descubre.$year.$month.$slug';

type Head = {
  title: string;
  meta: Array<Record<string, string>>;
  links: Array<{ rel: string; href: string; hreflang?: string }>;
};

const loaderOf = (route: unknown) =>
  (route as { options: { loader: (context: unknown) => Promise<unknown> } })
    .options.loader;
const headOf = (route: unknown) =>
  (route as { options: { head: (context: unknown) => Head } }).options.head;

function makeInsight(overrides: Partial<Insight> = {}): Insight {
  return {
    id: 'zaragoza:2026-03:weekend-pattern-2026-03',
    cityId: 'zaragoza',
    slug: 'weekend-pattern-2026-03',
    type: 'weekend_pattern',
    title: 'Título español del hallazgo',
    summary: 'Resumen español del hallazgo',
    interpretation: 'Interpretación española del hallazgo',
    methodology: 'Metodología española del hallazgo',
    copyEn: {
      title: 'English finding title',
      summary: 'English finding summary',
      interpretation: 'English finding interpretation',
      methodology: 'English finding methodology',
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

function metaContent(head: Head, key: 'name' | 'property', value: string): string | undefined {
  return head.meta.find((entry) => entry[key] === value)?.content;
}

beforeEach(() => {
  getInsightsIndexDataMock.mockReset();
  getInsightDetailDataMock.mockReset();
});

describe('insight loaders accept locale from route context', () => {
  it('passes the locale to the server functions and defaults to Spanish', async () => {
    getInsightsIndexDataMock.mockResolvedValue({});
    getInsightDetailDataMock.mockResolvedValue({ insight: makeInsight() });

    await loaderOf(InsightsIndexRoute)({
      deps: { type: null },
      context: { locale: 'en' },
    });
    expect(getInsightsIndexDataMock).toHaveBeenLastCalledWith({
      data: { type: undefined, locale: 'en' },
    });

    await loaderOf(InsightsIndexRoute)({ deps: { type: 'night_activity' } });
    expect(getInsightsIndexDataMock).toHaveBeenLastCalledWith({
      data: { type: 'night_activity', locale: 'es' },
    });

    await loaderOf(InsightDetailRoute)({
      params: { year: '2026', month: '03', slug: 'weekend-pattern-2026-03' },
      context: { locale: 'en' },
    });
    expect(getInsightDetailDataMock).toHaveBeenLastCalledWith({
      data: {
        year: '2026',
        month: '03',
        slug: 'weekend-pattern-2026-03',
        locale: 'en',
      },
    });

    await loaderOf(InsightDetailRoute)({
      params: { year: '2026', month: '03', slug: 'weekend-pattern-2026-03' },
    });
    expect(getInsightDetailDataMock).toHaveBeenLastCalledWith({
      data: {
        year: '2026',
        month: '03',
        slug: 'weekend-pattern-2026-03',
        locale: 'es',
      },
    });
  });

  it('returns a notFound with localized copy when the insight is missing', async () => {
    getInsightDetailDataMock.mockResolvedValue({ insight: null });
    const error = await loaderOf(InsightDetailRoute)({
      params: { year: '2026', month: '03', slug: 'missing' },
      context: { locale: 'en' },
    }).then(
      () => null,
      (reason: unknown) => reason
    );
    expect(error).toMatchObject({ isNotFound: true });
    expect(
      (error as { data?: { description?: string } }).data?.description
    ).toContain('There is no published sheet');
  });
});

describe('insight metadata keeps canonical, hreflang, dynamic OG and indexability rules', () => {
  it('builds the English index head with localized title, description and locale meta', () => {
    const head = headOf(InsightsIndexRoute)({
      loaderData: {
        selectedType: 'night_activity',
        degraded: false,
        featured: makeInsight({ indexable: true }),
      },
      match: { context: { locale: 'en' } },
    });

    expect(metaContent(head, 'name', 'description')).toContain(
      'Share of night activity in total movements.'
    );
    expect(head.title).toContain('Night activity');
    expect(head.title).toContain('Discoveries from');
    expect(metaContent(head, 'property', 'og:locale')).toBe('en_US');
    expect(head.links).toEqual([
      { rel: 'canonical', href: localizedUrl(appRoutes.insights(), 'en') },
      ...buildLocaleAlternates(appRoutes.insights()),
    ]);
  });

  it('marks filtered, degraded and non-indexable index views as noindex', () => {
    const base = {
      match: { context: { locale: 'en' } },
      loaderData: {
        selectedType: null,
        degraded: false,
        featured: makeInsight({ indexable: true }),
      },
    };
    expect(
      metaContent(headOf(InsightsIndexRoute)(base), 'name', 'robots')
    ).not.toContain('noindex');

    expect(
      metaContent(
        headOf(InsightsIndexRoute)({
          ...base,
          loaderData: { ...base.loaderData, degraded: true },
        }),
        'name',
        'robots'
      )
    ).toBe('noindex, follow');

    expect(
      metaContent(
        headOf(InsightsIndexRoute)({
          ...base,
          loaderData: {
            ...base.loaderData,
            featured: makeInsight({ indexable: false }),
          },
        }),
        'name',
        'robots'
      )
    ).toBe('noindex, follow');

    expect(
      metaContent(
        headOf(InsightsIndexRoute)({
          ...base,
          loaderData: { ...base.loaderData, selectedType: 'night_activity' },
        }),
        'name',
        'robots'
      )
    ).toBe('noindex, follow');
  });

  it('serves English detail metadata, dynamic OG and indexability robots', () => {
    const insight = makeInsight();
    const head = headOf(InsightDetailRoute)({
      params: { year: '2026', month: '03', slug: insight.slug },
      loaderData: {
        insight,
        monthKey: '2026-03',
        relatedInsights: [],
        generatedAt: insight.generatedAt,
      },
      match: { context: { locale: 'en' } },
    });
    const path = appRoutes.insight('2026', '03', insight.slug);
    expect(head.title).toBe('English finding title | BiciDashboard');
    expect(metaContent(head, 'name', 'description')).toBe(
      'English finding summary'
    );
    expect(metaContent(head, 'property', 'og:locale')).toBe('en_US');
    expect(metaContent(head, 'property', 'article:section')).toBe(
      'Weekend pattern'
    );
    expect(metaContent(head, 'name', 'robots')).not.toContain('noindex');
    expect(metaContent(head, 'property', 'og:image')).toBe(
      `${getSiteUrl()}${growthOgPath('insight', `2026/03/${insight.slug}`, 'en')}`
    );
    expect(head.links).toEqual([
      { rel: 'canonical', href: localizedUrl(path, 'en') },
      ...buildLocaleAlternates(path),
    ]);

    const noindexHead = headOf(InsightDetailRoute)({
      params: { year: '2026', month: '03', slug: insight.slug },
      loaderData: {
        insight: makeInsight({ indexable: false }),
        monthKey: '2026-03',
        relatedInsights: [],
        generatedAt: insight.generatedAt,
      },
      match: { context: { locale: 'en' } },
    });
    expect(metaContent(noindexHead, 'name', 'robots')).toBe('noindex, follow');
  });

  it('serves an English not-found head with noindex and the default social image', () => {
    const head = headOf(InsightDetailRoute)({
      params: { year: '2026', month: '03', slug: 'missing' },
      match: { context: { locale: 'en' } },
    });
    expect(head.title).toBe('Discovery not found | BiciDashboard');
    expect(metaContent(head, 'name', 'description')).toContain(
      'We could not find this discovery'
    );
    expect(metaContent(head, 'property', 'og:locale')).toBe('en_US');
    expect(metaContent(head, 'name', 'robots')).toBe('noindex, follow');
    expect(metaContent(head, 'property', 'og:image')).toBe(
      `${getSiteUrl()}${getDefaultSocialImagePath()}`
    );
  });
});
