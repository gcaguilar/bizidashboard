// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import {
  buildActivityTrendPayload,
  createEmptyActivityTrendPayload,
  type ActivityTrendPayload,
} from '@/lib/activity-trend';

const {
  getActivityTrendMock,
  trackEventMock,
  captureExceptionMock,
  routeLocation,
} = vi.hoisted(() => ({
  getActivityTrendMock: vi.fn(),
  trackEventMock: vi.fn(),
  captureExceptionMock: vi.fn(),
  routeLocation: { pathname: '/', publicHref: '/' },
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>(
    '@tanstack/react-router',
  );
  return {
    ...actual,
    useLocation: () => routeLocation,
  };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    ctaEvent,
  }: {
    children: ReactNode;
    href?: string;
    ctaEvent?: { ctaId?: string };
  }) => (
    <a href={href} data-cta-id={ctaEvent?.ctaId}>
      {children}
    </a>
  ),
}));

vi.mock('@/lib/analytics', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/analytics')>();
  return {
    ...actual,
    trackEvent: trackEventMock,
  };
});

vi.mock('@/lib/sentry-reporting', () => ({
  captureExceptionWithContext: captureExceptionMock,
}));

vi.mock('@/server-functions/activity-trend', () => ({
  getActivityTrend: getActivityTrendMock,
  activityTrendQueryOptions: () => ({
    queryKey: ['home', 'activity-trend'] as const,
    queryFn: () => getActivityTrendMock(),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: false,
  }),
}));

import { ActivityTrend } from '@/app/_components/home/ActivityTrend';

const NOW = '2026-12-31T12:00:00.000Z';
const FIXTURE: ActivityTrendPayload = buildActivityTrendPayload(
  [
    { day: '2026-12-24', demandScore: 20, sampleCount: 100 },
    { day: '2026-12-25', demandScore: 99, sampleCount: 10 },
    { day: '2026-12-27', demandScore: 30, sampleCount: 100 },
    { day: '2026-12-28', demandScore: 40, sampleCount: 100 },
    { day: '2026-12-29', demandScore: 50, sampleCount: 100 },
    { day: '2026-12-30', demandScore: 60, sampleCount: 100 },
    { day: '2026-12-31', demandScore: 35, sampleCount: 60 },
  ],
  NOW,
);

let observerCallback: IntersectionObserverCallback | null = null;

class MockIntersectionObserver {
  constructor(callback: IntersectionObserverCallback) {
    observerCallback = callback;
  }

  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

async function triggerVisible() {
  await act(async () => {
    observerCallback?.(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    );
  });
}

function renderActivityTrend() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ActivityTrend />
    </QueryClientProvider>,
  );
}

