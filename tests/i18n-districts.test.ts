import React from 'react';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/server-functions/seo-details', () => ({
  getPublicDistrictPageData: vi.fn(),
  getPublicDistrictHubPageData: vi.fn(),
}));

vi.mock('@/server-functions/seo-landing', () => ({
  fetchSeoLandingData: vi.fn(),
}));

vi.mock('@/server-functions/district-comparison', () => ({
  getDistrictComparisonPageData: vi.fn(),
}));

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href?: string;
  }) => React.createElement('a', { href }, children),
}));

vi.mock('@/app/_components/ActivityIndexHint', () => ({
  ActivityIndexHint: () => React.createElement('span', { 'data-hint': 'activity' }, 'i'),
}));

vi.mock('@/app/_components/PublicPageViewTracker', () => ({
  PublicPageViewTracker: () => null,
}));

vi.mock('@/app/_components/SiteBreadcrumbs', () => ({
  SiteBreadcrumbs: ({
    items,
  }: {
    items: Array<{ label: string; href?: string | null }>;
  }) =>
    React.createElement(
      'nav',
      { 'data-breadcrumbs': 'true' },
      items.map((item) => React.createElement('span', { key: item.label }, item.label)),
    ),
}));

vi.mock('@/app/_components/ShareButton', () => ({
  ShareButton: ({
    title,
    url,
    text,
    locale,
  }: {
    title: string;
    url: string;
    text: string;
    locale?: string;
  }) =>
    React.createElement(
      'button',
      { 'data-share-url': url, 'data-share-locale': locale },
      `${title} | ${text}`,
    ),
}));

vi.mock('@/lib/route-error-reporting', () => ({
  RouteErrorReporter: () => null,
}));

import { Route as HubRoute, DistrictHubContent } from '@/app/estadisticas/barrios/index';
import {
  Route as DistrictRoute,
  DistrictDetailContent,
  DistrictErrorState,
  DistrictNotFoundState,
} from '@/app/estadisticas/barrios/$districtSlug';
import {
  Route as ComparisonRoute,
  DistrictComparisonContent,
  DistrictComparisonErrorContent,
  DistrictComparisonNotFoundContent,
} from '@/app/comparar_.barrios.$a.$b';
import {
  DistrictIndicatorsSection,
  DistrictMonthlyEvolutionSection,
  DistrictReliabilitySection,
} from '@/app/estadisticas/barrios/_components/DistrictInsightsSections';
import {
  formatDistrictDateLabel,
  formatDistrictDateTimeLabel,
  districtMessages,
  translateDistrict,
} from '@/lib/i18n/districts';
import {
  isTranslatedPath,
  localizePathname,
  type Locale,
} from '@/lib/i18n/locales';
import { localizedUrl } from '@/lib/i18n/seo';
import { formatDateLabel, formatDateTimeLabel } from '@/lib/format';
import { buildDistrictComparison } from '@/lib/district-comparison';
import { buildDistrictProfile } from '@/lib/district-reliability';
import { buildDistrictStructuredData } from '@/lib/seo-districts-structured-data';
import { appRoutes } from '@/lib/routes';
import { getSiteUrl } from '@/lib/site';
import type { DistrictSeoRow } from '@/lib/seo-districts';

type Head = {
  meta: Array<Record<string, string>>;
  links: Array<{ rel: string; href: string; hreflang?: string }>;
  title: string;
};
type HeadFn = (context: unknown) => Head;

const headOf = (route: unknown): HeadFn =>
  (route as { options: { head: HeadFn } }).options.head;

function placeholders(value: string): string[] {
  return (value.match(/\{\w+\}/g) ?? []).sort();
}

