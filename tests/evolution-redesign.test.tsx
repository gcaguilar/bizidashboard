// @vitest-environment jsdom
import { act, createElement } from 'react';
import { fireEvent } from '@testing-library/react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EvolutionClient } from '@/app/estadisticas/evolucion/_components/EvolutionClient';
import {
  buildEvolutionShareUrl,
  buildFrameDelta,
  buildFrameEventMap,
  buildTimelineEventMarks,
  formatFrameLabelLocalized,
  type EvolutionEventMarker,
} from '@/app/estadisticas/evolucion/_components/evolution-view-model';
import { buildEvolutionSeries, type EvolutionStationMeta } from '@/lib/evolution-model';
import { buildEventEvolutionHref } from '@/app/eventos/_components/event-view-model';

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    navigationEvent: _navigationEvent,
    ctaEvent: _ctaEvent,
    ...props
  }: {
    children: React.ReactNode;
    href?: string;
    navigationEvent?: unknown;
    ctaEvent?: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/app/_components/ShareButton', () => ({
  ShareButton: ({
    url,
    title,
    text,
  }: {
    url: string;
    title: string;
    text: string;
  }) => (
    <span data-testid="share-instant" data-url={url} data-title={title}>
      {text}
    </span>
  ),
}));


const routeState = vi.hoisted(() => ({
  search: {} as Record<string, string | undefined>,
  pathname: '/estadisticas/evolucion',
  publicHref: '/estadisticas/evolucion',
  navigate: vi.fn(),
}));

vi.mock('@tanstack/react-router', async () => {
  const actual =
    await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    getRouteApi: () => ({
      useSearch: () => routeState.search,
    }),
    useNavigate: () => routeState.navigate,
    useLocation: () => ({
      pathname: routeState.pathname,
      publicHref: routeState.publicHref,
    }),
  };
});

const stations: EvolutionStationMeta[] = [
  { id: '1', name: 'Plaza Uno', lat: 41.65, lon: -0.88, capacity: 20, isActive: true },
  { id: '2', name: 'Calle Dos', lat: 41.66, lon: -0.89, capacity: 12, isActive: true },
];

const days = ['2026-04-14', '2026-04-15', '2026-04-16', '2026-04-17'];

function makeSeries() {
  return buildEvolutionSeries({
    stations,
    rows: days.flatMap((day, index) =>
      stations.map((station) => ({
        stationId: station.id,
        day,
        bikesAvg: 8 + index + (station.id === '1' ? 2 : 0),
        anchorsAvg: 12 - index,
        bikesMin: 4,
        bikesMax: 16,
        anchorsMin: 2,
        anchorsMax: 18,
        occupancyAvg: 0.4 + index * 0.08,
        sampleCount: 24,
      }))
    ),
    granularity: 'day',
    month: '2026-04',
    generatedAt: '2026-04-18T09:30:00.000Z',
  });
}

function makeMeta() {
  return {
    source: 'daily' as const,
    firstDay: '2026-04-14',
    lastDay: '2026-04-17',
    dayCount: 4,
    stationCount: 2,
    months: ['2026-04'],
    stations,
    generatedAt: '2026-04-18T09:30:00.000Z',
  };
}

const events: EvolutionEventMarker[] = [
  {
    id: 'e1',
    year: 2026,
    slug: 'final-four',
    title: 'Final Four',
    from: '2026-04-15',
    to: '2026-04-17',
    category: 'deporte',
    isPublicHoliday: false,
  },
  {
    id: 'e2',
    year: 2026,
    slug: 'fuera-de-rango',
    title: 'Evento lejano',
    from: '2026-06-01',
    to: '2026-06-01',
    category: 'festivo',
    isPublicHoliday: true,
  },
];

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
      },
    },
  });
}

function MapStub() {
  return <div data-testid="evolution-map-stub" />;
}

