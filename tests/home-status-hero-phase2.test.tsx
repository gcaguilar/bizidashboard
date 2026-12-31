// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeStatusHero, type HomeStatusFilter } from '@/app/_components/HomeStatusHero';
import { buildHomeDistribution } from '@/lib/home-distribution';
import { resetInstanceConfig } from '@/lib/instance-config';
import { buildNetworkBriefing } from '@/lib/network-briefing';
import type { StationSnapshot } from '@/lib/api-types';

const { routeLocation } = vi.hoisted(() => ({
  routeLocation: { pathname: '/', publicHref: '/' },
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    useLocation: () => routeLocation,
  };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

const NOW = new Date('2026-04-01T12:00:00.000Z');
const FRESH_AT = '2026-04-01T11:59:00.000Z';
const STALE_AT = '2026-04-01T11:29:00.000Z';

function station(overrides: Partial<StationSnapshot> & { id: string }): StationSnapshot {
  return {
    name: `Estación ${overrides.id}`,
    lat: 41.65,
    lon: -0.88,
    capacity: 20,
    bikesAvailable: 8,
    anchorsFree: 8,
    recordedAt: FRESH_AT,
    ...overrides,
  };
}

const distribution = buildHomeDistribution([
  station({ id: 'balanced-1' }),
  station({ id: 'balanced-2', bikesAvailable: 3, anchorsFree: 3 }),
  station({ id: 'low', bikesAvailable: 2 }),
  station({ id: 'empty', bikesAvailable: 0 }),
  station({ id: 'full', anchorsFree: 0 }),
  station({ id: 'invalid', capacity: 0 }),
]);

function buildProps(generatedAt = FRESH_AT) {
  const briefing = buildNetworkBriefing({
    stations: [station({ id: '1', bikesAvailable: 0 })],
    activeAlertsCount: 1,
    coverageDays: 30,
    lastUpdatedAt: generatedAt || null,
    pipelineHealthy: true,
  });
  return {
    briefing,
    health: briefing.health,
    bikesAvailable: 148,
    anchorsFreeTotal: 352,
    activeStationsCount: 20,
    criticalStationsCount: 3,
    topCriticalDistricts: [{ name: 'Centro', slug: 'centro', criticalCount: 3 }],
    generatedAt,
    distribution,
  };
}

function captureFilters(): HomeStatusFilter[] {
  const details: HomeStatusFilter[] = [];
  window.addEventListener('home-filter', (event) => {
    details.push((event as CustomEvent<HomeStatusFilter>).detail);
  });
  return details;
}

describe('HomeStatusHero phase 2', () => {
  beforeEach(() => {
    routeLocation.pathname = '/';
    routeLocation.publicHref = '/';
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    resetInstanceConfig();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    resetInstanceConfig();
  });

  it('dispatches home-filter with the expected detail when each metric is clicked or activated by keyboard', () => {
    const details = captureFilters();
    render(<HomeStatusHero {...buildProps()} />);

    for (const filter of ['bikes', 'anchors', 'all', 'critical'] as const) {
      fireEvent.click(screen.getByText(
        filter === 'bikes'
          ? 'Bicis disponibles'
          : filter === 'anchors'
            ? 'Huecos libres'
            : filter === 'all'
              ? 'Estaciones operativas'
              : 'Sin bici o sin hueco',
      ));
    }
    expect(details).toEqual(['bikes', 'anchors', 'all', 'critical']);

    const criticalCard = screen.getByText('Sin bici o sin hueco').closest('[role="button"]');
    expect(criticalCard).not.toBeNull();
    if (criticalCard) {
      fireEvent.keyDown(criticalCard, { key: 'Enter' });
      fireEvent.keyDown(criticalCard, { key: ' ' });
    }
    expect(details.slice(-2)).toEqual(['critical', 'critical']);
  });

  it('renders the exclusive distribution with counts and percentages', () => {
    render(<HomeStatusHero {...buildProps()} />);

    expect(screen.getByText('Cómo se reparten las estaciones de Zaragoza')).toBeTruthy();
    for (const label of ['Equilibradas', 'Baja disponibilidad', 'Vacías', 'Llenas', 'Inválidas']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    expect(screen.getByRole('img', { name: /Distribución de estaciones de Zaragoza/ })).toBeTruthy();
  });

  it('omits the distribution block when no distribution is provided', () => {
    const props = buildProps();
    render(
      <HomeStatusHero
        briefing={props.briefing}
        health={props.health}
        bikesAvailable={props.bikesAvailable}
        anchorsFreeTotal={props.anchorsFreeTotal}
        activeStationsCount={props.activeStationsCount}
        criticalStationsCount={props.criticalStationsCount}
        topCriticalDistricts={props.topCriticalDistricts}
        generatedAt={props.generatedAt}
      />,
    );

    expect(screen.queryByText(/Cómo se reparten las estaciones/)).toBeNull();
  });

  it('shows the real sample time and warns when the sample is stale', () => {
    const stale = render(<HomeStatusHero {...buildProps(STALE_AT)} />);
    expect(screen.getByText(/Actualizado/)).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('desactualizados');
    expect(screen.getByRole('status').textContent).toContain('30');
    stale.unmount();

    const fresh = render(<HomeStatusHero {...buildProps(FRESH_AT)} />);
    expect(screen.queryByRole('status')).toBeNull();
    fresh.unmount();

    render(<HomeStatusHero {...buildProps('')} />);
    expect(screen.getByText('Última muestra: sin datos')).toBeTruthy();
    expect(screen.queryByText(/Actualizado/)).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('renders distribution, stale notice and labels in English under /en', () => {
    routeLocation.pathname = '/';
    routeLocation.publicHref = '/en';

    render(<HomeStatusHero {...buildProps(STALE_AT)} />);

    expect(screen.getByText('How stations are distributed in Zaragoza')).toBeTruthy();
    for (const label of ['Balanced', 'Low availability', 'Empty', 'Full', 'Invalid']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    expect(screen.getByRole('status').textContent).toContain('out of date');
    expect(screen.getByRole('status').textContent).toContain('30');
    expect(screen.queryByText('Equilibradas')).toBeNull();
    expect(screen.queryByText('Vacías')).toBeNull();
  });

  it('uses the configured city name dynamically', () => {
    vi.stubEnv('CITY', 'sevilla');
    vi.stubEnv('CITY_NAME', 'Sevilla');
    resetInstanceConfig();

    render(<HomeStatusHero {...buildProps()} />);

    expect(screen.getByText('Cómo se reparten las estaciones de Sevilla')).toBeTruthy();
    expect(screen.queryByText(/Zaragoza/)).toBeNull();
  });
});
