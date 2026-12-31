import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  locale: 'es' as 'es' | 'en',
  pathname: '/descubre',
  publicHref: '/descubre',
}));

vi.mock('@/lib/i18n/use-locale', async () => {
  const { createTranslator } = await import('@/lib/i18n/messages');
  return {
    useLocale: () => state.locale,
    useT: () => ({
      locale: state.locale,
      t: createTranslator(state.locale),
    }),
  };
});

vi.mock('@tanstack/react-router', async () => {
  const actual =
    await vi.importActual<typeof import('@tanstack/react-router')>(
      '@tanstack/react-router'
    );
  return {
    ...actual,
    useLocation: () => ({
      pathname: state.pathname,
      publicHref: state.publicHref,
    }),
  };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    className,
    ctaEvent: _ctaEvent,
    navigationEvent: _navigationEvent,
    entitySelectEvent: _entitySelectEvent,
    trackingEvent: _trackingEvent,
    ...props
  }: {
    children: ReactNode;
    href?: string;
    className?: string;
    ctaEvent?: unknown;
    navigationEvent?: unknown;
    entitySelectEvent?: unknown;
    trackingEvent?: unknown;
    [key: string]: unknown;
  }) => (
    <a href={href} className={className} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/app/_components/PublicPageViewTracker', () => ({
  PublicPageViewTracker: () => null,
}));

const { getInsightsIndexDataMock, getInsightDetailDataMock } = vi.hoisted(() => ({
  getInsightsIndexDataMock: vi.fn(),
  getInsightDetailDataMock: vi.fn(),
}));

vi.mock('@/server-functions/insights', () => ({
  getInsightsIndexData: getInsightsIndexDataMock,
  getInsightDetailData: getInsightDetailDataMock,
  getFeaturedInsightData: vi.fn(),
}));

import { Route as InsightsIndexRoute } from '@/app/descubre/index';
import { Route as InsightDetailRoute } from '@/app/descubre.$year.$month.$slug';
import { InsightsIndexView } from '@/app/descubre/insights-index-view';
import {
  InsightDetailNotFoundView,
  InsightDetailView,
} from '@/app/descubre/insight-detail-view';
import {
  buildInsightsIndexHref,
  countInsightsByCategory,
  excludeFeaturedInsight,
  filterInsightList,
  getInsightCategory,
  getInsightPeriodMonths,
  orderDiverseInsightList,
  selectFeaturedInsight,
  type InsightCategory,
} from '@/app/descubre/insight-filters';
import { sanitizeInsightChart } from '@/app/descubre/insight-chart';
import type { Insight, InsightsCatalog } from '@/lib/insights/types';
import type { InsightsIndexData } from '@/server-functions/insights';

function makeInsight(overrides: Partial<Insight> = {}): Insight {
  return {
    id: 'zaragoza:2026-07:station-a',
    cityId: 'zaragoza',
    slug: 'station-a',
    type: 'station_improvement',
    title: 'La estación A gana actividad',
    summary: 'Resumen único de la estación A.',
    interpretation: 'Interpretación única de la estación A.',
    methodology: 'Método único de la estación A.',
    copyEn: {
      title: 'Station A gains activity',
      summary: 'Unique summary for station A.',
      interpretation: 'Unique interpretation for station A.',
      methodology: 'Unique method for station A.',
      windowLabel: 'Window of 365 days: 1 July 2025 to 30 June 2026.',
    },
    entityType: 'station',
    entityId: '101',
    entityName: 'Estación A',
    districtSlug: 'centro',
    metric: 'station_daily_activity_index',
    value: 120,
    baselineValue: 100,
    variation: 0.2,
    variationKind: 'ratio',
    unit: 'index',
    periodStart: '2026-07-01T00:00:00.000Z',
    periodEnd: '2026-07-31T23:59:59.999Z',
    comparisonStart: '2026-06-01T00:00:00.000Z',
    comparisonEnd: '2026-06-30T23:59:59.999Z',
    coverage: {
      coveredDays: 31,
      expectedDays: 31,
      sampleCount: 6200,
      isComplete: true,
      label: 'periodo completo',
      labelEn: 'complete period',
    },
    relevanceScore: 80,
    noveltyScore: 60,
    magnitudeScore: 50,
    methodologyVersion: 'insights-v1',
    dataVersion: 'abc',
    status: 'published',
    generatedAt: '2026-08-05T12:00:00.000Z',
    publishedAt: '2026-08-05T12:00:00.000Z',
    updatedAt: '2026-08-05T12:00:00.000Z',
    indexable: true,
    chart: {
      kind: 'bar',
      title: 'Actividad media por día activo',
      titleEn: 'Average activity per active day',
      unit: 'index',
      points: [
        { label: 'junio de 2026', labelEn: 'June 2026', value: 100 },
        { label: 'julio de 2026', labelEn: 'July 2026', value: 120 },
      ],
    },
    related: [
      { kind: 'district', id: 'centro', label: 'Centro', labelEn: 'Centro' },
      { kind: 'report', id: '2026-07', label: 'Informe de julio de 2026', labelEn: 'Report for July 2026' },
    ],
    windowLabel: null,
    ...overrides,
  };
}

