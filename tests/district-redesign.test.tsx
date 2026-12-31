import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { DistrictSeoRow, DistrictSeoStation } from '@/lib/seo-districts';
import {
  buildDistrictDifficultyStations,
  buildDistrictDirectorySortHref,
  buildDistrictMapStationRows,
  compactDistrictRows,
  filterAndSortDistrictDirectory,
  parseDistrictDirectorySearch,
} from '@/lib/district-directory';
import { buildDistrictHourlyProfile, buildDistrictProfile } from '@/lib/district-reliability';
import { buildDistrictSeoRows } from '@/lib/seo-districts';

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    className,
  }: {
    children: React.ReactNode;
    href?: string;
    className?: string;
    [key: string]: unknown;
  }) => React.createElement('a', { href, className }, children),
}));

vi.mock('@/app/_components/SiteBreadcrumbs', () => ({
  SiteBreadcrumbs: ({ items }: { items: Array<{ label: string; href?: string | null }> }) =>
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

vi.mock('@/app/_components/PublicPageViewTracker', () => ({
  PublicPageViewTracker: () => null,
}));
vi.mock('@/app/_components/ActivityIndexHint', () => ({
  ActivityIndexHint: () => React.createElement('span', { 'aria-hidden': true }, 'i'),
}));
vi.mock('@/lib/route-error-reporting', () => ({
  RouteErrorReporter: () => null,
}));
vi.mock('@/app/dashboard/_components/MapEngine', () => ({
  MapEngine: ({ stations }: { stations: unknown[] }) =>
    React.createElement('div', { 'data-map-stations': stations.length }, 'map'),
}));

import { DistrictHubContent } from '@/app/estadisticas/barrios/index';
import { DistrictDetailContent } from '@/app/estadisticas/barrios/$districtSlug';
import { DistrictDirectory } from '@/app/estadisticas/barrios/_components/DistrictDirectory';
import {
  DistrictHoursSection,
  DistrictMonthSelector,
} from '@/app/estadisticas/barrios/_components/DistrictDetailSections';
import { DistrictMonthlyEvolutionSection } from '@/app/estadisticas/barrios/_components/DistrictInsightsSections';

function station(overrides: Partial<DistrictSeoStation> & { stationId: string }): DistrictSeoStation {
  return {
    stationName: `Estación ${overrides.stationId}`,
    bikesAvailable: 5,
    anchorsFree: 5,
    capacity: 10,
    turnoverScore: 50,
    availabilityRisk: 1,
    lat: 41.65,
    lon: -0.88,
    recordedAt: '2026-12-30T11:58:00.000Z',
    turnoverAvailable: true,
    availabilityAvailable: true,
    ...overrides,
  };
}

const centroStations: DistrictSeoStation[] = [
  station({ stationId: 's1', stationName: 'Plaza Mayor', bikesAvailable: 1, anchorsFree: 9, availabilityRisk: 7 }),
  station({ stationId: 's2', stationName: 'Calle Alta', bikesAvailable: 8, anchorsFree: 2, availabilityRisk: 0 }),
  station({ stationId: 's3', stationName: 'Mercado', bikesAvailable: 5, anchorsFree: 5, availabilityRisk: 2 }),
];

const centroRow: DistrictSeoRow = {
  slug: 'centro',
  name: 'Centro',
  stationCount: 3,
  bikesAvailable: 14,
  anchorsFree: 16,
  capacity: 30,
  avgTurnover: 80,
  avgAvailabilityRisk: 3,
  topStations: centroStations.slice(0, 2),
  stations: centroStations,
};

const aljaferiaRow: DistrictSeoRow = {
  slug: 'aljaferia',
  name: 'Aljafería',
  stationCount: 1,
  bikesAvailable: 12,
  anchorsFree: 1,
  capacity: 10,
  avgTurnover: 20,
  avgAvailabilityRisk: 1,
  topStations: [station({ stationId: 's4', stationName: 'Puerta', bikesAvailable: 12, anchorsFree: 1, availabilityRisk: 1 })],
};

const deliciasRow: DistrictSeoRow = {
  slug: 'delicias',
  name: 'Delicias',
  stationCount: 2,
  bikesAvailable: 2,
  anchorsFree: 18,
  capacity: 20,
  avgTurnover: 150,
  avgAvailabilityRisk: 9,
  incompleteAvailability: true,
  topStations: [station({ stationId: 's5', stationName: 'Estación Delicias', availabilityRisk: 9 })],
};

describe('district directory model', () => {
  it('parses search safely and clamps long queries', () => {
    expect(parseDistrictDirectorySearch({ q: '  centro  ', sort: 'bikes', dir: 'asc' })).toEqual({
      q: 'centro',
      sort: 'bikes',
      dir: 'asc',
    });
    expect(parseDistrictDirectorySearch({ q: 'x'.repeat(200), sort: 'nope', dir: 'up' })).toEqual({
      q: 'x'.repeat(80),
    });
    expect(parseDistrictDirectorySearch(null)).toEqual({});
  });

  it('filters accent-insensitively and sorts by availability, problems and normalized activity', () => {
    const rows = [centroRow, aljaferiaRow, deliciasRow];
    expect(
      filterAndSortDistrictDirectory(rows, { q: 'aljaferia' }).map((row) => row.row.slug),
    ).toEqual(['aljaferia']);

    expect(
      filterAndSortDistrictDirectory(rows, { sort: 'bikes', dir: 'desc' }).map((row) => row.row.slug),
    ).toEqual(['centro', 'aljaferia', 'delicias']);

    expect(
      filterAndSortDistrictDirectory(rows, { sort: 'anchors', dir: 'desc' }).map((row) => row.row.slug),
    ).toEqual(['delicias', 'centro', 'aljaferia']);

    // Delicias no tiene ranking de disponibilidad completo: queda al final, no como 0.
    expect(
      filterAndSortDistrictDirectory(rows, { sort: 'problems', dir: 'desc' }).map((row) => row.row.slug),
    ).toEqual(['centro', 'aljaferia', 'delicias']);

    const total = filterAndSortDistrictDirectory(rows, { sort: 'activityTotal', dir: 'desc' });
    expect(total.map((row) => row.row.slug)).toEqual(['delicias', 'centro', 'aljaferia']);
    expect(total[0]?.activityTotal).toBe(300);
    expect(total[1]?.activityTotal).toBe(240);
    expect(total[1]?.activityPerStation).toBe(80);
    expect(total[1]?.activityPer100Anchors).toBeCloseTo(800);

    expect(
      filterAndSortDistrictDirectory(rows, { sort: 'name', dir: 'asc' }).map((row) => row.row.slug),
    ).toEqual(['aljaferia', 'centro', 'delicias']);
  });

  it('builds sortable header hrefs preserving the search query', () => {
    const state = buildDistrictDirectorySortHref('/estadisticas/barrios', { q: 'ce', sort: 'bikes', dir: 'asc' }, 'bikes');
    expect(state.active).toBe(true);
    expect(state.nextDirection).toBe('desc');
    expect(state.href).toContain('q=ce');
    expect(state.href).toContain('sort=bikes');
    expect(state.href).toContain('dir=desc');
  });

  it('keeps only real coordinates and identifies difficulty stations from real fields', () => {
    const rows = buildDistrictMapStationRows([
      centroRow,
      {
        ...aljaferiaRow,
        stations: [station({ stationId: 'no-coords', lat: undefined, lon: undefined })],
      },
    ]);
    expect(rows).toHaveLength(3);
    expect(rows.every((row) => Number.isFinite(row.station.lat))).toBe(true);

    const difficulties = buildDistrictDifficultyStations(centroRow);
    expect(difficulties.map((entry) => entry.station.stationId)).toEqual(['s1', 's3', 's2']);
    expect(difficulties[0]?.reasons).toContain('risk');
    expect(difficulties[0]?.reasons).toContain('lowBikes');
    expect(difficulties[2]?.reasons).toContain('lowAnchors');
  });


  it('compacts serialized payloads without losing real map stations', () => {
    const rows: DistrictSeoRow[] = Array.from({ length: 15 }, (_, districtIndex) => {
      const stations = Array.from({ length: 18 }, (_, stationIndex) =>
        station({
          stationId: `s-${districtIndex}-${stationIndex}`,
          stationName: `Estación ${districtIndex} ${stationIndex}`,
          lat: 41.6 + districtIndex * 0.001,
          lon: -0.9 + stationIndex * 0.001,
        }),
      );
      return {
        slug: `distrito-${districtIndex + 1}`,
        name: `Distrito ${districtIndex + 1}`,
        stationCount: stations.length,
        bikesAvailable: 180,
        anchorsFree: 200,
        capacity: 360,
        avgTurnover: 80,
        avgAvailabilityRisk: 2.5,
        topStations: stations.slice(0, 6),
        stations,
      };
    });
    const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value));
    const rawHub = bytes({ districts: rows });
    const compactHub = bytes({
      districts: compactDistrictRows(rows),
      mapStations: buildDistrictMapStationRows(rows),
    });
    const rawDetail = bytes({ district: rows[0], districts: rows });
    const compactDetail = bytes({ district: rows[0], districts: compactDistrictRows(rows) });

    expect(compactHub).toBeLessThan(rawHub);
    expect(compactDetail).toBeLessThan(rawDetail / 5);
    expect(compactDistrictRows(rows)[0]?.stations).toBeUndefined();
    expect(compactDistrictRows(rows)[0]?.topStations).toEqual([]);
    expect(buildDistrictMapStationRows(rows)).toHaveLength(270);
  });

  it('keeps the full station census beyond the six featured stations', () => {
    const stations = Array.from({ length: 8 }, (_, index) =>
      ({
        id: String(index + 1),
        name: `Estación ${index + 1}`,
        lat: 41.65,
        lon: -0.88,
        capacity: 10,
        bikesAvailable: index + 1,
        anchorsFree: 5,
        recordedAt: '2026-12-30T11:58:00.000Z',
      }) as const,
    );
    const rows = buildDistrictSeoRows({
      stations: [...stations],
      districtCollection: {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'Polygon',
              coordinates: [[[-1, 41], [-0.5, 41], [-0.5, 42], [-1, 42], [-1, 41]]],
            },
            properties: { distrito: 'Centro' },
          },
        ],
      },
      turnoverRankings: stations.map((item, index) => ({
        stationId: item.id,
        turnoverScore: index,
        emptyHours: 0,
        fullHours: 0,
      })),
      availabilityRankings: stations.map((item) => ({
        stationId: item.id,
        turnoverScore: 0,
        emptyHours: 1,
        fullHours: 1,
      })),
    });
    expect(rows[0]?.topStations).toHaveLength(6);
    expect(rows[0]?.stations).toHaveLength(8);
  });
});

