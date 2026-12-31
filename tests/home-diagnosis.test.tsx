import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HomeDiagnosis } from '@/app/_components/home/HomeDiagnosis';
import {
  buildStationPeriodMetricLabel,
  getHomeDiagnosisCopy,
  selectHomeDiagnosisStations,
} from '@/app/_components/home/home-diagnosis-stations';
import { buildStationCurrentLabel, buildStationIssueLabel } from '@/lib/home-diagnosis';
import type { StationSeoSummary } from '@/lib/seo-stations';

const routeLocation = vi.hoisted(() => ({ pathname: '/', publicHref: '/' }));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return { ...actual, useLocation: () => routeLocation };
});

afterEach(() => {
  routeLocation.pathname = '/';
  routeLocation.publicHref = '/';
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('@/components/StationFavoriteButton', () => ({
  StationFavoriteButton: () => <button type="button">star</button>,
}));

function availabilityRow(
  emptyHours: number | string,
  fullHours: number | string,
  totalHours: number | string,
): NonNullable<StationSeoSummary['availability']> {
  return { emptyHours, fullHours, totalHours } as unknown as NonNullable<
    StationSeoSummary['availability']
  >;
}

function buildSummary({
  id,
  name,
  districtName = null,
  bikesAvailable = 5,
  anchorsFree = 5,
  availability = null,
  turnoverScore,
  currentOccupancy = 0.4,
}: {
  id: string;
  name: string;
  districtName?: string | null;
  bikesAvailable?: number;
  anchorsFree?: number;
  availability?: StationSeoSummary['availability'];
  turnoverScore?: number;
  currentOccupancy?: number;
}): StationSeoSummary {
  return {
    station: {
      id,
      name,
      lat: 41.65,
      lon: -0.88,
      capacity: 20,
      bikesAvailable,
      anchorsFree,
      recordedAt: '2026-04-01T11:59:00.000Z',
    },
    districtName,
    districtSlug: districtName ? 'distrito' : null,
    turnover:
      turnoverScore === undefined
        ? null
        : ({ turnoverScore } as unknown as StationSeoSummary['turnover']),
    availability,
    peakHours: [],
    currentOccupancy,
    cityAverageOccupancy: 0.3,
    indexabilityInput: {} as StationSeoSummary['indexabilityInput'],
    indexability: {} as StationSeoSummary['indexability'],
  };
}

describe('buildStationIssueLabel', () => {
  it('highlights the dominant problem with the shared ranking window', () => {
    expect(buildStationIssueLabel(availabilityRow(60, 10, 100))).toBe(
      'Sin bicis el 60% del tiempo (últimos 14 días)',
    );
    expect(buildStationIssueLabel(availabilityRow(10, 80, 100))).toBe(
      'Llena el 80% del tiempo (últimos 14 días)',
    );
  });

  it('does not invent a diagnosis when neither problem reaches 15% of the period', () => {
    expect(buildStationIssueLabel(availabilityRow(5, 8, 100))).toBeNull();
  });

  it('returns null without availability data or without documented hours', () => {
    expect(buildStationIssueLabel(null)).toBeNull();
    expect(buildStationIssueLabel(undefined)).toBeNull();
    expect(buildStationIssueLabel(availabilityRow(60, 10, 0))).toBeNull();
  });

  it('coerces the string values that arrive from raw SQL rows', () => {
    expect(buildStationIssueLabel(availabilityRow('60', '10', '100'))).toContain('60%');
  });
});

describe('buildStationCurrentLabel', () => {
  it('describes the current bikes and anchors in plain language', () => {
    expect(buildStationCurrentLabel({ bikesAvailable: 7, anchorsFree: 3 })).toBe(
      'Ahora: 7 bicis · 3 huecos',
    );
  });
});

describe('HomeDiagnosis', () => {
  it('renders both tabs, the citizen labels, the district and the station links', () => {
    const html = renderToStaticMarkup(
      <HomeDiagnosis
        problemStations={[
          buildSummary({
            id: 'a',
            name: 'Plaza Aragón',
            districtName: 'Centro',
            availability: availabilityRow(60, 10, 100),
            currentOccupancy: 0.12,
          }),
          buildSummary({
            id: 'b',
            name: 'Delicias Sur',
            districtName: 'Delicias',
            availability: availabilityRow(10, 80, 100),
          }),
        ]}
        mostUsedStations={[
          buildSummary({
            id: 'c',
            name: 'Paseo Independencia',
            districtName: 'Centro',
            turnoverScore: 120,
            bikesAvailable: 9,
            anchorsFree: 2,
          }),
        ]}
        filter="all"
      />,
    );

    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('Conviene revisar');
    expect(html).toContain('Más movimiento');
    expect(html).toContain('Sin bicis el 60% del tiempo (últimos 14 días)');
    expect(html).toContain('Llena el 80% del tiempo (últimos 14 días)');
    expect(html).toContain('Zona de mucho movimiento');
    expect(html).toContain('Ahora: 9 bicis · 2 huecos');
    expect(html).toContain('Centro');
    expect(html).toContain('/estadisticas/estaciones/a');
  });

  it('explains when the active quick filter leaves no station to review', () => {
    const html = renderToStaticMarkup(
      <HomeDiagnosis
        problemStations={[buildSummary({ id: 'd', name: 'Sin bicis ahora', bikesAvailable: 0 })]}
        mostUsedStations={[]}
        filter="bikes"
      />,
    );

    expect(html).toContain('Ninguna estación encaja con este filtro.');
  });

  it('renders three tabs with five stations each ordered by their period metric', () => {
    const problemStations = [
      buildSummary({
        id: 'e1',
        name: 'Vacía 20',
        bikesAvailable: 4,
        anchorsFree: 6,
        availability: availabilityRow(20, 0, 100),
      }),
      buildSummary({ id: 'e2', name: 'Vacía 50', availability: availabilityRow(50, 0, 100) }),
      buildSummary({ id: 'e3', name: 'Vacía 80', availability: availabilityRow(80, 0, 100) }),
      buildSummary({ id: 'e4', name: 'Vacía 10', availability: availabilityRow(10, 0, 100) }),
      buildSummary({ id: 'e5', name: 'Vacía 60', availability: availabilityRow(60, 0, 100) }),
      buildSummary({ id: 'e6', name: 'Vacía 30', availability: availabilityRow(30, 0, 100) }),
      buildSummary({ id: 'f1', name: 'Llena 20', availability: availabilityRow(0, 20, 100) }),
      buildSummary({ id: 'f2', name: 'Llena 90', availability: availabilityRow(0, 90, 100) }),
      buildSummary({ id: 'f3', name: 'Llena 40', availability: availabilityRow(0, 40, 100) }),
      buildSummary({ id: 'f4', name: 'Llena 70', availability: availabilityRow(0, 70, 100) }),
      buildSummary({ id: 'f5', name: 'Llena 60', availability: availabilityRow(0, 60, 100) }),
      buildSummary({ id: 'f6', name: 'Llena 10', availability: availabilityRow(0, 10, 100) }),
    ];
    const mostUsedStations = [
      buildSummary({ id: 'a1', name: 'Activa 10', turnoverScore: 10 }),
      buildSummary({ id: 'a2', name: 'Activa 120', turnoverScore: 120 }),
      buildSummary({ id: 'a3', name: 'Activa 60', turnoverScore: 60 }),
      buildSummary({ id: 'a4', name: 'Activa 90', turnoverScore: 90 }),
      buildSummary({ id: 'a5', name: 'Activa 30', turnoverScore: 30 }),
      buildSummary({ id: 'a6', name: 'Activa 150', turnoverScore: 150 }),
    ];

    const html = renderToStaticMarkup(
      <HomeDiagnosis
        problemStations={problemStations}
        mostUsedStations={mostUsedStations}
        filter="all"
      />,
    );

    expect(html.match(/role="tab"/g)).toHaveLength(3);
    expect(html).toContain('Actividad');
    expect(html).toContain('Sin bicicletas');
    expect(html).toContain('Sin huecos');
    expect(html).toContain('@container');
    expect(html).toContain('@md:grid-cols-2');
    expect((html.match(/<li class="relative min-w-0">/g) ?? []).length).toBe(15);
    expect(html.match(/>star</g)).toHaveLength(15);

    const expectedOrder = [
      'Activa 150',
      'Activa 120',
      'Activa 90',
      'Activa 60',
      'Activa 30',
      'Vacía 80',
      'Vacía 60',
      'Vacía 50',
      'Vacía 30',
      'Vacía 20',
      'Llena 90',
      'Llena 70',
      'Llena 60',
      'Llena 40',
      'Llena 20',
    ];
    const positions = expectedOrder.map((name) => html.indexOf(name));
    positions.forEach((position) => expect(position).toBeGreaterThan(-1));
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(html).not.toContain('Vacía 10');
    expect(html).not.toContain('Llena 10');
    expect(html).not.toContain('Activa 10');

    expect(html).toContain('Periodo: últimos 14 días');
    expect(html).toContain('Vacía 80');
    expect(html).toContain('Sin bicis el 80% del tiempo (últimos 14 días)');
    expect(html).toContain('Llena el 90% del tiempo (últimos 14 días)');
    expect(html).toContain('Ahora: 4 bicis · 6 huecos');
    expect(html).toContain('Ver ranking de estaciones');
    expect(html).toContain('href="/estadisticas/estaciones"');
    expect(html).toContain('href="/estadisticas/estaciones/e3"');
  });

  it('renders the station diagnosis tabs in English through the current locale', () => {
    routeLocation.pathname = '/en';
    routeLocation.publicHref = '/en';

    const html = renderToStaticMarkup(
      <HomeDiagnosis
        problemStations={[
          buildSummary({
            id: 'a',
            name: 'Plaza Aragón',
            districtName: 'Centro',
            availability: availabilityRow(60, 10, 100),
          }),
        ]}
        mostUsedStations={[
          buildSummary({
            id: 'a',
            name: 'Plaza Aragón',
            districtName: 'Centro',
            turnoverScore: 120,
          }),
        ]}
        filter="all"
      />,
    );

    expect(html).toContain('Activity');
    expect(html).toContain('No bikes');
    expect(html).toContain('No docks');
    expect(html).toContain('Period: last 14 days');
    expect(html).toContain('See station ranking');
    expect(html).toContain('No bikes 60% of the time (last 14 days)');
    expect(html).toContain('href="/estadisticas/estaciones"');
    expect(html).not.toContain('Sin bicicletas');
  });
});

describe('diagnosis station selection', () => {
  it('sorts the problem union by empty share or full share and keeps five', () => {
    const problemStations = [
      buildSummary({ id: 'e1', name: 'Vacía 20', availability: availabilityRow(20, 0, 100) }),
      buildSummary({ id: 'e2', name: 'Vacía 50', availability: availabilityRow(50, 0, 100) }),
      buildSummary({ id: 'e3', name: 'Vacía 80', availability: availabilityRow(80, 0, 100) }),
      buildSummary({ id: 'e4', name: 'Vacía 10', availability: availabilityRow(10, 0, 100) }),
      buildSummary({ id: 'e5', name: 'Vacía 60', availability: availabilityRow(60, 0, 100) }),
      buildSummary({ id: 'e6', name: 'Vacía 30', availability: availabilityRow(30, 0, 100) }),
      buildSummary({ id: 'f1', name: 'Llena 20', availability: availabilityRow(0, 20, 100) }),
      buildSummary({ id: 'f2', name: 'Llena 90', availability: availabilityRow(0, 90, 100) }),
      buildSummary({ id: 'f3', name: 'Llena 40', availability: availabilityRow(0, 40, 100) }),
      buildSummary({ id: 'f4', name: 'Llena 70', availability: availabilityRow(0, 70, 100) }),
      buildSummary({ id: 'f5', name: 'Llena 60', availability: availabilityRow(0, 60, 100) }),
      buildSummary({ id: 'f6', name: 'Llena 10', availability: availabilityRow(0, 10, 100) }),
    ];

    expect(
      selectHomeDiagnosisStations({
        tab: 'empty',
        problemStations,
        mostUsedStations: [],
        filter: 'all',
      }).map((summary) => summary.station.id),
    ).toEqual(['e3', 'e5', 'e2', 'e6', 'e1']);

    expect(
      selectHomeDiagnosisStations({
        tab: 'full',
        problemStations,
        mostUsedStations: [],
        filter: 'all',
      }).map((summary) => summary.station.id),
    ).toEqual(['f2', 'f4', 'f5', 'f3', 'f1']);
  });

  it('sorts activity by turnover and applies the current availability quick filter', () => {
    const mostUsedStations = [
      buildSummary({ id: 'a1', name: 'Activa 10', turnoverScore: 10 }),
      buildSummary({ id: 'a2', name: 'Activa 120', turnoverScore: 120 }),
      buildSummary({ id: 'a3', name: 'Activa 60', turnoverScore: 60 }),
      buildSummary({ id: 'a4', name: 'Activa 90', turnoverScore: 90 }),
      buildSummary({ id: 'a5', name: 'Activa 30', turnoverScore: 30 }),
      buildSummary({ id: 'a6', name: 'Activa 150', turnoverScore: 150, bikesAvailable: 0 }),
    ];

    expect(
      selectHomeDiagnosisStations({
        tab: 'activity',
        problemStations: [],
        mostUsedStations,
        filter: 'all',
      }).map((summary) => summary.station.id),
    ).toEqual(['a6', 'a2', 'a4', 'a3', 'a5']);

    expect(
      selectHomeDiagnosisStations({
        tab: 'activity',
        problemStations: [],
        mostUsedStations,
        filter: 'bikes',
      }).map((summary) => summary.station.id),
    ).toEqual(['a2', 'a4', 'a3', 'a5', 'a1']);
  });

  it('builds localized period metrics for empty and full shares', () => {
    expect(buildStationPeriodMetricLabel('empty', availabilityRow(60, 10, 100), 'es')).toBe(
      'Sin bicis el 60% del tiempo (últimos 14 días)',
    );
    expect(buildStationPeriodMetricLabel('full', availabilityRow(60, 10, 100), 'es')).toBe(
      'Llena el 10% del tiempo (últimos 14 días)',
    );
    expect(buildStationPeriodMetricLabel('empty', availabilityRow('60', '10', '100'), 'en')).toBe(
      'No bikes 60% of the time (last 14 days)',
    );
    expect(buildStationPeriodMetricLabel('full', null, 'es')).toBeNull();
    expect(buildStationPeriodMetricLabel('empty', availabilityRow(60, 10, 0), 'es')).toBeNull();
    expect(getHomeDiagnosisCopy('en').tabs).toEqual({
      activity: 'Activity',
      empty: 'No bikes',
      full: 'No docks',
    });
  });
});