function makeCatalog(insights: Insight[]): InsightsCatalog {
  return {
    schemaVersion: 1,
    cityId: 'zaragoza',
    targetMonthKey: '2026-07',
    generatedAt: '2026-08-05T12:00:00.000Z',
    dataVersion: 'abc',
    methodologyVersion: 'insights-v1',
    insights,
    stats: {
      total: insights.length,
      indexable: insights.filter((insight) => insight.indexable).length,
      byType: {},
    },
  };
}

const featuredStation = makeInsight({ id: 'featured', slug: 'featured', title: 'Destacado de prueba' });
const secondStation = makeInsight({
  id: 'second-station',
  slug: 'second-station',
  title: 'Segunda estación',
  entityId: '102',
  entityName: 'Estación B',
  variation: 0.1,
});
const districtInsight = makeInsight({
  id: 'district',
  slug: 'district',
  type: 'district_improvement',
  title: 'Barrio con mejora',
  entityType: 'district',
  entityId: 'centro',
  entityName: 'Centro',
  districtSlug: 'centro',
  baselineValue: 80,
  variation: 0.25,
});
const networkInsight = makeInsight({
  id: 'weekend',
  slug: 'weekend',
  type: 'weekend_pattern',
  title: 'Fin de semana atípico',
  entityType: 'network',
  entityId: 'zaragoza',
  entityName: 'zaragoza',
  districtSlug: null,
  periodStart: '2026-06-01T00:00:00.000Z',
  periodEnd: '2026-06-30T23:59:59.999Z',
  comparisonStart: null,
  comparisonEnd: null,
  chart: {
    kind: 'line',
    title: 'Serie vacía',
    points: [],
  },
  related: [],
});

function makeIndexData(
  overrides: Partial<
    InsightsIndexData & {
      selectedCategory: InsightCategory | null;
      selectedPeriod: string | null;
    }
  > = {}
): InsightsIndexData & {
  selectedCategory: InsightCategory | null;
  selectedPeriod: string | null;
} {
  const all = [featuredStation, secondStation, districtInsight, networkInsight];
  const catalog = makeCatalog(all);
  return {
    catalog,
    insights: all,
    featured: featuredStation,
    facets: [
      {
        type: 'station_improvement',
        label: 'Mejora en estación',
        description: 'Estaciones que ganan actividad.',
        count: 2,
        indexableCount: 2,
      },
      {
        type: 'district_improvement',
        label: 'Mejora en barrio',
        description: 'Barrios con cambio.',
        count: 1,
        indexableCount: 1,
      },
      {
        type: 'weekend_pattern',
        label: 'Patrón de fin de semana',
        description: 'Diferencia semanal.',
        count: 1,
        indexableCount: 1,
      },
    ],
    selectedType: null,
    selectedCategory: null,
    selectedPeriod: null,
    monthKey: '2026-07',
    generatedAt: '2026-08-05T12:00:00.000Z',
    degraded: false,
    hasAnyInsights: true,
    ...overrides,
  };
}

beforeEach(() => {
  state.locale = 'es';
  state.pathname = '/descubre';
  state.publicHref = '/descubre';
  getInsightsIndexDataMock.mockReset();
  getInsightDetailDataMock.mockReset();
});