function renderEvolution() {
  const props = {
    meta: makeMeta(),
    initialSeries: makeSeries(),
    initialParams: { granularity: 'day' as const, month: '2026-04' },
    events,
    MapComponent: MapStub,
  };
  return createElement(
    QueryClientProvider,
    { client: makeQueryClient() },
    createElement(EvolutionClient, props)
  );
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  routeState.search = {};
  routeState.pathname = '/estadisticas/evolucion';
  routeState.publicHref = '/estadisticas/evolucion';
  routeState.navigate.mockReset();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }),
  });
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('evolution event marks and sharing helpers', () => {
  it('maps real calendar events to overlapping frames and ignores events outside the range', () => {
    const frames = days.map((key) => ({ key }));
    const frameMap = buildFrameEventMap(frames, events, 'day');

    expect(frameMap.get('2026-04-14')).toBeUndefined();
    expect(frameMap.get('2026-04-15')?.map((event) => event.id)).toEqual(['e1']);
    expect(frameMap.get('2026-04-17')?.map((event) => event.id)).toEqual(['e1']);

    const marks = buildTimelineEventMarks(frames, events, 'day');
    expect(marks).toHaveLength(1);
    expect(marks[0]).toMatchObject({ frameIndex: 1, event: { id: 'e1' } });

    const weekMap = buildFrameEventMap([{ key: '2026-04-13' }], events, 'week');
    expect(weekMap.get('2026-04-13')?.map((event) => event.id)).toEqual(['e1']);
    const monthMap = buildFrameEventMap([{ key: '2026-04-01' }], events, 'month');
    expect(monthMap.get('2026-04-01')?.map((event) => event.id)).toEqual(['e1']);
  });

  it('builds a share URL with the current instant and metric', () => {
    const url = buildEvolutionShareUrl({
      granularity: 'day',
      month: '2026-04',
      metric: 'activity',
      date: '2026-04-15',
      station: '1',
      baseUrl: 'https://example.test',
    });
    expect(url).toBe(
      'https://example.test/estadisticas/evolucion?granularity=day&month=2026-04&metric=activity&date=2026-04-15&station=1'
    );
    const weekUrl = buildEvolutionShareUrl({
      granularity: 'week',
      month: '2026-04',
      metric: 'availability',
      date: '2026-04-13',
      baseUrl: 'https://example.test',
    });
    expect(weekUrl).not.toContain('month=');
    expect(weekUrl).toContain('granularity=week');
  });

  it('computes frame deltas and localized labels without inventing data', () => {
    const series = makeSeries();
    const delta = buildFrameDelta(series.frames[0], series.frames[1]);
    expect(delta.hasPrevious).toBe(true);
    expect(delta.bikes).toBe(2);
    expect(delta.stations).toBe(0);
    expect(buildFrameDelta(null, series.frames[0]).hasPrevious).toBe(false);
    expect(formatFrameLabelLocalized('2026-04-16', 'day', 'es')).toBe('16 abr 2026');
    expect(formatFrameLabelLocalized('2026-04-16', 'day', 'en')).toBe('16 Apr 2026');
  });
});

describe('evolution deep link and hydration', () => {
  it('opens the event date from query params and keeps it selected after hydration', async () => {
    const eventHref = buildEventEvolutionHref('2026-04-16');
    expect(eventHref).toBe(
      '/estadisticas/evolucion?granularity=day&month=2026-04&metric=activity&date=2026-04-16'
    );
    const params = new URLSearchParams(eventHref?.split('?')[1] ?? '');
    routeState.search = Object.fromEntries(params.entries());
    const expectedLabel = formatFrameLabelLocalized('2026-04-16', 'day', 'es');

    const html = renderToString(renderEvolution());
    expect(html).toContain(expectedLabel);
    expect(html).toContain('3 de 4 fotogramas');
    expect(html).toContain('Final Four');
    expect(html).toContain('data-url="http://localhost:3000/estadisticas/evolucion?granularity=day&amp;month=2026-04&amp;metric=activity&amp;date=2026-04-16"');

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);

    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let root: Root | null = null;
    await act(async () => {
      root = hydrateRoot(container, renderEvolution());
    });

    expect(container.textContent).toContain(expectedLabel);
    expect(container.textContent).toContain('3 de 4 fotogramas');
    expect(routeState.navigate).not.toHaveBeenCalled();
    const hydrationErrors = consoleError.mock.calls.filter((call) =>
      call.some((part) => String(part).toLowerCase().includes('hydration'))
    );
    expect(hydrationErrors).toEqual([]);
    consoleError.mockRestore();

    const nextButton = Array.from(container.querySelectorAll('button')).find(
      (button) => button.getAttribute('aria-label') === 'Fotograma siguiente'
    );
    expect(nextButton).toBeTruthy();
    await act(async () => {
      if (nextButton) fireEvent.click(nextButton);
    });
    expect(container.textContent).toContain(formatFrameLabelLocalized('2026-04-17', 'day', 'es'));
    expect(routeState.navigate).toHaveBeenCalled();

    await act(async () => {
      root?.unmount();
    });
  });
});