const SPANISH_COPY_FRAGMENTS = [
  'Ficha pública de barrio',
  'Resumen del barrio',
  'Estaciones destacadas',
  'Cómo aprovechar esta ficha',
  'Destinos en',
  'Otros barrios',
  'Comparar con',
  'Ver todos los barrios',
  'Bicis disponibles',
  'Huecos libres',
  'Índice de actividad medio',
  'No se pudo cargar',
  'Sin datos',
  'Snapshot caducado',
  'Generado:',
  'Cobertura',
  'Indicador',
  'Mediana ciudad',
  'Diferencia',
  'Muestra',
  'Fiabilidad experimental',
  'Puntuación experimental',
  'Fórmula:',
  'Aportación:',
  'Evolución mensual',
  'Ocupación',
  'Actividad media',
  'Tiempo con problemas',
  'Horas sin servicio',
  'Disponibilidad en hora punta',
  'Hora punta',
  'Periodo y limitaciones',
  'Cómo se calculan los indicadores',
  'Diferencias entre barrios',
  'Abrir comparador interactivo',
  'Comparativa compartible de barrios',
  'Comparativa de barrios',
  'Estaciones en total',
  'Barrios con datos',
  'Barrios destacados',
  'Actualizado ',
  'Abrir mapa avanzado',
  'Explorar estaciones',
  'últimos',
  'barrio',
  'estaciones',
  'bicis',
  'huecos',
  'caducado',
];