describe('insight filter and diversity helpers', () => {
  it('groups every type into a citizen category', () => {
    expect(getInsightCategory('station_improvement')).toBe('estaciones');
    expect(getInsightCategory('longest_empty')).toBe('estaciones');
    expect(getInsightCategory('district_improvement')).toBe('barrios');
    expect(getInsightCategory('year_comparison')).toBe('red');
    expect(getInsightCategory('event_impact')).toBe('calendario');
    expect(countInsightsByCategory([featuredStation, districtInsight, networkInsight])).toEqual({
      estaciones: 1,
      barrios: 1,
      red: 1,
      calendario: 0,
    });
  });

  it('filters by category, period and type and removes duplicate ids or slugs', () => {
    const duplicate = makeInsight({ id: 'featured-copy', slug: 'featured' });
    const filtered = filterInsightList(
      [featuredStation, duplicate, secondStation, districtInsight, networkInsight],
      { category: 'estaciones', period: '2026-07' }
    );
    expect(filtered.map((item) => item.id)).toEqual([
      'featured',
      'second-station',
    ]);
    expect(
      filterInsightList([featuredStation, districtInsight], { type: 'district_improvement' }).map(
        (item) => item.id
      )
    ).toEqual(['district']);
    expect(getInsightPeriodMonths([featuredStation, networkInsight])).toEqual([
      '2026-07',
      '2026-06',
    ]);
  });

  it('orders a diverse list without adjacent repeated types or entities when avoidable', () => {
    const repeatedTypeA = makeInsight({ id: 'a1', slug: 'a1', entityId: '1' });
    const repeatedTypeB = makeInsight({ id: 'a2', slug: 'a2', entityId: '2' });
    const repeatedTypeC = makeInsight({ id: 'a3', slug: 'a3', entityId: '3' });
    const ordered = orderDiverseInsightList([
      repeatedTypeA,
      repeatedTypeB,
      repeatedTypeC,
      districtInsight,
      networkInsight,
    ]);
    for (let index = 1; index < ordered.length; index += 1) {
      const previous = ordered[index - 1]!;
      const current = ordered[index]!;
      expect(
        current.type !== previous.type ||
          current.entityType !== previous.entityType ||
          current.entityId !== previous.entityId
      ).toBe(true);
    }
  });

  it('selects one featured insight and excludes it from the list by id or slug', () => {
    const featured = selectFeaturedInsight([featuredStation, secondStation]);
    expect(featured?.id).toBe('featured');
    expect(
      excludeFeaturedInsight(
        [featuredStation, secondStation, makeInsight({ id: 'other', slug: 'featured' })],
        featured
      ).map((item) => item.id)
    ).toEqual(['second-station']);
  });

  it('builds shareable URLs preserving filters and keeping legacy tipo-only URLs', () => {
    expect(buildInsightsIndexHref()).toBe('/descubre');
    expect(buildInsightsIndexHref({ type: 'night_activity' })).toBe(
      '/descubre?tipo=night_activity'
    );
    expect(
      buildInsightsIndexHref({
        type: 'district_improvement',
        category: 'barrios',
        period: '2026-07',
      })
    ).toBe(
      '/descubre?tipo=district_improvement&categoria=barrios&periodo=2026-07'
    );
  });
});

describe('insights route filters, loaders and SEO', () => {
  it('validates category and period while keeping the legacy tipo filter', () => {
    const validate = (
      InsightsIndexRoute as unknown as {
        options: { validateSearch: (search: Record<string, unknown>) => Record<string, unknown> };
      }
    ).options.validateSearch;
    expect(
      validate({
        tipo: 'night_activity',
        categoria: 'red',
        periodo: '2026-07',
      })
    ).toEqual({
      tipo: 'night_activity',
      categoria: 'red',
      periodo: '2026-07',
    });
    expect(validate({ tipo: 'nope', categoria: 'nope', periodo: '2026-13' })).toEqual({
      tipo: undefined,
    });
  });

  it('passes the legacy type call to the server and returns selected filters from deps', async () => {
    getInsightsIndexDataMock.mockResolvedValue(makeIndexData());
    const loader = (
      InsightsIndexRoute as unknown as {
        options: {
          loader: (context: {
            deps: Record<string, unknown>;
            context?: { locale?: 'es' | 'en' };
          }) => Promise<Record<string, unknown>>;
        };
      }
    ).options.loader;

    const enriched = await loader({
      deps: { type: null, category: 'barrios', period: '2026-07' },
      context: { locale: 'en' },
    });
    expect(getInsightsIndexDataMock).toHaveBeenLastCalledWith({
      data: { type: undefined, locale: 'en' },
    });
    expect(enriched.selectedCategory).toBe('barrios');
    expect(enriched.selectedPeriod).toBe('2026-07');
  });

  it('noindexes category and period filtered views while keeping canonical /descubre', () => {
    const head = (
      InsightsIndexRoute as unknown as {
        options: {
          head: (context: Record<string, unknown>) => {
            meta: Array<Record<string, string>>;
            links: Array<{ rel: string; href: string }>;
          };
        };
      }
    ).options.head;
    const baseData = {
      degraded: false,
      featured: featuredStation,
      selectedType: null,
      selectedCategory: null,
      selectedPeriod: null,
    };
    const robots = (context: Record<string, unknown>) =>
      head(context).meta.find((entry) => entry.name === 'robots')?.content;

    expect(robots({ loaderData: baseData })).not.toContain('noindex');
    expect(robots({ loaderData: { ...baseData, selectedCategory: 'barrios' } })).toBe(
      'noindex, follow'
    );
    const periodHead = head({
      loaderData: { ...baseData, selectedPeriod: '2026-07' },
    });
    expect(periodHead.meta.find((entry) => entry.name === 'robots')?.content).toBe(
      'noindex, follow'
    );
    expect(
      periodHead.links.find((link) => link.rel === 'canonical')?.href
    ).toContain('/descubre');
  });
});

