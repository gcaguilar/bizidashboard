// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DistrictSeoRow } from '@/lib/seo-districts';
import { buildDistrictOverviewData } from '@/lib/home-district-overview';

const {
  getDistrictOverviewDataMock,
  navigateMock,
  routeLocation,
  trackEventMock,
} = vi.hoisted(() => ({
  getDistrictOverviewDataMock: vi.fn(),
  navigateMock: vi.fn(),
  routeLocation: { pathname: '/', publicHref: '/' },
  trackEventMock: vi.fn(),
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>(
    '@tanstack/react-router',
  );
  return {
    ...actual,
    useLocation: () => routeLocation,
    useNavigate: () => navigateMock,
  };
});

vi.mock('@/lib/analytics', async () => {
  const actual = await vi.importActual<typeof import('@/lib/analytics')>('@/lib/analytics');
  return { ...actual, trackEvent: trackEventMock };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    className,
  }: {
    children: React.ReactNode;
    href: string;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('@/server-functions/district-overview', () => ({
  getDistrictOverviewData: getDistrictOverviewDataMock,
}));

const rows: DistrictSeoRow[] = [
  {
    slug: 'centro',
    name: 'Centro',
    stationCount: 2,
    bikesAvailable: 12,
    anchorsFree: 8,
    capacity: 40,
    avgTurnover: 120,
    avgAvailabilityRisk: 4,
    topStations: [],
  },
  {
    slug: 'delicias',
    name: 'Delicias',
    stationCount: 1,
    bikesAvailable: 6,
    anchorsFree: 4,
    capacity: 20,
    avgTurnover: 80,
    avgAvailabilityRisk: 2,
    topStations: [],
  },
  {
    slug: 'actur',
    name: 'Actur',
    stationCount: 1,
    bikesAvailable: 8,
    anchorsFree: 2,
    capacity: 20,
    avgTurnover: 60,
    avgAvailabilityRisk: 1,
    topStations: [],
  },
  {
    slug: 'alminar',
    name: 'Alminar',
    stationCount: 1,
    bikesAvailable: 4,
    anchorsFree: 6,
    capacity: 20,
    avgTurnover: 40,
    avgAvailabilityRisk: 5,
    topStations: [],
  },
  {
    slug: 'casco',
    name: 'Casco',
    stationCount: 1,
    bikesAvailable: 7,
    anchorsFree: 3,
    capacity: 20,
    avgTurnover: 20,
    avgAvailabilityRisk: 3,
    topStations: [],
  },
  {
    slug: 'sur',
    name: 'Sur',
    stationCount: 1,
    bikesAvailable: 5,
    anchorsFree: 5,
    capacity: 20,
    avgTurnover: 100,
    avgAvailabilityRisk: 2,
    topStations: [],
  },
];

function buildFixture() {
  return buildDistrictOverviewData({
    rows,
    stationDistricts: [
      { stationId: 'c1', districtSlug: 'centro' },
      { stationId: 'c2', districtSlug: 'centro' },
      { stationId: 'd1', districtSlug: 'delicias' },
      { stationId: 'a1', districtSlug: 'actur' },
      { stationId: 'l1', districtSlug: 'alminar' },
      { stationId: 'h1', districtSlug: 'casco' },
      { stationId: 's1', districtSlug: 'sur' },
    ],
    hourlyProfiles: [
      { stationId: 'c1', hour: 8, sampleCount: 100, emptyShare: 0.1, fullShare: 0.05 },
      { stationId: 'c2', hour: 18, sampleCount: 100, emptyShare: 0.1, fullShare: 0.05 },
      { stationId: 'd1', hour: 9, sampleCount: 100, emptyShare: 0.2, fullShare: 0.1 },
      { stationId: 'a1', hour: 17, sampleCount: 100, emptyShare: 0.05, fullShare: 0.05 },
      { stationId: 'l1', hour: 18, sampleCount: 100, emptyShare: 0.2, fullShare: 0.2 },
      { stationId: 'h1', hour: 19, sampleCount: 100, emptyShare: 0.1, fullShare: 0.1 },
      { stationId: 's1', hour: 7, sampleCount: 100, emptyShare: 0.02, fullShare: 0.03 },
    ],
    rankingPeriod: {
      start: '2026-04-17T00:00:00.000Z',
      end: '2026-05-01T00:00:00.000Z',
    },
    rankingDataAvailable: true,
    generatedAt: '2026-05-02T10:00:00.000Z',
    recordedAt: '2026-05-02T09:55:00.000Z',
    dataState: 'ok',
    nowIso: '2026-05-15T10:00:00.000Z',
  });
}

async function renderOverview() {
  const { DistrictOverview } = await import('@/app/_components/home/DistrictOverview');
  return render(<DistrictOverview />);
}

beforeEach(() => {
  vi.clearAllMocks();
  routeLocation.pathname = '/';
  routeLocation.publicHref = '/';
  navigateMock.mockResolvedValue(undefined);
  getDistrictOverviewDataMock.mockResolvedValue(buildFixture());
});

afterEach(() => {
  cleanup();
});

describe('DistrictOverview', () => {
  it('lazy-loads a five-district ranking, switches metric definitions/periods and navigates the selector to a real profile', async () => {
    await renderOverview();

    expect(screen.getByText('Cargando ranking de barrios…')).toBeTruthy();
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Barrios con mejor disponibilidad histórica' }),
      ).toBeTruthy(),
    );

    expect(getDistrictOverviewDataMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: 'Ranking de barrios' })).toBeTruthy();
    expect(screen.getAllByTestId('district-overview-bar')).toHaveLength(5);

    const availabilityList = screen.getByRole('list', {
      name: /Barrios con mejor disponibilidad histórica/,
    });
    const availabilityItems = within(availabilityList).getAllByRole('listitem');
    expect(availabilityItems).toHaveLength(5);
    expect(availabilityItems.map((item) => item.getAttribute('data-slug'))).toEqual([
      'sur',
      'actur',
      'centro',
      'casco',
      'delicias',
    ]);
    expect(availabilityItems[0]?.textContent).toContain('95% del tiempo con servicio');
    expect(availabilityItems[2]?.textContent).toContain('2/2 estaciones con perfil horario');
    expect(screen.getByText(/Porcentaje ponderado de horas-estación con servicio/)).toBeTruthy();
    expect(screen.getByText('Periodo: últimos 30 días')).toBeTruthy();
    expect(screen.queryByRole('article')).toBeNull();
    expect(screen.getAllByRole('list')).toHaveLength(1);

    const metricSelect = screen.getByRole('combobox', { name: 'Ranking por' });
    fireEvent.change(metricSelect, { target: { value: 'activity' } });
    expect(
      screen.getByRole('heading', { name: 'Barrios con más actividad normalizada' }),
    ).toBeTruthy();
    expect(screen.getAllByTestId('district-overview-bar')).toHaveLength(5);
    const activityList = screen.getByRole('list', {
      name: /Barrios con más actividad normalizada/,
    });
    expect(within(activityList).getAllByRole('listitem')[0]?.textContent).toContain('Centro');
    expect(within(activityList).getAllByRole('listitem')[0]?.textContent).toContain(
      '600 puntos de actividad / 100 huecos',
    );
    expect(screen.getByText(/normalizado por 100 anclajes/)).toBeTruthy();
    expect(screen.getByText(/no son viajes oficiales/)).toBeTruthy();
    expect(screen.getByText(/Periodo del ranking: 17 abr 2026 – 1 may 2026/)).toBeTruthy();

    fireEvent.change(metricSelect, { target: { value: 'problems' } });
    expect(screen.getByRole('heading', { name: 'Barrios con más problemas' })).toBeTruthy();
    const problemsList = screen.getByRole('list', {
      name: /Barrios con más problemas/,
    });
    const problemItems = within(problemsList).getAllByRole('listitem');
    expect(problemItems).toHaveLength(5);
    expect(problemItems[0]?.textContent).toContain('Alminar');
    expect(problemItems[0]?.textContent).toContain('40% del tiempo con problemas');
    expect(problemItems[0]?.textContent).toContain(
      'Vacío 20% · Lleno 20% · Sin bicis el 20% del tiempo',
    );
    expect(screen.getByText(/horas-estación vacías o llenas/)).toBeTruthy();
    expect(screen.getByText('Periodo: últimos 30 días')).toBeTruthy();

    const districtSelect = screen.getByRole('combobox', {
      name: 'Ir a la ficha de un barrio',
    });
    expect(within(districtSelect).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Elige un barrio…',
      'Actur',
      'Alminar',
      'Casco',
      'Centro',
      'Delicias',
      'Sur',
    ]);
    fireEvent.change(districtSelect, { target: { value: 'centro' } });
    expect(navigateMock).toHaveBeenCalledWith({ to: '/estadisticas/barrios/centro' });

    expect(screen.getByRole('link', { name: 'Ver todos los barrios' }).getAttribute('href')).toBe(
      '/estadisticas/barrios',
    );
    expect(
      screen
        .getAllByRole('link', { name: 'Centro' })
        .map((link) => link.getAttribute('href')),
    ).toContain('/estadisticas/barrios/centro');

    expect(trackEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'entity_select',
        payload: expect.objectContaining({
          entity_type: 'district',
          source: 'home_district_selector',
          module: 'home_districts',
        }),
      }),
    );
    expect(trackEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'filter_change',
        payload: expect.objectContaining({
          module: 'home_districts',
          source: 'home_district_metric',
          destination: 'problems',
          filter_category: 'district_ranking_metric',
        }),
      }),
    );
  });

  it('renders all copy in English from useT locale without exposing Spanish strings', async () => {
    routeLocation.pathname = '/en';
    routeLocation.publicHref = '/en';
    await renderOverview();

    await waitFor(() =>
      expect(
        screen.getByRole('heading', {
          name: 'Districts with the best historical availability',
        }),
      ).toBeTruthy(),
    );

    expect(screen.getByRole('heading', { name: 'District ranking' })).toBeTruthy();
    expect(screen.getByText('See all districts')).toBeTruthy();
    expect(screen.getByText('Rank by')).toBeTruthy();
    expect(screen.getByText(/Weighted share of station-hours with service/)).toBeTruthy();
    expect(screen.getByText('Period: last 30 days')).toBeTruthy();
    expect(screen.getByText('95% of the time with service')).toBeTruthy();
    expect(screen.getByText('2/2 stations with hourly profile')).toBeTruthy();
    expect(
      screen.getByRole('combobox', { name: 'Go to a district profile' }),
    ).toBeTruthy();
    expect(screen.getByText('Pick a district…')).toBeTruthy();

    expect(screen.queryByText('Ranking de barrios')).toBeNull();
    expect(screen.queryByText('Ver todos los barrios')).toBeNull();
    expect(screen.queryByText('Periodo: últimos 30 días')).toBeNull();
    expect(screen.queryByText(/Porcentaje ponderado/)).toBeNull();
    expect(screen.queryByText('Ranking por')).toBeNull();
  });

  it('shows an error state, tracks data_load_error and retries the lazy request', async () => {
    getDistrictOverviewDataMock.mockRejectedValueOnce(new Error('network'));
    await renderOverview();

    await waitFor(() =>
      expect(screen.getByText('No se pudo cargar el ranking de barrios')).toBeTruthy(),
    );
    expect(trackEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'data_load_error',
        payload: expect.objectContaining({
          module: 'home_districts',
          feature: 'district_overview',
          operation: 'load',
        }),
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Barrios con mejor disponibilidad histórica' }),
      ).toBeTruthy(),
    );
    expect(getDistrictOverviewDataMock).toHaveBeenCalledTimes(2);
  });

  it('shows the empty state, tracks it and keeps the all-districts link', async () => {
    getDistrictOverviewDataMock.mockResolvedValue({
      ...buildFixture(),
      districts: [],
    });
    await renderOverview();

    await waitFor(() =>
      expect(screen.getByText('No hay barrios con cobertura suficiente para este ranking.')).toBeTruthy(),
    );
    expect(screen.getByRole('link', { name: 'Ver todos los barrios' }).getAttribute('href')).toBe(
      '/estadisticas/barrios',
    );
    expect(trackEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'empty_state_view',
        payload: expect.objectContaining({
          module: 'home_districts',
          feature: 'district_overview',
        }),
      }),
    );
  });
});
