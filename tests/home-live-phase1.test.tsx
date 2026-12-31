// @vitest-environment jsdom

import { act, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StationSnapshot } from '@/lib/api-types';
import { resetInstanceConfig } from '@/lib/instance-config';

const { routeLocation } = vi.hoisted(() => ({
  routeLocation: { pathname: '/', publicHref: '/' },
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

import { HomeLiveSection } from '@/app/_components/home/HomeLiveSection';

function buildStation(overrides: Partial<StationSnapshot> & { id: string }): StationSnapshot {
  return {
    name: `Estación ${overrides.id}`,
    lat: 41.65,
    lon: -0.88,
    capacity: 20,
    bikesAvailable: 5,
    anchorsFree: 5,
    recordedAt: '2026-04-01T11:59:00.000Z',
    ...overrides,
  };
}

const STATIONS: StationSnapshot[] = [
  buildStation({ id: '1' }),
  buildStation({ id: '2', bikesAvailable: 0 }),
  buildStation({ id: '3', anchorsFree: 0 }),
  buildStation({ id: '4' }),
  buildStation({ id: '5' }),
  buildStation({ id: '6' }),
];

const BASE_PROPS = {
  stations: STATIONS,
  districts: [{ name: 'Centro', slug: 'centro' }],
  problemStations: [],
  mostUsedStations: [],
};

describe('HomeLiveSection fase 1', () => {
  beforeEach(() => {
    routeLocation.pathname = '/';
    routeLocation.publicHref = '/';
    window.localStorage.clear();
    vi.stubEnv('FEATURE_BICIRADAR_PROMO', 'true');
    resetInstanceConfig();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
    resetInstanceConfig();
  });

  it('renders the 45/55 hero, actions, compact favorites, single map and slot ordering', () => {
    const html = renderToStaticMarkup(
      <HomeLiveSection
        {...BASE_PROPS}
        intro={<h1>INTRO_MARKER</h1>}
        nearby={<div>NEARBY_MARKER</div>}
        districtOverview={<section>DISTRICT_OVERVIEW_MARKER</section>}
      >
        <div>CHILD_SLOT_MARKER</div>
      </HomeLiveSection>,
    );

    expect(html).toContain('lg:grid-cols-[45fr_55fr]');
    expect(html).toContain('INTRO_MARKER');
    expect(html).toContain('Encontrar bici');
    expect(html).toContain('Devolver bici');
    expect(html).toContain('Buscar tu estación o barrio…');
    expect(html).toContain('Mis estaciones');
    expect(html).toContain('Abrir mapa avanzado');
    expect(html).toContain('href="/dashboard"');
    expect(html.match(/El mapa se carga al llegar aquí/g)).toHaveLength(1);
    expect(html.match(/data-testid="map-engine"|home-live-map/g)?.length).toBeGreaterThan(0);

    const filterActionsIndex = html.indexOf('Devolver bici');
    const filterChipsIndex = html.indexOf('Sin bici o sin hueco');
    const nearbyIndex = html.indexOf('NEARBY_MARKER');
    const favoritesIndex = html.indexOf('home-favorites-title');
    expect(filterActionsIndex).toBeGreaterThanOrEqual(0);
    expect(filterChipsIndex).toBeGreaterThan(filterActionsIndex);
    expect(nearbyIndex).toBeGreaterThan(filterChipsIndex);
    expect(nearbyIndex).toBeLessThan(favoritesIndex);

    const childIndex = html.indexOf('CHILD_SLOT_MARKER');
    const introIndex = html.indexOf('INTRO_MARKER');
    const diagnosisIndex = html.indexOf('Conviene revisar');
    const districtIndex = html.indexOf('DISTRICT_OVERVIEW_MARKER');
    expect(introIndex).toBeGreaterThanOrEqual(0);
    expect(childIndex).toBeGreaterThan(introIndex);
    expect(childIndex).toBeLessThan(diagnosisIndex);
    expect(districtIndex).toBeGreaterThan(childIndex);
    expect(districtIndex).toBeLessThan(diagnosisIndex);
  });

  it('renders the new hero copy and advanced map link in English', () => {
    routeLocation.pathname = '/en';
    routeLocation.publicHref = '/en';
    const html = renderToStaticMarkup(<HomeLiveSection {...BASE_PROPS} />);

    expect(html).toContain('Find a bike');
    expect(html).toContain('Return a bike');
    expect(html).toContain('Open advanced map');
    expect(html).toContain('No bike or no dock');
    expect(html).toContain('Stations with bikes available');
    expect(html).not.toContain('Encontrar bici');
    expect(html).not.toContain('Abrir mapa avanzado');
  });

  it('filters from the shared home-filter CustomEvent and from the quick actions', () => {
    render(<HomeLiveSection {...BASE_PROPS} />);

    expect(screen.getByText('6 de 6 estaciones')).toBeTruthy();

    act(() => {
      window.dispatchEvent(new CustomEvent('home-filter', { detail: 'bikes' }));
    });
    expect(screen.getByText('5 de 6 estaciones')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Encontrar bici/ }).getAttribute('aria-pressed')).toBe('true');

    act(() => {
      window.dispatchEvent(new CustomEvent('home-filter', { detail: 'anchors' }));
    });
    expect(screen.getByText('5 de 6 estaciones')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Devolver bici/ }).getAttribute('aria-pressed')).toBe('true');

    act(() => {
      window.dispatchEvent(new CustomEvent('home-filter', { detail: 'critical' }));
    });
    expect(screen.getByText('2 de 6 estaciones')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Sin bici o sin hueco/ }).getAttribute('aria-pressed')).toBe('true');

    act(() => {
      window.dispatchEvent(new CustomEvent('home-filter', { detail: 'all' }));
    });
    expect(screen.getByText('6 de 6 estaciones')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Todas' }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /Encontrar bici/ }));
    expect(screen.getByText('5 de 6 estaciones')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Encontrar bici/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('does not request geolocation automatically', () => {
    const getCurrentPosition = vi.fn();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });

    render(<HomeLiveSection {...BASE_PROPS} />);

    expect(getCurrentPosition).not.toHaveBeenCalled();
  });
});
