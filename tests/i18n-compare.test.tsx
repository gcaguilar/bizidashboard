import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const { getCompareHubLoaderDataMock, locationState } = vi.hoisted(() => ({
  getCompareHubLoaderDataMock: vi.fn(),
  locationState: { pathname: '/comparar', publicHref: '/comparar' },
}));

vi.mock('@/server-functions/comparar', () => ({
  getCompareHubLoaderData: getCompareHubLoaderDataMock,
}));

vi.mock('@tanstack/react-router', async () => {
  const actual =
    await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    useNavigate: () => () => undefined,
    useLocation: () => ({ ...locationState }),
  };
});

vi.mock('@/components/layout/page-shell', () => ({
  PageShell: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', { 'data-page-shell': 'true' }, children),
}));

vi.mock('@/app/_components/PublicPageViewTracker', () => ({
  PublicPageViewTracker: () => null,
}));

vi.mock('@/app/_components/ObservatoryEventTracker', () => ({
  ObservatoryEventTracker: () => null,
}));

vi.mock('@/app/_components/SiteBreadcrumbs', () => ({
  SiteBreadcrumbs: ({ items }: { items: Array<{ label: string; href?: string | null }> }) =>
    React.createElement(
      'nav',
      { 'data-breadcrumbs': 'true' },
      items.map((item) => React.createElement('span', { key: item.label }, item.label)),
    ),
}));

vi.mock('@/app/_components/PublicSearchForm', () => ({
  PublicSearchForm: () => React.createElement('form', { 'data-search': 'true' }),
}));

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ children, href }: { children: React.ReactNode; href?: string }) =>
    React.createElement('a', { href }, children),
}));

vi.mock('@/lib/route-error-reporting', () => ({
  RouteErrorReporter: () => null,
}));

import {
  Route as CompareRoute,
  ComparePageContent,
  CompareErrorPage,
} from '@/app/comparar';
import { CompareHubContent } from '@/app/comparar/_components/CompareHubContent';
import { compareMessages, translateCompare } from '@/lib/i18n/compare';
import { buildLocalizedComparisonVerdict } from '@/lib/i18n/compare-verdict';
import {
  COMPARE_EXPLORE_TRANSLATED_ROUTE_PATTERNS,
  COMPARE_TRANSLATED_ROUTE_PATTERNS,
  localizeComparePath,
} from '@/lib/i18n/compare-routes';
import { localizeGrowthPublicPath } from '@/lib/i18n/compare-routes';
import { isTranslatedPath, localizePathname, type Locale } from '@/lib/i18n/locales';
import { getSiteUrl } from '@/lib/site';
import { buildComparisonHubViewModel } from '@/lib/comparison-hub-builders';
import type { ComparisonHubData } from '@/lib/comparison-hub';

type Head = {
  title: string;
  meta: Array<Record<string, string>>;
  links: Array<{ rel: string; href: string; hreflang?: string }>;
};
type HeadFn = (context: unknown) => Head;
const headOf = (route: unknown): HeadFn =>
  (route as { options: { head: HeadFn } }).options.head;
const loaderOf = (route: unknown) =>
  (route as { options: { loader: (ctx: unknown) => Promise<unknown> } }).options.loader;

function placeholders(value: string): string[] {
  return (value.match(/\{\w+\}/g) ?? []).sort();
}

describe('compare dictionary', () => {
  it('keeps English keys and placeholders aligned with Spanish', () => {
    const es = compareMessages.es as Record<string, string>;
    const en = compareMessages.en as Record<string, string>;
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    for (const [key, spanish] of Object.entries(es)) {
      expect(en[key], key).toBeTruthy();
      expect(placeholders(en[key]!), key).toEqual(placeholders(spanish));
    }
  });

  it('falls back to Spanish and interpolates params', () => {
    const en = compareMessages.en as Record<string, string>;
    const original = en['compare.card.station.title'];
    delete en['compare.card.station.title'];
    try {
      expect(translateCompare('en', 'compare.card.station.title')).toBe(
        compareMessages.es['compare.card.station.title'],
      );
    } finally {
      en['compare.card.station.title'] = original;
    }
    expect(
      translateCompare('en', 'compare.panel.chipOptions', { count: 4, dimension: 'stations' }),
    ).toBe('4 options in stations');
  });
});