describe('district directory SSR', () => {
  it('renders every row, accessible controls and stable links without client-side filtering', () => {
    const html = renderToStaticMarkup(
      React.createElement(DistrictDirectory, {
        rows: [centroRow, aljaferiaRow, deliciasRow],
        search: { sort: 'bikes', dir: 'desc' },
        locale: 'es',
      }),
    );
    expect(html).toContain('Directorio de barrios');
    expect(html).toContain('3 barrios');
    expect(html).toContain('<table');
    expect(html).toContain('<caption');
    expect(html).toContain('aria-sort="descending"');
    expect(html).toContain('name="q"');
    expect(html).toContain('name="sort"');
    expect(html).toContain('name="dir"');
    expect(html).toContain('Centro');
    expect(html).toContain('Aljafería');
    expect(html).toContain('Delicias');
    expect(html).toContain('/estadisticas/barrios/centro');
    expect(html).toContain('dimension=districts');
    // El orden SSR sale del loader/búsqueda: Centro (14 bicis) antes que Aljafería (12).
    expect(html.indexOf('Centro')).toBeLessThan(html.indexOf('Aljafería'));
  });

  it('renders a localized empty state with a clear action', () => {
    const html = renderToStaticMarkup(
      React.createElement(DistrictDirectory, {
        rows: [centroRow],
        search: { q: 'inexistente' },
        locale: 'en',
      }),
    );
    expect(html).toContain('No districts match this search');
    expect(html).toContain('View all districts');
    expect(html).not.toContain('Directorio de barrios');
  });
});