function expectNoSpanishCopy(markup: string) {
  // Internal Spanish route paths (e.g. /estadisticas/barrios) are stable by
  // design and are not translated copy, so strip URLs before checking.
  const text = markup
    .replace(/https?:\/\/[^"'\s<>]+/g, '')
    .replace(/\/(?:estadisticas|comparar|destinos|dashboard|metodologia)[^"'\s<>]*/g, '');
  for (const fragment of SPANISH_COPY_FRAGMENTS) {
    expect(text, fragment).not.toContain(fragment);
  }
}

const centroRow: DistrictSeoRow = {
  slug: 'centro',
  name: 'Centro',
  stationCount: 2,
  bikesAvailable: 10,
  anchorsFree: 20,
  capacity: 40,
  avgTurnover: 100,
  avgAvailabilityRisk: 4,
  topStations: [
    {
      stationId: 's1',
      stationName: 'Plaza Mayor',
      bikesAvailable: 4,
      anchorsFree: 8,
      capacity: 16,
      turnoverScore: 120,
      availabilityRisk: 3,
    },
  ],
};

const deliciasRow: DistrictSeoRow = {
  slug: 'delicias',
  name: 'Delicias',
  stationCount: 1,
  bikesAvailable: 5,
  anchorsFree: 5,
  capacity: 20,
  avgTurnover: 60,
  avgAvailabilityRisk: 6,
  topStations: [
    {
      stationId: 's3',
      stationName: 'Puerta del Sol',
      bikesAvailable: 5,
      anchorsFree: 5,
      capacity: 20,
      turnoverScore: 60,
      availabilityRisk: 6,
    },
  ],
};

const assignments = [
  { stationId: 's1', districtSlug: 'centro' },
  { stationId: 's2', districtSlug: 'centro' },
  { stationId: 's3', districtSlug: 'delicias' },
];

const hourlyProfiles = [
  { stationId: 's1', hour: 8, sampleCount: 40, emptyShare: 0.1, fullShare: 0.1 },
  { stationId: 's2', hour: 12, sampleCount: 40, emptyShare: 0.1, fullShare: 0.1 },
  { stationId: 's3', hour: 18, sampleCount: 40, emptyShare: 0.2, fullShare: 0.1 },
];

const dailyDemand = [
  { stationId: 's1', day: '2026-10-01', demandScore: 10, sampleCount: 2, avgOccupancy: 0.4 },
  { stationId: 's1', day: '2026-11-01', demandScore: 20, sampleCount: 2, avgOccupancy: 0.4 },
  { stationId: 's1', day: '2026-12-01', demandScore: 30, sampleCount: 2, avgOccupancy: 0.4 },
  { stationId: 's2', day: '2026-10-01', demandScore: 10, sampleCount: 2, avgOccupancy: 0.4 },
  { stationId: 's2', day: '2026-11-01', demandScore: 20, sampleCount: 2, avgOccupancy: 0.4 },
  { stationId: 's2', day: '2026-12-01', demandScore: 30, sampleCount: 2, avgOccupancy: 0.4 },
  { stationId: 's3', day: '2026-10-01', demandScore: 5, sampleCount: 2, avgOccupancy: 0.3 },
  { stationId: 's3', day: '2026-11-01', demandScore: 10, sampleCount: 2, avgOccupancy: 0.3 },
  { stationId: 's3', day: '2026-12-01', demandScore: 15, sampleCount: 2, avgOccupancy: 0.3 },
];

const criticalEpisodes = {
  s1: {
    stationId: 's1',
    avgEmptyEpisodeMinutes: 20,
    avgFullEpisodeMinutes: 20,
    episodeCount: 2,
  },
  s2: {
    stationId: 's2',
    avgEmptyEpisodeMinutes: 30,
    avgFullEpisodeMinutes: 10,
    episodeCount: 1,
  },
  s3: {
    stationId: 's3',
    avgEmptyEpisodeMinutes: 10,
    avgFullEpisodeMinutes: 10,
    episodeCount: 1,
  },
};

function buildProfile(locale: Locale, dataState: 'ok' | 'stale' = 'stale') {
  const profile = buildDistrictProfile({
    districtSlug: 'centro',
    rows: [centroRow, deliciasRow],
    stationDistricts: assignments,
    hourlyProfiles,
    dailyDemand,
    criticalEpisodes,
    criticalEpisodesAvailable: true,
    rankingPeriod: {
      start: '2026-12-01T00:00:00.000Z',
      end: '2026-12-15T00:00:00.000Z',
    },
    rankingDataAvailable: true,
    generatedAt: '2026-12-30T10:00:00.000Z',
    recordedAt: '2026-12-30T10:00:00.000Z',
    dataState,
    nowIso: '2026-12-30T10:00:00.000Z',
    hourlyDays: 30,
    dailyDays: 90,
    locale,
  });
  if (!profile) throw new Error('Expected district profile');
  return profile;
}

describe('district dictionary', () => {
  it('keeps English keys complete and aligned with Spanish placeholders', () => {
    const es = districtMessages.es as Record<string, string>;
    const en = districtMessages.en as Record<string, string>;

    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    for (const [key, spanish] of Object.entries(es)) {
      expect(en[key], key).toBeTruthy();
      expect(placeholders(en[key]!), key).toEqual(placeholders(spanish));
    }
  });

  it('preserves Spanish copy and provides English copy', () => {
    expect(translateDistrict('es', 'district.hub.hero.eyebrow')).toBe(
      'Comparativa por barrios',
    );
    expect(translateDistrict('en', 'district.hub.hero.eyebrow')).toBe(
      'District comparison',
    );
    expect(
      translateDistrict('es', 'district.detail.notFound.title', { name: 'Centro' }),
    ).toBe('No encontramos el barrio «Centro»');
    expect(
      translateDistrict('en', 'district.detail.notFound.title', { name: 'Centro' }),
    ).toBe('We could not find the district “Centro”');
    expect(
      translateDistrict('en', 'district.compare.panel.link', {
        left: 'Centro',
        right: 'Delicias',
      }),
    ).toBe('Open permanent comparison: Centro versus Delicias');
  });

  it('formats dates in English while preserving the Spanish formatters', () => {
    const value = '2026-12-30T11:58:00.000Z';
    expect(formatDistrictDateLabel(value, 'es')).toBe(formatDateLabel(value));
    expect(formatDistrictDateTimeLabel(value, 'es')).toBe(formatDateTimeLabel(value));
    expect(formatDistrictDateTimeLabel(value, 'en')).not.toBe(
      formatDateTimeLabel(value),
    );
    expect(formatDistrictDateLabel('not-a-date', 'en')).toBe('No data');
    expect(formatDistrictDateLabel('not-a-date', 'es')).toBe('Sin datos');
  });
});

describe('district routes metadata i18n', () => {
  it('serves English hub metadata and keeps the Spanish head intact', () => {
    const en = headOf(HubRoute)({
      loaderData: { indexability: { indexable: true } },
      match: { context: { locale: 'en' } },
    });
    expect(en.title).toContain('Districts in Zaragoza');
    expect(en.title).not.toContain('Barrios');
    expect(en.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
    expect(en.meta.find((entry) => entry.name === 'description')?.content).toContain(
      'Compare districts in Zaragoza',
    );
    expect(en.links[0]).toEqual({
      rel: 'canonical',
      href: localizedUrl(appRoutes.statsBarrios(), 'en'),
    });
    expectNoSpanishCopy(JSON.stringify(en));

    const es = headOf(HubRoute)({
      loaderData: { indexability: { indexable: true } },
      match: { context: { locale: 'es' } },
    });
    expect(es.title).toBe(
      'Barrios bici pública Zaragoza - BiciDashboard',
    );
  });

  it('serves English district detail metadata with localized JSON-LD', () => {
    const en = headOf(DistrictRoute)({
      params: { districtSlug: 'centro' },
      loaderData: { district: centroRow },
      match: { context: { locale: 'en' } },
    });
    expect(en.title).toContain('Centro');
    expect(en.title).toContain('in Centro, Zaragoza');
    expect(en.meta.find((entry) => entry.name === 'description')?.content).toContain(
      'Check',
    );
    expect(en.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
    expect(en.links[0]).toEqual({
      rel: 'canonical',
      href: localizedUrl(appRoutes.districtDetail('centro'), 'en'),
    });
    expectNoSpanishCopy(JSON.stringify(en));

    const structured = buildDistrictStructuredData({
      district: centroRow,
      siteUrl: getSiteUrl(),
      locale: 'en',
    });
    const page = structured['@graph'][0] as {
      name: string;
      description: string;
      url: string;
      inLanguage: string;
    };
    expect(page.name).toContain('Centro');
    expect(page.name).not.toContain('uso de');
    expect(page.inLanguage).toBe('en');
    expect(page.url).toBe(
      `${getSiteUrl()}${localizePathname(appRoutes.districtDetail('centro'), 'en')}`,
    );
    expect(JSON.stringify(structured)).not.toContain('Estaciones destacadas');
  });

  it('serves English permanent comparison metadata and keeps it noindex', () => {
    const comparison = buildDistrictComparison({
      leftSlug: 'centro',
      rightSlug: 'delicias',
      rows: [centroRow, deliciasRow],
      stationDistricts: assignments,
      hourlyProfiles,
      dailyDemand,
      rankingPeriod: {
        start: '2026-12-01T00:00:00.000Z',
        end: '2026-12-15T00:00:00.000Z',
      },
      rankingDataAvailable: true,
      generatedAt: '2026-12-30T10:00:00.000Z',
      locale: 'en',
    });
    expect(comparison).not.toBeNull();

    const head = headOf(ComparisonRoute)({
      params: { a: 'centro', b: 'delicias' },
      loaderData: { comparison, dataState: 'ok' },
      match: { context: { locale: 'en' } },
    });
    expect(head.title).toContain('Compare Centro and Delicias');
    expect(head.meta).toContainEqual({ name: 'robots', content: 'noindex, follow' });
    expect(head.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
    expect(head.links[0]).toEqual({
      rel: 'canonical',
      href: localizedUrl(appRoutes.districtCompare('centro', 'delicias'), 'en'),
    });
    expectNoSpanishCopy(JSON.stringify(head));
  });

  it('keeps canonical/hreflang delegated to buildSeoHead and localizedUrl', () => {
    for (const file of [
      'src/app/estadisticas/barrios/index.tsx',
      'src/app/estadisticas/barrios/$districtSlug.tsx',
      'src/app/comparar_.barrios.$a.$b.tsx',
    ]) {
      const source = readFileSync(file, 'utf8');
      expect(source, file).toContain('buildSeoHead');
      expect(source, file).toContain('locale');
    }
    const comparison = readFileSync('src/app/comparar_.barrios.$a.$b.tsx', 'utf8');
    expect(comparison).toContain("robots: 'noindex, follow'");
    expect(comparison).toContain('localizedUrl');
    // If the orchestrator has activated the English route patterns, the head
    // emits the reciprocal hreflang set automatically.
    if (isTranslatedPath(appRoutes.statsBarrios())) {
      const hub = headOf(HubRoute)({
        loaderData: { indexability: { indexable: true } },
        match: { context: { locale: 'en' } },
      });
      expect(hub.links.some((link) => link.hreflang === 'en')).toBe(true);
    }
  });
});

describe('district English model and rendered copy', () => {
  it('localizes the comparison model while keeping Spanish by default', () => {
    const input = {
      leftSlug: 'centro',
      rightSlug: 'delicias',
      rows: [centroRow, deliciasRow],
      stationDistricts: assignments,
      hourlyProfiles,
      dailyDemand,
      rankingPeriod: {
        start: '2026-12-01T00:00:00.000Z',
        end: '2026-12-15T00:00:00.000Z',
      },
      rankingDataAvailable: false,
      generatedAt: '2026-12-30T10:00:00.000Z',
    } as const;

    const spanish = buildDistrictComparison(input as never);
    expect(spanish?.metrics[0]?.label).toBe('Bicis disponibles ahora');
    expect(spanish?.periods.hourly.label).toBe('últimos 30 días');
    expect(spanish?.limitations.join(' ')).toContain('Sin datos');

    const english = buildDistrictComparison({ ...input, locale: 'en' } as never);
    expect(english).not.toBeNull();
    const payload = JSON.stringify(english);
    expect(english?.periods.hourly.label).toBe('last 30 days');
    expect(english?.periods.daily.label).toBe('last 90 days');
    expect(english?.metrics[0]?.label).toBe('Available bikes right now');
    expect(english?.metrics[0]?.leftDisplay).toContain('bikes');
    expect(english?.metrics[2]?.differenceDisplay).toBe('0 pp');
    expect(english?.limitations.join(' ')).toContain('No data');
    expect(english?.limitations.join(' ')).toContain('07:00–09:59 and 17:00–19:59');
    expect(english?.left.option.primaryLabel).toBe('Average activity');
    expect(english?.left.option.metrics?.map((metric) => metric.label)).toContain(
      'Time with problems',
    );
    for (const fragment of [
      'Sin datos',
      'últimos',
      'Bicis disponibles',
      'Huecos libres',
      'Actividad media',
      'Tiempo con problemas',
      'Hora punta',
      'anclajes',
      'bicis',
      'huecos',
      'estaciones',
    ]) {
      expect(payload, fragment).not.toContain(fragment);
    }
  });

  it('renders the English hub without fixed Spanish copy', () => {
    const markup = renderToStaticMarkup(
      React.createElement(DistrictHubContent, {
        locale: 'en',
        data: {
          config: {
            title: 'Districts in Zaragoza with the most bici pública use',
            description: 'Compare districts in Zaragoza by bici pública stations, activity and availability.',
            heroKicker: 'District comparison',
            cadenceLabel: 'Daily update',
          },
          content: {
            generatedAt: '2026-12-30T10:00:00.000Z',
            summary: 'Compare how many stations and bikes each district has and open its sheet for details.',
            stats: [
              {
                label: 'Districts with data',
                value: '2',
                detail: 'Districts with active stations and assigned location.',
              },
            ],
            sectionTitle: 'Featured districts',
            sectionItems: [
              {
                title: '1. Centro',
                detail: '2 stations · 100 activity points/day on average · 10 bikes available',
                href: '/estadisticas/barrios/centro',
              },
            ],
          },
          indexability: { indexable: true },
        },
      } as never),
    );

    expect(markup).toContain('District comparison');
    expect(markup).toContain('Featured districts');
    expect(markup).toContain('Updated');
    expect(markup).toContain('Open advanced map');
    expect(markup).toContain('Explore stations');
    expect(markup).toContain('Centro');
    expectNoSpanishCopy(markup);
  });

  it('renders English detailed analytics and reliability without fixed Spanish copy', () => {
    const profile = buildProfile('en', 'stale');
    const indicators = renderToStaticMarkup(
      React.createElement(DistrictIndicatorsSection, { model: profile, locale: 'en' }),
    );
    const monthly = renderToStaticMarkup(
      React.createElement(DistrictMonthlyEvolutionSection, {
        monthly: profile.monthly,
        districtName: profile.name,
        locale: 'en',
      }),
    );
    const reliability = renderToStaticMarkup(
      React.createElement(DistrictReliabilitySection, {
        reliability: profile.reliability,
        locale: 'en',
      }),
    );

    expect(indicators).toContain('Normalised indicators and city median');
    expect(indicators).toContain('Availability snapshot out of date');
    expect(indicators).toContain('City median');
    expect(monthly).toContain('Monthly evolution and city median');
    expect(monthly).toContain('Window: last 90 days');
    expect(reliability).toContain('Experimental reliability');
    expect(reliability).toContain('Formula:');
    expect(reliability).toContain('Period: last 30 days');
    expect(JSON.stringify(profile)).not.toContain('Sin datos');
    expect(JSON.stringify(profile)).not.toContain('caducado');
    expectNoSpanishCopy(`${indicators}${monthly}${reliability}`);
  });

  it('renders the English district sheet, not-found and error states without fixed Spanish copy', () => {
    const profile = buildProfile('en', 'stale');
    const detail = renderToStaticMarkup(
      React.createElement(DistrictDetailContent, {
        locale: 'en',
        data: {
          district: centroRow,
          districts: [centroRow, deliciasRow],
          analytics: profile,
          dataState: 'stale',
          generatedAt: '2026-12-30T10:00:00.000Z',
          recordedAt: '2026-12-30T09:00:00.000Z',
          locale: 'en',
        },
      } as never),
    );

    expect(detail).toContain('Public district sheet');
    expect(detail).toContain('Bizi in Centro');
    expect(detail).toContain('District summary');
    expect(detail).toContain('Featured stations');
    expect(detail).toContain('Plaza Mayor');
    expect(detail).toContain('Compare with Centro');
    expect(detail).toContain('Stations');
    expect(detail).toContain('Free docks');
    expect(detail).toContain('Out-of-date snapshot');
    expect(detail).toContain('Generated:');
    expect(detail).toContain('"inLanguage":"en"');
    expect(detail).not.toContain('"inLanguage":"es"');
    expectNoSpanishCopy(detail.replace(/Plaza Mayor/g, ''));

    const notFound = renderToStaticMarkup(
      React.createElement(DistrictNotFoundState, { slug: 'barrio-raro', locale: 'en' }),
    );
    expect(notFound).toContain('We could not find the district');
    expect(notFound).toContain('View all districts');
    expectNoSpanishCopy(notFound);

    const error = renderToStaticMarkup(
      React.createElement(DistrictErrorState, {
        error: new Error('boom'),
        locale: 'en',
      }),
    );
    expect(error).toContain('This district sheet could not be loaded');
    expectNoSpanishCopy(error);
  });

  it('renders the English permanent comparison and its empty states without fixed Spanish copy', () => {
    const comparison = buildDistrictComparison({
      leftSlug: 'centro',
      rightSlug: 'delicias',
      rows: [centroRow, deliciasRow],
      stationDistricts: assignments,
      hourlyProfiles,
      dailyDemand,
      rankingPeriod: {
        start: '2026-12-01T00:00:00.000Z',
        end: '2026-12-15T00:00:00.000Z',
      },
      rankingDataAvailable: false,
      generatedAt: '2026-12-30T10:00:00.000Z',
      locale: 'en',
    });
    if (!comparison) throw new Error('Expected comparison');

    const markup = renderToStaticMarkup(
      React.createElement(DistrictComparisonContent, {
        locale: 'en',
        data: { comparison, dataState: 'partial' },
      }),
    );
    expect(markup).toContain('Shareable district comparison');
    expect(markup).toContain('Centro versus Delicias');
    expect(markup).toContain('How indicators are calculated');
    expect(markup).toContain('Differences between districts');
    expect(markup).toContain('Period and limitations');
    expect(markup).toContain('View Centro sheet');
    expect(markup).toContain('Open interactive comparator');
    expect(markup).toContain('data-share-locale="en"');
    expect(markup).toContain('data-share-url="' + localizedUrl(appRoutes.districtCompare('centro', 'delicias'), 'en') + '"');
    expect(markup).not.toContain('"inLanguage":"es"');
    expectNoSpanishCopy(markup);

    const notFound = renderToStaticMarkup(
      React.createElement(DistrictComparisonNotFoundContent, { locale: 'en' }),
    );
    expect(notFound).toContain('We could not find this district comparison');
    expectNoSpanishCopy(notFound);

    const error = renderToStaticMarkup(
      React.createElement(DistrictComparisonErrorContent, {
        error: new Error('boom'),
        locale: 'en',
      }),
    );
    expect(error).toContain('The district comparison could not be loaded');
    expectNoSpanishCopy(error);
  });

  it('renders English empty-state and insufficient-evidence copy without Spanish', () => {
    const emptyHub = renderToStaticMarkup(
      React.createElement(DistrictHubContent, {
        locale: 'en',
        data: {
          config: {
            title: 'Districts in Zaragoza with the most bici pública use',
            description: 'Compare districts in Zaragoza.',
            heroKicker: 'District comparison',
            cadenceLabel: 'Daily update',
          },
          content: {
            generatedAt: '2026-12-30T10:00:00.000Z',
            summary: 'Compare districts in Zaragoza.',
            stats: [],
            sectionTitle: 'Coverage pending',
            sectionItems: [],
            emptyReason: 'There is not yet enough data to show this page with confidence.',
          },
          indexability: { indexable: false },
        },
      } as never),
    );
    expect(emptyHub).toContain('Partial data');
    expect(emptyHub).toContain('There is not yet enough data');
    expectNoSpanishCopy(emptyHub);

    const unavailableDetail = renderToStaticMarkup(
      React.createElement(DistrictDetailContent, {
        locale: 'en',
        data: {
          district: centroRow,
          districts: [centroRow, deliciasRow],
          analytics: null,
          dataState: 'ok',
          generatedAt: '2026-12-30T10:00:00.000Z',
          recordedAt: '2026-12-30T10:00:00.000Z',
          locale: 'en',
        },
      } as never),
    );
    expect(unavailableDetail).toContain('Extended indicators unavailable');
    expect(unavailableDetail).toContain('There are not enough aggregates');
    expectNoSpanishCopy(unavailableDetail.replace(/Plaza Mayor/g, ''));

    const insufficientProfile = buildDistrictProfile({
      districtSlug: 'centro',
      rows: [centroRow, deliciasRow],
      stationDistricts: assignments,
      hourlyProfiles: [],
      dailyDemand: [],
      criticalEpisodes: {},
      criticalEpisodesAvailable: false,
      rankingDataAvailable: false,
      generatedAt: '2026-12-30T10:00:00.000Z',
      recordedAt: '2026-12-30T10:00:00.000Z',
      dataState: 'ok',
      nowIso: '2026-12-30T10:00:00.000Z',
      locale: 'en',
    });
    if (!insufficientProfile) throw new Error('Expected profile');
    const insufficient = renderToStaticMarkup(
      React.createElement(DistrictReliabilitySection, {
        reliability: insufficientProfile.reliability,
        locale: 'en',
      }),
    );
    expect(insufficient).toContain('Insufficient evidence');
    expect(insufficient).toContain('No score');
    expect(insufficient).toContain('There is no critical episode aggregate');
    expectNoSpanishCopy(insufficient);
  });

  it('exposes English copy for the interactive panel permanent comparison link', () => {
    const source = readFileSync(
      'src/app/comparar/_components/InteractiveComparePanel.tsx',
      'utf8',
    );
    expect(source).toContain("t('district.compare.panel.title')");
    expect(source).toContain("t('district.compare.panel.link'");
    expect(source).toContain('locale = DEFAULT_LOCALE');
    expect(
      translateDistrict('en', 'district.compare.panel.title'),
    ).not.toContain('Comparativa');
    expect(
      translateDistrict('es', 'district.compare.panel.link', {
        left: 'Centro',
        right: 'Delicias',
      }),
    ).toBe('Abrir comparativa permanente: Centro frente a Delicias');
  });
});