describe('compare English route patterns and metadata', () => {
  it('exposes the /comparar pattern and localizes compare paths and permanent links', () => {
    expect(COMPARE_TRANSLATED_ROUTE_PATTERNS.some((pattern) => pattern.test('/comparar'))).toBe(true);
    expect(COMPARE_TRANSLATED_ROUTE_PATTERNS.some((pattern) => pattern.test('/comparar/extra'))).toBe(
      false,
    );
    expect(COMPARE_EXPLORE_TRANSLATED_ROUTE_PATTERNS).toHaveLength(2);
    expect(localizeComparePath('/comparar?dimension=stations&left=101&right=102', 'en')).toBe(
      '/en/comparar?dimension=stations&left=101&right=102',
    );
    expect(localizeComparePath('/comparar/barrios/centro/delicias', 'en')).toBe(
      '/en/comparar/barrios/centro/delicias',
    );
    expect(localizeComparePath('/en/comparar', 'en')).toBe('/en/comparar');
    expect(localizeComparePath('/comparar', 'es')).toBe('/comparar');
    expect(localizeGrowthPublicPath('/dashboard', 'en')).toBe('/dashboard');
    if (!isTranslatedPath('/comparar')) {
      expect(localizePathname('/comparar', 'en')).toBe('/comparar');
    }
  });

  it('builds English head metadata with canonical, hreflang and noindex', () => {
    const head = headOf(CompareRoute)({ match: { context: { locale: 'en' } } });
    expect(head.title).toContain('Compare stations and districts in');
    expect(head.meta).toContainEqual({ name: 'robots', content: 'noindex, follow' });
    expect(head.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
    expect(head.meta).toContainEqual({ property: 'og:locale:alternate', content: 'es_ES' });
    expect(head.meta).toContainEqual({
      property: 'og:url',
      content: `${getSiteUrl()}/en/comparar`,
    });
    expect(head.links.find((link) => link.rel === 'canonical')).toEqual({
      rel: 'canonical',
      href: `${getSiteUrl()}/en/comparar`,
    });
    expect(head.links.some((link) => link.hreflang === 'en' && link.href.endsWith('/en/comparar'))).toBe(
      true,
    );
    expect(head.links.some((link) => link.hreflang === 'es' && link.href.endsWith('/comparar'))).toBe(
      true,
    );
  });

  it('keeps the Spanish head canonical and noindex', () => {
    const head = headOf(CompareRoute)({ match: { context: { locale: 'es' } } });
    expect(head.title).toContain('Comparar estaciones y barrios de');
    expect(head.meta).toContainEqual({ name: 'robots', content: 'noindex, follow' });
    expect(head.meta).toContainEqual({ property: 'og:locale', content: 'es_ES' });
    expect(head.links.find((link) => link.rel === 'canonical')?.href).toBe(
      `${getSiteUrl()}/comparar`,
    );
  });

  it('forwards the route locale to the server loader and defaults to Spanish', async () => {
    getCompareHubLoaderDataMock.mockResolvedValue({});
    await loaderOf(CompareRoute)({ context: { locale: 'en' as Locale } });
    expect(getCompareHubLoaderDataMock).toHaveBeenLastCalledWith({
      data: { locale: 'en' },
    });
    await loaderOf(CompareRoute)({});
    expect(getCompareHubLoaderDataMock).toHaveBeenLastCalledWith({
      data: { locale: 'es' },
    });
  });
});

describe('compare builder and verdict in English', () => {
  function buildInput() {
    return {
      stations: [
        {
          id: '101',
          name: 'Plaza España',
          bikesAvailable: 9,
          capacity: 20,
          anchorsFree: 11,
          lat: 41.65,
          lon: -0.88,
          recordedAt: '2026-04-01T14:35:00.000Z',
        },
        {
          id: '102',
          name: 'Paraninfo',
          bikesAvailable: 4,
          capacity: 18,
          anchorsFree: 14,
          lat: 41.66,
          lon: -0.89,
          recordedAt: '2026-04-01T14:30:00.000Z',
        },
      ],
      turnoverRankings: [
        { stationId: '101', turnoverScore: 12.4 },
        { stationId: '102', turnoverScore: 9.2 },
      ],
      availabilityRankings: [
        { stationId: '101', emptyHours: 1.2, fullHours: 0.8 },
        { stationId: '102', emptyHours: 2.1, fullHours: 0.4 },
      ],
      districtRows: [
        {
          slug: 'centro',
          name: 'Centro',
          stationCount: 2,
          bikesAvailable: 13,
          anchorsFree: 25,
          capacity: 38,
          avgTurnover: 10.8,
          avgAvailabilityRisk: 2.3,
          topStations: [],
        },
        {
          slug: 'romareda',
          name: 'Romareda',
          stationCount: 1,
          bikesAvailable: 6,
          anchorsFree: 12,
          capacity: 18,
          avgTurnover: 4.1,
          avgAvailabilityRisk: 1.1,
          topStations: [],
        },
      ],
      monthlySeries: [
        { monthKey: '2026-02', demandScore: 1000, avgOccupancy: 0.48, activeStations: 270, sampleCount: 900 },
        { monthKey: '2026-03', demandScore: 1200, avgOccupancy: 0.52, activeStations: 276, sampleCount: 950 },
      ],
      recentDemand: Array.from({ length: 59 }).map((_, index) => ({
        day: new Date(Date.UTC(2026, 1, index + 1)).toISOString().slice(0, 10),
        demandScore: 100 + index,
        avgOccupancy: 0.4 + index * 0.001,
        sampleCount: 50 + index,
      })),
      hourlyProfile: [
        { hour: 8, avgOccupancy: 0.38, avgBikesAvailable: 5, sampleCount: 100 },
        { hour: 18, avgOccupancy: 0.72, avgBikesAvailable: 12, sampleCount: 100 },
      ],
      historyRows: Array.from({ length: 14 }).map((_, index) => ({
        day: `2026-03-${String(index + 1).padStart(2, '0')}`,
        demandScore: 80 + index,
        avgOccupancy: 0.45,
        balanceIndex: 0.75 + index * 0.002,
        sampleCount: 60 + index,
      })),
      datasetCoverageDays: 90,
      stationHourlyProfiles: [
        {
          stationId: '101',
          hour: 8,
          avgBikes: 1,
          avgAnchors: 19,
          avgOccupancy: 0.05,
          sampleCount: 10,
          emptyShare: 0.8,
          fullShare: 0,
        },
        {
          stationId: '101',
          hour: 18,
          avgBikes: 12,
          avgAnchors: 8,
          avgOccupancy: 0.6,
          sampleCount: 10,
          emptyShare: 0,
          fullShare: 0,
        },
      ],
      stationDailyDemand: Array.from({ length: 14 }, (_, index) => ({
        stationId: '101',
        day: `2026-03-${String(index + 1).padStart(2, '0')}`,
        demandScore: 100 + index,
        avgOccupancy: 0.5,
        sampleCount: 10,
      })),
      stationDistricts: [
        { stationId: '101', districtSlug: 'centro', districtName: 'Centro' },
        { stationId: '102', districtSlug: 'romareda', districtName: 'Romareda' },
      ],
      cityName: 'Zaragoza',
      comparisonNow: '2026-04-01T14:35:00.000Z',
      latestMonth: '2026-03',
      previousMonth: '2026-02',
      recentPayload: null,
      latestMonthPayload: null,
      previousMonthPayload: null,
    };
  }

  it('builds English sections, cards, dimensions, metrics and localized links', () => {
    const { interactive, sections } = buildComparisonHubViewModel(buildInput(), 'en');
    expect(sections.map((section) => section.title)).toEqual([
      'Operational comparisons',
      'Historical comparisons',
      'Detected changes',
    ]);
    const current = sections[0]!;
    const stationCard = current.cards.find((card) => card.id === 'station-vs-station')!;
    expect(stationCard.title).toBe('Station vs station');
    expect(stationCard.eyebrow).toBe('Operational comparison');
    expect(stationCard.summary).toContain('leads relative use');
    expect(stationCard.metricA).toContain('turnover');
    expect(stationCard.metricA).toContain('bikes');
    expect(stationCard.delta).toContain('Activity gap');
    expect(stationCard.note).toContain('problem hours');

    const districtCard = current.cards.find((card) => card.id === 'district-vs-district')!;
    expect(districtCard.title).toBe('District vs district');
    expect(districtCard.metricA).toContain('activity points');
    expect(districtCard.metricA).toContain('stations');
    expect(districtCard.href).toBe('/en/estadisticas/barrios');

    const monthCard = sections[1]!.cards.find((card) => card.id === 'month-vs-month')!;
    expect(monthCard.title).toBe('Month vs month');
    expect(monthCard.summary).toContain('March 2026');
    expect(monthCard.summary).toContain('February 2026');
    expect(monthCard.note).toContain('days available');
    expect(monthCard.note).toContain('Both months are closed and have complete coverage.');
    expect(monthCard.href).toBe('/en/informes');
    expect(monthCard.delta).toContain('Comparable activity index');

    expect(interactive.dimensions.map((dimension) => dimension.label)).toEqual([
      'Stations',
      'Districts',
      'Months',
      'Years',
      'Hours',
      'Periods',
    ]);
    const stationDimension = interactive.dimensions[0]!;
    expect(stationDimension.description).toContain('Compare two specific stations');
    expect(stationDimension.options[0]?.primaryLabel).toBe('Turnover');
    expect(stationDimension.options[0]?.note).toContain('Last sample');
    expect(stationDimension.options[0]?.bands?.[0]?.label).toBe('Dawn');
    expect(stationDimension.options[0]?.metrics?.map((metric) => metric.label)).toEqual([
      'Available bikes (average)',
      'Free docks (average)',
      'Hours without service',
      'Tension per dock',
    ]);
    expect(interactive.dimensions[1]?.options[0]?.label).toBe('Zaragoza average');
    expect(interactive.presets.map((preset) => preset.label)).toEqual([
      'Station A vs its nearest alternative',
      'A district vs the Zaragoza average',
      'Today vs same weekday last week',
      'Stations saved on this device',
    ]);
    expect(interactive.dimensions.find((dimension) => dimension.id === 'months')?.options[0]?.label).toBe(
      'March 2026',
    );
    expect(interactive.dimensions.find((dimension) => dimension.id === 'months')?.options[0]?.href).toBe(
      '/en/informes/2026-03',
    );
  });

  it('localizes the citizen verdict in English while preserving the Spanish default', () => {
    const input = buildInput();
    const { interactive } = buildComparisonHubViewModel(input, 'es');
    const stationDimension = interactive.dimensions.find((dimension) => dimension.id === 'stations')!;
    const left = stationDimension.options[0]!;
    const right = stationDimension.options[1]!;
    const en = buildLocalizedComparisonVerdict(
      { dimensionId: 'stations', left, right },
      'en',
    );
    expect(en?.headline).toContain('Plaza España');
    expect(en?.headline).toMatch(/more (activity|rotation)|ahead of/);
    expect(en?.recommendation).toContain('For your trips');
    expect(JSON.stringify(en)).not.toContain('Para tus desplazamientos');
    const es = buildLocalizedComparisonVerdict({ dimensionId: 'stations', left, right });
    expect(es?.headline).toContain('Plaza España');
    expect(JSON.stringify(es)).not.toContain('For your trips');
  });
});

describe('compare page SSR in English', () => {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [],
  };
  const hubData: ComparisonHubData = {
    latestMonth: '2026-03',
    generatedAt: '2026-03-02T12:00:00.000Z',
    dataState: 'ok',
    interactive: { defaultDimensionId: null, dimensions: [], presets: [] },
    sections: [
      {
        id: 'historical',
        title: 'Historical comparisons',
        description: 'Comparable time slices.',
        cards: [
          {
            id: 'month-vs-month',
            eyebrow: 'Monthly change',
            title: 'Month vs month',
            summary: 'March 2026 is compared with February 2026.',
            metricA: 'March 2026: 200 activity points',
            metricB: 'February 2026: 10,000 activity points',
            delta: 'Comparable activity index +0%',
            href: '/en/informes',
          },
        ],
      },
    ],
  };

  it('renders the compare hub content in English with localized links', () => {
    const markup = renderToStaticMarkup(
      React.createElement(CompareHubContent, {
        data: hubData,
        initialQuery: {},
        locale: 'en',
      }),
    );
    expect(markup).toContain('More automatic comparisons');
    expect(markup).toContain('Readings that come pre-calculated');
    expect(markup).toContain('href="/en/informes"');
    expect(markup).toContain('Interactive comparator');
    expect(markup).not.toContain('Más comparativas automáticas');
    expect(markup).not.toContain('Lecturas que ya vienen calculadas');
  });

  it('renders the compare page shell in English with localized links', () => {
    const markup = renderToStaticMarkup(
      React.createElement(ComparePageContent, {
        breadcrumbs: [
          { label: 'Home', href: '/' },
          { label: 'Compare', href: '/en/comparar' },
        ],
        structuredData,
        comparisonData: hubData,
        search: { dimension: 'stations', left: '101', right: '102' },
        locale: 'en',
      }),
    );
    expect(markup).toContain('Interactive comparator');
    expect(markup).toContain('Choose two sides and compare them');
    expect(markup).toContain('See more detail on the map');
    expect(markup).toContain('Explore other tools');
    expect(markup).toContain('href="/en/explorar"');
    expect(markup).toContain('Interactive comparator');
    expect(markup).not.toContain('Asistente de comparación');
    expect(markup).not.toContain('Explorar otras herramientas');
  });

  it('renders the compare error page in English', () => {
    locationState.pathname = '/en/comparar';
    locationState.publicHref = '/en/comparar';
    const markup = renderToStaticMarkup(
      React.createElement(CompareErrorPage, { error: new Error('fail') }),
    );
    locationState.pathname = '/comparar';
    locationState.publicHref = '/comparar';
    expect(markup).toContain('Comparator unavailable');
    expect(markup).toContain('Could not load the comparator');
    expect(markup).toContain('Go to Explore');
    expect(markup).not.toContain('Comparador no disponible');
  });
});