describe('insights index view', () => {
  it('shows a featured insight once, a diverse list, category/period filters and real charts only', () => {
    const html = renderToStaticMarkup(
      <InsightsIndexView data={makeIndexData()} />
    );

    expect(html).toContain('<h1');
    expect(html).toContain('Destacado de prueba');
    expect(html.match(/href="\/descubre\/2026\/07\/featured"/g) ?? []).toHaveLength(1);
    expect(html).toContain('Segunda estación');
    expect(html).toContain('Barrio con mejora');
    expect(html).toContain('Fin de semana atípico');

    expect(html).toContain('aria-label="Filtrar descubrimientos por categoría"');
    expect(html).toContain('aria-label="Filtrar descubrimientos por periodo"');
    expect(html).toContain('categoria=estaciones');
    expect(html).toContain('periodo=2026-06');
    expect(html).toContain('Sigue explorando');

    expect(html).toContain('<svg role="img"');
    expect(html).toContain('Ver tabla de valores');
    expect(html).not.toContain('Serie vacía');

    expect(html).not.toMatch(/indexad|determinista|agregad|puerta de calidad/i);
  });

  it('applies category and period filters and offers recovery when empty', () => {
    const html = renderToStaticMarkup(
      <InsightsIndexView
        data={makeIndexData({
          selectedCategory: 'barrios',
          selectedPeriod: '2026-07',
        })}
      />
    );
    expect(html).toContain('Barrio con mejora');
    expect(html).not.toContain('Segunda estación');
    expect(html).toContain('Barrio con mejora');
    expect(html.match(/href="\/descubre\/2026\/07\/district"/g) ?? []).toHaveLength(1);

    const empty = renderToStaticMarkup(
      <InsightsIndexView
        data={makeIndexData({
          selectedCategory: 'barrios',
          selectedPeriod: '2026-06',
        })}
      />
    );
    expect(empty).toContain('Sin hallazgos de este tipo en 2026-07');
    expect(empty).toContain('href="/descubre"');
  });

  it('renders English labels and keeps category/period URLs localized later by RelatedContent', () => {
    state.locale = 'en';
    const html = renderToStaticMarkup(
      <InsightsIndexView data={makeIndexData()} />
    );
    expect(html).toContain('Discoveries from');
    expect(html).toContain('Filter by category');
    expect(html).toContain('Filter by period');
    expect(html).not.toContain('Filtrar por categoría');
    expect(html).not.toContain('Filtrar por periodo');
  });
});