describe('district hub and detail SSR', () => {
  const baseHubData = {
    config: {
      title: 'Distritos de prueba',
      description: 'Descripción',
      heroKicker: 'Comparativa',
      cadenceLabel: 'Diaria',
      slug: 'barrios-bizi-zaragoza',
      keywords: [],
      primaryCta: { href: '/dashboard', label: 'Mapa', destination: 'stats_map' },
      brand: 'BiciDashboard',
    },
    content: {
      generatedAt: '2026-12-30T10:00:00.000Z',
      summary: 'Resumen',
      stats: [],
      sectionTitle: 'Barrios destacados',
      sectionItems: [],
    },
    indexability: { indexable: true },
    districts: [centroRow, aljaferiaRow],
    meta: {
      generatedAt: '2026-12-30T10:00:00.000Z',
      recordedAt: '2026-12-30T11:58:00.000Z',
      dataState: 'ok',
      districtCollectionAvailable: true,
      rankingPeriod: {
        start: '2026-12-01T00:00:00.000Z',
        end: '2026-12-14T00:00:00.000Z',
      },
      totalStationCount: 4,
      assignedStationCount: 4,
    },
    path: '/estadisticas/barrios',
  };

  it('renders the hub with header, directory, map + accessible table, period/coverage and related links', () => {
    const html = renderToStaticMarkup(
      React.createElement(DistrictHubContent, {
        data: baseHubData as never,
        locale: 'es',
        search: { sort: 'bikes', dir: 'desc' },
      }),
    );
    expect(html).toContain('<h1');
    expect(html).toContain('Distritos de prueba');
    expect(html).toContain('Directorio de barrios');
    expect(html).toContain('Ranking de actividad:');
    expect(html).toContain('Cobertura: 4/4 estaciones asignadas a barrios');
    expect(html).toContain('Mapa de estaciones de los barrios');
    expect(html).toContain('Estaciones reales con su barrio');
    expect(html).toContain('Plaza Mayor');
    expect(html).toContain('Más sobre barrios');
    expect(html).toContain('/estadisticas/estaciones');
  });

  const profileInput = {
    districtSlug: 'centro',
    rows: [centroRow, aljaferiaRow],
    stationDistricts: [
      { stationId: 's1', districtSlug: 'centro' },
      { stationId: 's2', districtSlug: 'centro' },
      { stationId: 's3', districtSlug: 'centro' },
      { stationId: 's4', districtSlug: 'aljaferia' },
    ],
    hourlyProfiles: [
      { stationId: 's1', hour: 8, sampleCount: 10, emptyShare: 0.2, fullShare: 0.1, avgBikes: 4, avgAnchors: 6, avgOccupancy: 0.4 },
      { stationId: 's2', hour: 18, sampleCount: 20, emptyShare: 0.05, fullShare: 0.3, avgBikes: 3, avgAnchors: 7, avgOccupancy: 0.3 },
      { stationId: 's4', hour: 8, sampleCount: 100, emptyShare: 1, fullShare: 0, avgBikes: 0, avgAnchors: 10, avgOccupancy: 0 },
    ],
    dailyDemand: [
      { stationId: 's1', day: '2026-11-01', demandScore: 10, sampleCount: 2, avgOccupancy: 0.4 },
      { stationId: 's2', day: '2026-11-01', demandScore: 20, sampleCount: 2, avgOccupancy: 0.4 },
      { stationId: 's3', day: '2026-11-01', demandScore: 30, sampleCount: 2, avgOccupancy: 0.4 },
      { stationId: 's1', day: '2026-12-01', demandScore: 15, sampleCount: 2, avgOccupancy: 0.4 },
      { stationId: 's2', day: '2026-12-01', demandScore: 25, sampleCount: 2, avgOccupancy: 0.4 },
      { stationId: 's3', day: '2026-12-01', demandScore: 35, sampleCount: 2, avgOccupancy: 0.4 },
      { stationId: 's4', day: '2026-12-01', demandScore: 5, sampleCount: 2, avgOccupancy: 0.5 },
    ],
    monthlyDemand: [] as never[],
    monthlyDemandAvailable: false,
    criticalEpisodes: {
      s1: {
        stationId: 's1',
        avgEmptyEpisodeMinutes: 10,
        avgFullEpisodeMinutes: 20,
        maxEmptyEpisodeMinutes: 15,
        maxFullEpisodeMinutes: 30,
        episodeCount: 2,
        emptyEpisodeCount: 1,
        fullEpisodeCount: 1,
      },
    },
    criticalEpisodesAvailable: true,
    rankingPeriod: { start: '2026-12-01T00:00:00.000Z', end: '2026-12-14T00:00:00.000Z' },
    rankingDataAvailable: true,
    generatedAt: '2026-12-30T10:00:00.000Z',
    recordedAt: '2026-12-30T11:58:00.000Z',
    dataState: 'ok' as const,
    nowIso: '2026-12-30T12:00:00.000Z',
    hourlyDays: 30,
    dailyDays: 90,
  };

  function buildDetail(locale: 'es' | 'en' = 'es') {
    const analytics = buildDistrictProfile({ ...profileInput, locale });
    if (!analytics) throw new Error('Expected profile');
    return {
      district: centroRow,
      districts: [centroRow, aljaferiaRow],
      analytics,
      dataState: 'ok' as const,
      generatedAt: '2026-12-30T10:00:00.000Z',
      recordedAt: '2026-12-30T11:58:00.000Z',
      locale,
    };
  }

  it('renders the district sheet with a single summary, map/table, difficulties, hours, temporal selector, share and related links', () => {
    const html = renderToStaticMarkup(
      React.createElement(DistrictDetailContent, {
        data: buildDetail('es') as never,
        locale: 'es',
        selectedMonth: '2026-12',
      }),
    );
    expect(html).toContain('<h1');
    expect(html).toContain('Bizi en Centro');
    expect(html).toContain('Resumen del barrio');
    expect(html).not.toContain('Cómo aprovechar esta ficha');
    expect(html).toContain('Indicadores normalizados y mediana de la ciudad');
    expect(html).toContain('Mapa de estaciones de Centro');
    expect(html).toContain('Estaciones reales del barrio');
    // Tabla accesible del mapa y estaciones en dificultades.
    expect(html).toContain('Calle Alta');
    expect(html).toContain('Estaciones con dificultades');
    expect(html).toContain('Pocas bicis ahora');
    expect(html).toContain('Horarios por franja');
    expect(html).toContain('Vacía (sin bicis)');
    expect(html).toContain('Punta');
    // Selector temporal SSR con el mes seleccionado.
    expect(html).toContain('Seleccionar mes de evolución');
    expect(html).toContain('value="2026-12" selected=""');
    expect(html).toContain('data-selected-month="2026-12"');
    expect(html).toContain('Mes seleccionado');
    // Compartir y enlaces contextuales.
    expect(html).toContain('data-share-url="');
    expect(html).toContain('/en/estadisticas/barrios/centro'.replace('/en', ''));
    expect(html).toContain('Más sobre Centro');
    expect(html).toContain('Comparar Centro con el conjunto de la ciudad');
    expect(html).toContain('Metodología');
  });

  it('renders the English district sheet and controls without Spanish copy', () => {
    const html = renderToStaticMarkup(
      React.createElement(DistrictDetailContent, {
        data: buildDetail('en') as never,
        locale: 'en',
        selectedMonth: '2026-12',
      }),
    );
    expect(html).toContain('District summary');
    expect(html).toContain('Stations with difficulties');
    expect(html).toContain('Hourly patterns');
    expect(html).toContain('Selected month:');
    expect(html).toContain('More about Centro');
    expect(html).toContain('data-share-locale="en"');
    for (const fragment of [
      'Estaciones con dificultades',
      'Horarios por franja',
      'Contenido relacionado',
      'Mes seleccionado',
      'Pocas bicis',
      'Vacía (sin bicis)',
    ]) {
      expect(html, fragment).not.toContain(fragment);
    }
  });

  it('handles empty evolution, hourly and difficulty data without inventing zeros', () => {
    const emptyProfile = buildDistrictProfile({
      districtSlug: 'centro',
      rows: [{ ...centroRow, stations: [station({ stationId: 's1', bikesAvailable: 5, anchorsFree: 5, availabilityRisk: 0 })] }],
      stationDistricts: [{ stationId: 's1', districtSlug: 'centro' }],
      hourlyProfiles: [],
      dailyDemand: [],
      criticalEpisodes: {},
      criticalEpisodesAvailable: false,
      rankingDataAvailable: false,
      generatedAt: '2026-12-30T10:00:00.000Z',
      recordedAt: '2026-12-30T10:00:00.000Z',
      dataState: 'ok',
      nowIso: '2026-12-30T10:00:00.000Z',
      locale: 'es',
    });
    if (!emptyProfile) throw new Error('Expected profile');
    const hours = renderToStaticMarkup(
      React.createElement(DistrictHoursSection, {
        model: emptyProfile.hourlyProfile,
        districtName: 'Centro',
        locale: 'es',
      }),
    );
    expect(hours).toContain('Sin perfiles horarios suficientes para Centro');
    expect(hours).not.toContain('<table');

    const selector = renderToStaticMarkup(
      React.createElement(DistrictMonthSelector, {
        months: emptyProfile.monthly.points,
        selectedMonth: null,
        basePath: '/estadisticas/barrios/centro',
        locale: 'es',
      }),
    );
    expect(selector).toBe('');

    const monthly = renderToStaticMarkup(
      React.createElement(DistrictMonthlyEvolutionSection, {
        monthly: emptyProfile.monthly,
        districtName: 'Centro',
        locale: 'es',
      }),
    );
    expect(monthly).toContain('Sin evolución mensual suficiente para Centro');
    expect(monthly).toContain('Estado: sin datos');
  });
});

