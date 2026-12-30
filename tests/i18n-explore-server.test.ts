import { beforeEach, describe, expect, it, vi } from 'vitest';

const { searchGlobalContentMock, fetchAvailableDataMonthsMock, getCachedPublicInsightsMock } =
  vi.hoisted(() => ({
    searchGlobalContentMock: vi.fn(),
    fetchAvailableDataMonthsMock: vi.fn(),
    getCachedPublicInsightsMock: vi.fn(),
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

vi.mock('@/lib/api', () => ({
  fetchAvailableDataMonths: fetchAvailableDataMonthsMock,
}));

vi.mock('@/lib/global-search', () => ({
  searchGlobalContent: searchGlobalContentMock,
}));

vi.mock('@/lib/insights/catalog', () => ({
  getCachedPublicInsights: getCachedPublicInsightsMock,
}));

import { getExploreLoaderData } from '@/server-functions/explorar';
import { getSiteUrl } from '@/lib/site';

beforeEach(() => {
  searchGlobalContentMock.mockReset();
  fetchAvailableDataMonthsMock.mockReset();
  getCachedPublicInsightsMock.mockReset();
  getCachedPublicInsightsMock.mockResolvedValue(null);
  fetchAvailableDataMonthsMock.mockResolvedValue({
    months: ['2026-11', '2026-10'],
    generatedAt: '2026-12-30T12:00:00.000Z',
  });
  searchGlobalContentMock.mockResolvedValue({
    query: 'plaza',
    normalizedQuery: 'plaza',
    totalMatches: 2,
    groups: [
      {
        id: 'destinations',
        title: 'Destinations',
        emptyLabel: 'No destinations match this search.',
        results: [
          {
            id: 'destination:plaza-del-pilar',
            group: 'destinations',
            title: 'Plaza del Pilar',
            description: 'Central square',
            href: '/destinos/plaza-del-pilar',
            badge: 'Destination',
            score: 120,
            keywords: [],
          },
        ],
      },
      {
        id: 'pages',
        title: 'Pages and tools',
        emptyLabel: 'No relevant public pages match this search.',
        results: [
          {
            id: 'page:compare',
            group: 'pages',
            title: 'Comparator',
            description: 'Compare',
            href: '/comparar?dimension=stations',
            badge: 'Comparator',
            score: 90,
            keywords: [],
          },
          {
            id: 'page:explore',
            group: 'pages',
            title: 'Explore',
            description: 'Explore',
            href: '/explorar',
            badge: 'Page',
            score: 80,
            keywords: [],
          },
        ],
      },
    ],
  });
});

describe('explore server loader i18n', () => {
  it('defaults to Spanish and keeps the canonical Spanish paths', async () => {
    const data = await getExploreLoaderData();
    expect(data.locale).toBe('es');
    expect(data.breadcrumbs.map((item) => item.label)).toEqual(['Inicio', 'Explorar']);
    expect(data.breadcrumbs[1]?.href).toBe('/explorar');
    expect(data.sections[0]?.title).toBe('Operación y lectura rápida');
    expect(data.sections.flatMap((section) => section.items).some((item) => item.href === '/comparar')).toBe(
      true,
    );
    expect(data.latestMonth).toBe('2026-11');
    expect(data.structuredData['@graph'][1]).toMatchObject({
      name: 'Hub Explorar Zaragoza',
      url: `${getSiteUrl()}/explorar`,
      inLanguage: 'es',
    });
  });

  it('returns English copy and localized hrefs when locale is en', async () => {
    const data = await getExploreLoaderData({
      data: { q: 'plaza', locale: 'en' },
    });

    expect(data.locale).toBe('en');
    expect(searchGlobalContentMock).toHaveBeenCalledWith('plaza', undefined, 'en');
    expect(data.breadcrumbs.map((item) => item.label)).toEqual(['Home', 'Explore']);
    expect(data.breadcrumbs[1]?.href).toBe('/en/explorar');
    expect(data.sections[0]?.title).toBe('Operations and quick reading');
    const allItems = data.sections.flatMap((section) => section.items);
    expect(allItems.some((item) => item.href === '/comparar')).toBe(false);
    expect(allItems.some((item) => item.href === '/en/comparar')).toBe(true);
    expect(allItems.find((item) => item.id === 'compare')?.href).toBe('/en/comparar');

    const results = data.searchResults?.groups.flatMap((group) => group.results) ?? [];
    expect(results.find((result) => result.id === 'destination:plaza-del-pilar')?.href).toBe(
      '/en/destinos/plaza-del-pilar',
    );
    expect(results.find((result) => result.id === 'page:compare')?.href).toBe(
      '/en/comparar?dimension=stations',
    );
    expect(results.find((result) => result.id === 'page:explore')?.href).toBe('/en/explorar');

    const graph = data.structuredData['@graph'] as Array<Record<string, any>>;
    expect(graph[1]).toMatchObject({
      '@type': 'CollectionPage',
      name: 'Explore hub Zaragoza',
      description: 'Public index of analysis, comparison, maps, history and mobility tools.',
      url: `${getSiteUrl()}/en/explorar`,
      inLanguage: 'en',
    });
    expect(graph[1]?.hasPart.some((item: { url: string }) => item.url.endsWith('/en/comparar'))).toBe(true);
  });

  it('localizes event and insight search result copy in English', async () => {
    const insight = {
      id: 'zaragoza:2026-03:weekend-pattern-2026-03',
      cityId: 'zaragoza',
      slug: 'weekend-pattern-2026-03',
      type: 'weekend_pattern',
      title: 'Título español',
      summary: 'Resumen español',
      interpretation: 'Interpretación',
      methodology: 'Metodología',
      copyEn: {
        title: 'English insight title',
        summary: 'English insight summary',
        interpretation: 'English insight interpretation',
        methodology: 'English insight methodology',
      },
      entityType: 'network',
      entityId: 'zaragoza',
      entityName: 'Test network',
      districtSlug: null,
      metric: 'weekend_weekday_activity_gap',
      value: 42,
      baselineValue: 30,
      variation: 0.4,
      variationKind: 'ratio',
      unit: 'index',
      periodStart: '2026-03-01T00:00:00.000Z',
      periodEnd: '2026-03-31T23:59:59.999Z',
      comparisonStart: null,
      comparisonEnd: null,
      coverage: {
        coveredDays: 31,
        expectedDays: 31,
        sampleCount: 100,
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
    };
    getCachedPublicInsightsMock.mockResolvedValue({
      targetMonthKey: '2026-03',
      degraded: false,
      insights: [insight],
    });
    searchGlobalContentMock.mockResolvedValueOnce({
      query: 'pilar',
      normalizedQuery: 'pilar',
      totalMatches: 2,
      groups: [
        {
          id: 'events',
          title: 'Events',
          emptyLabel: 'No events match this search.',
          results: [
            {
              id: 'event:2026:fiestas-del-pilar',
              group: 'events',
              title: 'Fiestas del Pilar (2026)',
              description: 'Fechas en español',
              href: '/eventos/2026/fiestas-del-pilar',
              badge: 'Event',
              score: 100,
              keywords: [],
            },
          ],
        },
        {
          id: 'insights',
          title: 'Discoveries',
          emptyLabel: 'No discoveries match this search.',
          results: [
            {
              id: 'insight:zaragoza:2026-03:weekend-pattern-2026-03',
              group: 'insights',
              title: 'Título español',
              description: 'Resumen español',
              href: '/descubre/2026/03/weekend-pattern-2026-03',
              badge: 'Patrón',
              score: 90,
              keywords: [],
            },
          ],
        },
      ],
    });

    const data = await getExploreLoaderData({ data: { q: 'pilar', locale: 'en' } });
    const results = data.searchResults?.groups.flatMap((group) => group.results) ?? [];
    const event = results.find((result) => result.id === 'event:2026:fiestas-del-pilar')!;
    expect(event.title).toBe('Fiestas del Pilar (2026)');
    expect(event.description).toContain('October 2026');
    expect(event.description).toContain('Festival');
    expect(event.description).toContain("Zaragoza's patron saint festivities");
    expect(event.description).not.toContain('Fechas en español');
    expect(event.href).toBe('/en/eventos/2026/fiestas-del-pilar');

    const item = results.find(
      (result) => result.id === 'insight:zaragoza:2026-03:weekend-pattern-2026-03',
    )!;
    expect(item.title).toBe('English insight title');
    expect(item.description).toBe('English insight summary Weekend pattern.');
    expect(item.badge).toBe('Weekend pattern');
    expect(item.href).toBe('/en/descubre/2026/03/weekend-pattern-2026-03');
  });
});