describe('insight detail view', () => {
  const baseData = {
    insight: makeInsight(),
    monthKey: '2026-07',
    relatedInsights: [
      makeInsight({
        id: 'related',
        slug: 'related',
        title: 'Descubrimiento relacionado',
      }),
    ],
    generatedAt: '2026-08-05T12:00:00.000Z',
  };

  it('renders an editorial detail without repeating summary or interpretation', () => {
    state.pathname = '/descubre/2026/07/station-a';
    state.publicHref = '/descubre/2026/07/station-a';
    const html = renderToStaticMarkup(
      <InsightDetailView data={baseData} />
    );

    expect(html.match(/Resumen único de la estación A\./g) ?? []).toHaveLength(1);
    expect(html.match(/Interpretación única de la estación A\./g) ?? []).toHaveLength(1);
    expect(html.match(/Método único de la estación A\./g) ?? []).toHaveLength(1);
    expect(html).toContain('Interpretación');
    expect(html).toContain('Cobertura y metodología');
    expect(html).toContain('Límites de la lectura');
    expect(html).toContain('Fuentes y enlaces');
    expect(html).toContain('Compartir');
    expect(html).toContain('Todos los descubrimientos');
  });

  it('explains 31 vs 30 days, identifies each figure period and names the denominator', () => {
    const html = renderToStaticMarkup(
      <InsightDetailView data={baseData} />
    );
    expect(html).toContain('Periodo de la cifra:');
    expect(html).toContain('(31 días)');
    expect(html).toContain('Periodo de referencia:');
    expect(html).toContain('Denominador de la variación');
    expect(html).toContain('31 días');
    expect(html).toContain('30 días');
    expect(html).toContain('Para no mezclar meses de 31 y 30 días');
    expect(html).toContain('valor de referencia');
  });

  it('uses RelatedContent with real links and accessible chart table, hiding empty charts', () => {
    const html = renderToStaticMarkup(
      <InsightDetailView data={baseData} />
    );
    expect(html).toContain('href="/estadisticas/estaciones/101"');
    expect(html).toContain('href="/estadisticas/barrios/centro"');
    expect(html).toContain('href="/informes/2026-07"');
    expect(html).toContain('href="/descubre/2026/07/related"');
    expect(html).toContain('Entidades y contexto relacionados');
    expect(html).toContain('Otros descubrimientos relacionados');
    expect(html).toContain('<svg role="img"');
    expect(html).toContain('<table');
    expect(html).toContain('Tabla de valores de Actividad media por día activo');
    expect(html).not.toContain('href="undefined"');
    expect(html).not.toContain('href=""');

    const withoutChart = renderToStaticMarkup(
      <InsightDetailView
        data={{
          ...baseData,
          insight: makeInsight({
            chart: { kind: 'line', title: 'Sin datos', points: [] },
          }),
        }}
      />
    );
    expect(withoutChart).not.toContain('<svg role="img"');
    expect(withoutChart).not.toContain('Sin datos</span>');
  });

  it('renders English detail copy without leaking Spanish and keeps localized links', () => {
    state.locale = 'en';
    state.pathname = '/descubre/2026/07/station-a';
    state.publicHref = '/en/descubre/2026/07/station-a';
    const html = renderToStaticMarkup(
      <InsightDetailView data={baseData} />
    );
    expect(html).toContain('Unique summary for station A.');
    expect(html).toContain('The main figure covers 31 days');
    expect(html).toContain('and the reference covers 30 days');
    expect(html).toContain('Limits of this reading');
    expect(html).toContain('href="/en/estadisticas/estaciones/101"');
    expect(html).toContain('href="/en/informes/2026-07"');
    expect(html).not.toContain('Resumen único');
    expect(html).not.toContain('Interpretación única');
  });

  it('renders a localized not-found page with recovery links', () => {
    state.locale = 'es';
    const html = renderToStaticMarkup(
      <InsightDetailNotFoundView year="2026" month="07" slug="missing" />
    );
    expect(html).toContain('No encontramos este descubrimiento');
    expect(html).toContain('href="/descubre"');
    expect(html).toContain('href="/informes"');
  });

  it('detail route keeps canonical detail head behavior', () => {
    const head = (
      InsightDetailRoute as unknown as {
        options: {
          head: (context: Record<string, unknown>) => {
            title?: string;
            meta: Array<Record<string, string>>;
          };
        };
      }
    ).options.head;
    const result = head({
      params: { year: '2026', month: '07', slug: 'station-a' },
      loaderData: baseData,
      match: { context: { locale: 'es' } },
    });
    expect(result.title).toContain('La estación A gana actividad');
    expect(result.meta.find((entry) => entry.name === 'robots')?.content).not.toContain('noindex');
  });
});

describe('chart sanitizer and category metadata', () => {
  it('requires two real finite points before drawing a chart', () => {
    expect(sanitizeInsightChart(null)).toBeNull();
    expect(
      sanitizeInsightChart({
        kind: 'bar',
        title: 'Uno solo',
        points: [{ label: 'A', value: 1 }],
      })
    ).toBeNull();
    expect(
      sanitizeInsightChart({
        kind: 'bar',
        title: 'Con huecos',
        points: [
          { label: 'A', value: 1 },
          { label: 'B', value: Number.NaN },
          { label: '', value: 2 },
          { label: 'C', value: 3 },
        ],
      })?.points.map((point) => point.label)
    ).toEqual(['A', 'C']);
  });
});