describe('district hourly profile builder', () => {
  it('aggregates weighted shares per hour only for target stations and marks peak hours', () => {
    const profile = buildDistrictHourlyProfile({
      stationIds: new Set(['s1', 's2']),
      periodDays: 30,
      profiles: [
        { stationId: 's1', hour: 8, sampleCount: 10, emptyShare: 0.2, fullShare: 0.1, avgBikes: 4, avgAnchors: 6, avgOccupancy: 0.4 },
        { stationId: 's2', hour: 8, sampleCount: 30, emptyShare: 0.0, fullShare: 0.5, avgBikes: 2, avgAnchors: 8, avgOccupancy: 0.2 },
        { stationId: 'other', hour: 8, sampleCount: 100, emptyShare: 1, fullShare: 0, avgBikes: 0, avgAnchors: 10, avgOccupancy: 0 },
      ],
    });
    expect(profile.points).toHaveLength(1);
    expect(profile.points[0]).toMatchObject({
      hour: 8,
      sampleCount: 40,
      stationCount: 2,
      isPeak: true,
    });
    expect(profile.points[0]?.emptyShare).toBeCloseTo(0.05);
    expect(profile.points[0]?.fullShare).toBeCloseTo(0.4);
    expect(profile.points[0]?.problemShare).toBeCloseTo(0.45);
    expect(profile.points[0]?.avgBikes).toBeCloseTo(2.5);
    expect(profile.points[0]?.avgOccupancy).toBeCloseTo(0.25);
    expect(profile.coverage).toEqual({
      stationCount: 2,
      totalStations: 2,
      sampleCount: 40,
      periodDays: 30,
      hoursWithData: 1,
    });
  });
});