describe('ActivityTrend', () => {
  beforeEach(() => {
    observerCallback = null;
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
    getActivityTrendMock.mockReset();
    getActivityTrendMock.mockResolvedValue(FIXTURE);
    trackEventMock.mockReset();
    captureExceptionMock.mockReset();
    routeLocation.pathname = '/';
    routeLocation.publicHref = '/';
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('defers loading until the section approaches the viewport', async () => {
    const ssr = renderToStaticMarkup(<ActivityTrend />);
    expect(ssr).toContain('Actividad diaria estimada');
    expect(ssr).toContain('Cargando actividad diaria…');
    expect(getActivityTrendMock).not.toHaveBeenCalled();

    renderActivityTrend();
    expect(screen.getByText('Cargando actividad diaria…')).toBeTruthy();
    expect(getActivityTrendMock).not.toHaveBeenCalled();

    await triggerVisible();
    await screen.findByRole('img', { name: /Gráfico de actividad diaria estimada/ });
    expect(getActivityTrendMock).toHaveBeenCalledTimes(1);
  });

  it('renders the accessible chart, statistics, gaps and incomplete days with evolution link', async () => {
    const { container } = renderActivityTrend();
    await triggerVisible();

    const chart = await screen.findByRole('img', {
      name: /Gráfico de actividad diaria estimada en Zaragoza \(30 días\)/,
    });
    const label = chart.getAttribute('aria-label') ?? '';
    expect(label).toContain('media 40');
    expect(label).toContain('máximo 60');
    expect(label).toContain('mínimo 20');
    expect(label).toContain('Días incompletos: 2');
    expect(label).toContain('Días sin datos: 23');

    expect(screen.getByRole('button', { name: '30 días' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByRole('button', { name: '7 días' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '90 días' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Todo' })).toBeTruthy();
    expect(screen.getByText('Media')).toBeTruthy();
    expect(screen.getByText('Máximo')).toBeTruthy();
    expect(screen.getByText('Mínimo')).toBeTruthy();
    expect(screen.getByText('Variación')).toBeTruthy();
    expect(screen.getByText('Sin periodo equivalente')).toBeTruthy();
    expect(screen.getByText(/Días incompletos: 2\./)).toBeTruthy();
    expect(screen.getByText(/Días sin datos: 23\./)).toBeTruthy();

    const evolutionLinks = screen.getAllByRole('link', { name: 'Ver evolución de la red' });
    expect(evolutionLinks.some((link) => link.getAttribute('href') === '/estadisticas/evolucion')).toBe(
      true,
    );
    expect(evolutionLinks[0]?.getAttribute('data-cta-id')).toBe('open_evolution');

    const missing = container.querySelector('g[data-day="2026-12-26"][data-status="missing"]');
    expect(missing).not.toBeNull();
    expect(missing?.querySelector('rect')).toBeNull();
    const incomplete = container.querySelector('g[data-day="2026-12-25"][data-status="incomplete"]');
    expect(incomplete?.querySelector('rect')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '7 días' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '7 días' }).getAttribute('aria-pressed')).toBe(
        'true',
      );
      expect(screen.getByRole('img').getAttribute('aria-label')).toContain('media 45');
    });
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('máximo 60');
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('mínimo 30');
    expect(screen.getByText('+125%')).toBeTruthy();
    expect(screen.getByText('vs. periodo equivalente anterior')).toBeTruthy();
    expect(trackEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'filter_change',
        payload: expect.objectContaining({
          module: 'home_activity_trend',
          source: 'home_activity_trend',
          destination: 'last_7_days',
          filter_category: 'time_window',
        }),
      }),
    );
  });

  it('uses the English locale copy and range labels', async () => {
    routeLocation.publicHref = '/en';
    renderActivityTrend();
    await triggerVisible();

    await screen.findByRole('img', { name: /Estimated daily activity chart/ });
    expect(screen.getByText('Estimated daily activity')).toBeTruthy();
    expect(screen.queryByText('Actividad diaria estimada')).toBeNull();
    expect(screen.getByRole('button', { name: '7 days' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '30 days' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '90 days' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'All' })).toBeTruthy();
    expect(screen.getByText('Average')).toBeTruthy();
    expect(screen.getByText(/Incomplete days: 2\./)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'View network evolution' }).getAttribute('href'),
    ).toBe('/estadisticas/evolucion');
  });

  it('isolates query failures, reports analytics and allows retrying', async () => {
    getActivityTrendMock.mockRejectedValueOnce(new Error('network down'));
    renderActivityTrend();
    await triggerVisible();

    expect(await screen.findByText('No se pudo cargar la actividad diaria')).toBeTruthy();
    expect(captureExceptionMock).toHaveBeenCalled();
    expect(trackEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'data_load_error',
        payload: expect.objectContaining({
          module: 'home_activity_trend',
          source: 'home_activity_trend',
          error_category: 'network',
          result: 'error',
        }),
      }),
    );

    getActivityTrendMock.mockResolvedValueOnce(FIXTURE);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await screen.findByRole('img', { name: /Gráfico de actividad diaria estimada/ });
  });

  it('shows an isolated empty state and tracks it', async () => {
    getActivityTrendMock.mockResolvedValue(createEmptyActivityTrendPayload(NOW));
    renderActivityTrend();
    await triggerVisible();

    expect(await screen.findByText('Todavía no hay actividad diaria suficiente')).toBeTruthy();
    expect(trackEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'empty_state_view',
        payload: expect.objectContaining({
          feature: 'activity_trend',
          module: 'home_activity_trend',
        }),
      }),
    );
    expect(
      screen.getByRole('link', { name: 'Ver evolución de la red' }).getAttribute('href'),
    ).toBe('/estadisticas/evolucion');
  });

  it('treats an error payload from the isolated service as an error state', async () => {
    getActivityTrendMock.mockResolvedValue(createEmptyActivityTrendPayload(NOW, 'error'));
    renderActivityTrend();
    await triggerVisible();

    expect(await screen.findByText('No se pudo cargar la actividad diaria')).toBeTruthy();
    expect(trackEventMock).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'data_load_error' }),
    );
  });
});
