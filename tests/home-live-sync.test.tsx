// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StationSnapshot } from '@/lib/api-types';
import { formatHourMinute, formatInteger } from '@/lib/format';
import { buildNetworkBriefing } from '@/lib/network-briefing';
import { resetInstanceConfig } from '@/lib/instance-config';
import type { HomeDistribution } from '@/lib/home-distribution';
import type { HomeStatusHero } from '@/app/_components/HomeStatusHero';

const { routeLocation, fetchStationsSnapshotMock, fetchStationsMock } = vi.hoisted(() => ({
  routeLocation: { pathname: '/', publicHref: '/' },
  fetchStationsSnapshotMock: vi.fn(),
  fetchStationsMock: vi.fn(),
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    useLocation: () => routeLocation,
    useNavigate: () => vi.fn(),
  };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('@/components/StationFavoriteButton', () => ({
  StationFavoriteButton: () => <button type="button">star</button>,
}));

vi.mock('@/app/dashboard/_components/MapEngine', () => ({
  MapEngine: ({ stations }: { stations: StationSnapshot[] }) => (
    <div data-testid="map-engine">{stations.length}</div>
  ),
}));

vi.mock('@/lib/fetch-stations', () => ({
  fetchStationsSnapshot: fetchStationsSnapshotMock,
  fetchStations: fetchStationsMock,
}));

import { HomeLiveSection } from '@/app/_components/home/HomeLiveSection';
import { HomeStatusHero as HomeStatusHeroComponent } from '@/app/_components/HomeStatusHero';

type HeroProps = React.ComponentProps<typeof HomeStatusHero>;

function buildStation(overrides: Partial<StationSnapshot> & { id: string }): StationSnapshot {
  return {
    name: `Estación ${overrides.id}`,
    lat: 41.65,
    lon: -0.88,
    capacity: 20,
    bikesAvailable: 5,
    anchorsFree: 5,
    recordedAt: '2026-04-01T11:45:00.000Z',
    ...overrides,
  };
}

const STATIONS: StationSnapshot[] = [
  buildStation({ id: '1', recordedAt: '2026-04-01T11:59:00.000Z' }),
  buildStation({ id: '2', bikesAvailable: 0, recordedAt: '2026-04-01T11:59:00.000Z' }),
  buildStation({ id: '3', anchorsFree: 0, recordedAt: '2026-04-01T11:59:00.000Z' }),
  buildStation({ id: '4', recordedAt: '2026-04-01T11:59:00.000Z' }),
  buildStation({ id: '5', recordedAt: '2026-04-01T11:59:00.000Z' }),
  buildStation({ id: '6', recordedAt: '2026-04-01T11:59:00.000Z' }),
];

const LIVE_STATIONS: StationSnapshot[] = [
  buildStation({ id: 'live-empty', bikesAvailable: 0, anchorsFree: 5, recordedAt: '2026-04-01T11:40:00.000Z' }),
  buildStation({ id: 'live-full', bikesAvailable: 5, anchorsFree: 0, recordedAt: '2026-04-01T11:45:00.000Z' }),
  buildStation({ id: 'live-balanced', bikesAvailable: 5, anchorsFree: 5, recordedAt: '2026-04-01T11:45:00.000Z' }),
  buildStation({ id: 'live-low', bikesAvailable: 1, anchorsFree: 5, recordedAt: '2026-04-01T11:45:00.000Z' }),
];

const SSR_DISTRIBUTION: HomeDistribution = {
  balanced: 18,
  low: 1,
  empty: 1,
  full: 0,
  invalid: 0,
  total: 20,
};

function buildSsrProps(): HeroProps {
  const briefing = buildNetworkBriefing(
    {
      stations: [buildStation({ id: 'ssr', recordedAt: '' })],
      activeAlertsCount: 1,
      coverageDays: 30,
      lastUpdatedAt: null,
      pipelineHealthy: true,
    },
    'es',
  );

  return {
    briefing: { ...briefing, current: 'SSR_BRIEFING_MARKER' },
    health: briefing.health,
    bikesAvailable: 148,
    anchorsFreeTotal: 352,
    activeStationsCount: 20,
    criticalStationsCount: 3,
    topCriticalDistricts: [{ name: 'Centro', slug: 'centro', criticalCount: 3 }],
    generatedAt: '',
    distribution: SSR_DISTRIBUTION,
  };
}

function metricCardText(label: string): string {
  return screen.getByText(label).closest('[role="button"]')?.textContent ?? '';
}

describe('HomeLiveSection + HomeStatusHero sync', () => {
  let originalScrollIntoView: typeof HTMLElement.prototype.scrollIntoView | undefined;

  beforeEach(() => {
    routeLocation.pathname = '/';
    routeLocation.publicHref = '/';
    window.localStorage.clear();
    fetchStationsSnapshotMock.mockReset();
    fetchStationsMock.mockReset();
    fetchStationsMock.mockResolvedValue([]);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-04-01T12:00:00.000Z'));
    vi.stubEnv('FEATURE_BICIRADAR_PROMO', 'true');
    resetInstanceConfig();
    originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    window.localStorage.clear();
    resetInstanceConfig();
    if (originalScrollIntoView) {
      HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
    } else {
      delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
    }
  });

  it('recomputes metrics, briefing, distribution and real sample time from the single live fetch', async () => {
    fetchStationsSnapshotMock.mockResolvedValue({
      stations: LIVE_STATIONS,
      generatedAt: '2026-04-01T12:00:00.000Z',
    });

    render(
      <HomeLiveSection
        districts={[]}
        problemStations={[]}
        mostUsedStations={[{ station: LIVE_STATIONS[0], districtName: 'Centro', currentOccupancy: 0, turnover: null, availability: null }]}
      >
        <HomeStatusHeroComponent {...buildSsrProps()} />
      </HomeLiveSection>,
    );

    await waitFor(() => {
      expect(metricCardText('Bicis disponibles')).toContain(formatInteger(11));
    });

    expect(fetchStationsSnapshotMock).toHaveBeenCalledTimes(1);

    expect(metricCardText('Bicis disponibles')).toContain(formatInteger(11));
    expect(metricCardText('Huecos libres')).toContain(formatInteger(15));
    expect(metricCardText('Estaciones operativas')).toContain(formatInteger(4));
    expect(metricCardText('Sin bici o sin hueco')).toContain(formatInteger(2));
    expect(
      screen.getByText('Ahora mismo, 2 estaciones no tienen bicis o huecos libres.'),
    ).toBeTruthy();
    expect(screen.queryByText('SSR_BRIEFING_MARKER')).toBeNull();

    expect(screen.getByText('Equilibradas').closest('li')?.textContent).toContain('25%');
    expect(screen.getByText('Vacías').closest('li')?.textContent).toContain('1');

    const statusSection = document.querySelector(
      'section[aria-labelledby="home-status-reading-title"]',
    );
    expect(statusSection?.getAttribute('data-home-status-source')).toBe('live');
    expect(screen.getByText(/Actualizado/).textContent).toContain(
      formatHourMinute('2026-04-01T11:45:00.000Z'),
    );
  });

  it('keeps the SSR summary and marks it as initial when live data has no real sample time', () => {
    const noSampleStations = LIVE_STATIONS.map((station) => ({ ...station, recordedAt: '' }));

    render(
      <HomeLiveSection
        stations={noSampleStations}
        districts={[]}
        problemStations={[]}
        mostUsedStations={[]}
      >
        <HomeStatusHeroComponent {...buildSsrProps()} />
      </HomeLiveSection>,
    );

    const statusSection = document.querySelector(
      'section[aria-labelledby="home-status-reading-title"]',
    );
    expect(statusSection?.getAttribute('data-home-status-source')).toBe('ssr');
    expect(screen.getByText('Resumen inicial')).toBeTruthy();
    expect(screen.getByText('SSR_BRIEFING_MARKER')).toBeTruthy();
    expect(metricCardText('Bicis disponibles')).toContain(formatInteger(148));
    expect(metricCardText('Huecos libres')).toContain(formatInteger(352));
    expect(screen.getByText('Equilibradas').closest('li')?.textContent).toContain('90%');
    expect(screen.getByText('Última muestra: sin datos')).toBeTruthy();
    expect(screen.getByText('Se concentra sobre todo en Centro.')).toBeTruthy();
  });

  it('reveals the filtered map when a metric is clicked, without fetching again', () => {
    const scrollIntoView = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrollIntoView;

    render(
      <HomeLiveSection
        stations={STATIONS}
        districts={[]}
        problemStations={[]}
        mostUsedStations={[]}
      >
        <HomeStatusHeroComponent {...buildSsrProps()} />
      </HomeLiveSection>,
    );

    expect(screen.getByText('6 de 6 estaciones')).toBeTruthy();
    fireEvent.click(
      screen.getByText('Bicis disponibles').closest('[role="button"]') as HTMLElement,
    );

    expect(screen.getByText('5 de 6 estaciones')).toBeTruthy();
    expect(scrollIntoView).toHaveBeenCalled();
    expect(scrollIntoView.mock.instances[0]).toBe(document.getElementById('home-live-map'));
    expect(
      screen.getByText('Bicis disponibles').closest('[role="button"]')?.getAttribute('aria-pressed'),
    ).toBe('true');
    expect(fetchStationsSnapshotMock).not.toHaveBeenCalled();
  });

  it('shows an error with retry on initial failure and preserves favorites', async () => {
    window.localStorage.setItem(
      'bizidashboard-favorite-stations',
      JSON.stringify(['1', '999']),
    );
    fetchStationsSnapshotMock
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({
        stations: STATIONS,
        generatedAt: '2026-04-01T12:00:00.000Z',
      });

    render(
      <HomeLiveSection districts={[]} problemStations={[]} mostUsedStations={[]} />,
    );

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('No pudimos cargar las estaciones');
    });
    expect(screen.queryByText('El mapa se carga al llegar aquí…')).toBeNull();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
    expect(window.localStorage.getItem('bizidashboard-favorite-stations')).toBe(
      JSON.stringify(['1', '999']),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => {
      expect(screen.getByText('6 de 6 estaciones')).toBeTruthy();
    });
    expect(fetchStationsSnapshotMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(window.localStorage.getItem('bizidashboard-favorite-stations')).toBe(
      JSON.stringify(['1']),
    );
  });

  it('never prunes favorites when the network response is empty', async () => {
    window.localStorage.setItem('bizidashboard-favorite-stations', JSON.stringify(['1']));
    fetchStationsSnapshotMock.mockResolvedValue({ stations: [], generatedAt: null });

    render(
      <HomeLiveSection districts={[]} problemStations={[]} mostUsedStations={[]} />,
    );

    await waitFor(() => {
      expect(screen.getByText('0 de 0 estaciones')).toBeTruthy();
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(window.localStorage.getItem('bizidashboard-favorite-stations')).toBe(
      JSON.stringify(['1']),
    );
  });
});