describe('interactive compare panel in English', () => {
  it('renders English panel chrome, verdict, bands and localized share URL', async () => {
    const { InteractiveComparePanel } = await import(
      '@/app/comparar/_components/InteractiveComparePanel'
    );
    const data = {
      defaultDimensionId: 'stations' as const,
      dimensions: [
        {
          id: 'stations' as const,
          label: 'Stations',
          description: 'Compare stations.',
          primary: true,
          defaultLeftId: '101',
          defaultRightId: '102',
          options: [
            {
              id: '101',
              label: 'Plaza España (101)',
              href: '/dashboard/estaciones/101',
              primaryLabel: 'Turnover',
              primaryValue: 20,
              primaryDisplay: '20 activity points',
              secondaryLabel: 'Snapshot',
              secondaryDisplay: '10/20 bikes',
              tertiaryLabel: 'Hours without service',
              tertiaryDisplay: '1 h',
              note: 'Last sample 2026-04-01 14:35',
              metrics: [
                { key: 'bikes' as const, label: 'Available bikes (average)', value: '10 bikes' },
                { key: 'availability' as const, label: 'Hours without service', value: '1 h' },
              ],
              bands: [
                {
                  id: 'morning' as const,
                  label: 'Morning',
                  rangeLabel: '08–11',
                  avgBikes: 12,
                  avgAnchors: 8,
                  sampleCount: 10,
                  status: 'green' as const,
                  peakHour: null,
                },
              ],
              reliabilityScore: 0.9,
              lat: 41.65,
              lon: -0.88,
            },
            {
              id: '102',
              label: 'Plaza Aragón (102)',
              href: '/dashboard/estaciones/102',
              primaryLabel: 'Turnover',
              primaryValue: 14,
              primaryDisplay: '14 activity points',
              secondaryLabel: 'Snapshot',
              secondaryDisplay: '6/18 bikes',
              tertiaryLabel: 'Hours without service',
              tertiaryDisplay: '5 h',
              metrics: [
                { key: 'availability' as const, label: 'Hours without service', value: '5 h' },
              ],
              bands: [
                {
                  id: 'morning' as const,
                  label: 'Morning',
                  rangeLabel: '08–11',
                  avgBikes: 3,
                  avgAnchors: 15,
                  sampleCount: 10,
                  status: 'amber' as const,
                  peakHour: 8,
                },
              ],
              reliabilityScore: 0.6,
              lat: 41.66,
              lon: -0.89,
            },
          ],
        },
      ],
      presets: [
        {
          id: 'nearest-alternative' as const,
          emoji: '🔄',
          label: 'Station A vs its nearest alternative',
          description: 'Availability and reliability versus the nearest station.',
          dimensionId: 'stations' as const,
          leftId: '101',
          rightId: '102',
          requiresGeolocation: true,
        },
        {
          id: 'saved-stations' as const,
          emoji: '⭐',
          label: 'Stations saved on this device',
          description: 'Return to your frequent comparisons.',
          dimensionId: 'stations' as const,
          leftId: null,
          rightId: null,
          requiresFavorites: true,
        },
      ],
    };

    const markup = renderToStaticMarkup(
      React.createElement(InteractiveComparePanel, { data, initialQuery: {}, locale: 'en' }),
    );
    expect(markup).toContain('Interactive comparator');
    expect(markup).toContain('Choose two sides and compare them');
    expect(markup).toContain('2 Stations');
    expect(markup).toContain('Quick comparisons');
    expect(markup).toContain('Conclusion');
    expect(markup).toContain('Tidal effect by time band');
    expect(markup).toContain('Side A: select entity');
    expect(markup).toContain('Shareable URL');
    expect(markup).toContain('/en/comparar?dimension=stations&amp;left=101&amp;right=102');
    expect(markup).toContain('Copy link');
    expect(markup).toContain('Open this selection');
    expect(markup).toContain('Saved comparisons');
    expect(markup).toContain('Save this comparison');
    expect(markup).toContain('You have not saved any comparison yet');
    expect(markup).not.toContain('Comparador interactivo');
    expect(markup).not.toContain('Comparaciones guardadas');
    expect(markup).not.toContain('Lado A: seleccionar entidad');
    expect(markup).not.toContain('"/comparar?dimension=stations');
  });
});
