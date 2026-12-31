// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { StationSnapshot } from '@/lib/api-types';

const { routeLocation, fetchStationsMock, trackEventMock } = vi.hoisted(() => ({
  routeLocation: {
    pathname: '/planificar',
    publicHref: '/planificar',
  },
  fetchStationsMock: vi.fn(),
  trackEventMock: vi.fn(),
}));

vi.mock('@tanstack/react-router', async () => {
  const actual =
    await vi.importActual<typeof import('@tanstack/react-router')>(
      '@tanstack/react-router',
    );
  return {
    ...actual,
    useLocation: () => routeLocation,
  };
});

vi.mock('@/lib/fetch-stations', () => ({
  fetchStations: fetchStationsMock,
}));

vi.mock('@/lib/analytics', async () => {
  const actual =
    await vi.importActual<typeof import('@/lib/analytics')>('@/lib/analytics');
  return {
    ...actual,
    trackEvent: trackEventMock,
  };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    className,
    ctaEvent: _ctaEvent,
    entitySelectEvent: _entitySelectEvent,
    navigationEvent: _navigationEvent,
    trackingEvent: _trackingEvent,
    onClick,
  }: {
    children: ReactNode;
    href?: string;
    className?: string;
    ctaEvent?: unknown;
    entitySelectEvent?: unknown;
    navigationEvent?: unknown;
    trackingEvent?: unknown;
    onClick?: React.MouseEventHandler<HTMLAnchorElement>;
  }) => (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  ),
}));

import { PlannerClient } from '@/app/planificar/_components/PlannerClient';

function station(
  id: string,
  name: string,
  lat: number,
  lon: number,
  bikes: number,
  anchors: number,
  recordedAt = new Date().toISOString(),
): StationSnapshot {
  return {
    id,
    name,
    lat,
    lon,
    capacity: bikes + anchors,
    bikesAvailable: bikes,
    anchorsFree: anchors,
    recordedAt,
  };
}

const STATIONS: StationSnapshot[] = [
  station('101', 'Estación Origen', 41.65, -0.88, 6, 4),
  station('102', 'Estación Destino', 41.6563, -0.8789, 1, 7),
  station('103', 'Alternativa Destino', 41.657, -0.879, 4, 3),
  station('104', 'Alternativa Origen', 41.6505, -0.88, 3, 5),
];

beforeEach(() => {
  routeLocation.pathname = '/planificar';
  routeLocation.publicHref = '/planificar';
  fetchStationsMock.mockReset();
  trackEventMock.mockReset();
  fetchStationsMock.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function analyticsCalls(): unknown[][] {
  return trackEventMock.mock.calls;
}

describe('planner prefill and suggestions', () => {
  it('preloads a valid ?destino slug from the catalogue and ignores invalid ones', () => {
    render(
      <PlannerClient
        initialDestinationSlug="plaza-del-pilar"
        initialStations={STATIONS}
      />,
    );
    const inputs = screen.getAllByRole('combobox') as HTMLInputElement[];
    expect(inputs[1].value).toBe('Plaza del Pilar');
    expect(screen.getByText(/Destino precargado desde su ficha/)).toBeTruthy();
    expect(
      screen
        .getByRole('button', { name: 'Usar Plaza del Pilar como destino' })
        .getAttribute('aria-pressed'),
    ).toBe('true');

    cleanup();
    render(
      <PlannerClient
        initialDestinationSlug="Plaza-del-Pilar"
        initialStations={STATIONS}
      />,
    );
    const invalidInputs = screen.getAllByRole('combobox') as HTMLInputElement[];
    expect(invalidInputs[1].value).toBe('');
    expect(screen.queryByText(/Destino precargado/)).toBeNull();
  });

  it('offers station and catalogue suggestions with keyboard combobox semantics', () => {
    render(<PlannerClient initialStations={STATIONS} />);
    const origin = screen.getAllByRole('combobox')[0] as HTMLInputElement;

    fireEvent.focus(origin);
    fireEvent.change(origin, { target: { value: 'plaza' } });

    const listbox = screen.getByRole('listbox');
    expect(listbox.id).toBe(origin.getAttribute('aria-controls'));
    expect(origin.getAttribute('aria-expanded')).toBe('true');

    const destinationOption = screen.getByRole('option', { name: /Plaza del Pilar/ });
    expect(destinationOption.textContent).toContain('Destino');
    expect(trackEventMock).not.toHaveBeenCalled();

    fireEvent.keyDown(origin, { key: 'ArrowDown' });
    expect(destinationOption.getAttribute('aria-selected')).toBe('true');
    expect(origin.getAttribute('aria-activedescendant')).toBe(destinationOption.id);
    fireEvent.keyDown(origin, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('selects a station without navigating and never sends its name to analytics', () => {
    render(<PlannerClient initialStations={STATIONS} />);
    const origin = screen.getAllByRole('combobox')[0] as HTMLInputElement;
    fireEvent.focus(origin);
    fireEvent.change(origin, { target: { value: 'Origen' } });

    const option = screen.getByRole('option', { name: /Estación Origen/ });
    expect(option.textContent).toContain('6 bicis');
    expect(option.textContent).toContain('4 huecos');
    fireEvent.mouseDown(option);

    expect(origin.value).toBe('Estación Origen');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(analyticsCalls().some(([event]) => (event as { name: string }).name === 'navigation_click')).toBe(false);
    expect(trackEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'entity_select',
        payload: expect.objectContaining({
          entity_type: 'station',
          source: 'planner_station_suggestion',
          module: 'origin',
        }),
      }),
    );
    expect(JSON.stringify(analyticsCalls())).not.toContain('Estación Origen');
  });

  it('swaps origin and destination keeping manual text', () => {
    render(
      <PlannerClient
        initialDestinationSlug="plaza-del-pilar"
        initialStations={STATIONS}
      />,
    );
    const inputs = screen.getAllByRole('combobox') as HTMLInputElement[];
    fireEvent.change(inputs[0], { target: { value: 'Calle Mayor 1' } });

    fireEvent.click(
      screen.getByRole('button', { name: 'Intercambiar origen y destino' }),
    );
    expect(inputs[0].value).toBe('Plaza del Pilar');
    expect(inputs[1].value).toBe('Calle Mayor 1');
    expect(screen.queryByText(/Destino precargado/)).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: 'Intercambiar origen y destino' }),
    );
    expect(inputs[0].value).toBe('Calle Mayor 1');
    expect(inputs[1].value).toBe('Plaza del Pilar');
  });
});

describe('planner results, real availability and privacy', () => {
  it('shows pickup/dropoff with live availability and linked alternatives', async () => {
    render(
      <PlannerClient
        initialDestinationSlug="plaza-del-pilar"
        initialStations={STATIONS}
      />,
    );
    const origin = screen.getAllByRole('combobox')[0] as HTMLInputElement;
    fireEvent.focus(origin);
    fireEvent.change(origin, { target: { value: 'Origen' } });
    fireEvent.mouseDown(screen.getByRole('option', { name: /Estación Origen/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Sugerir estaciones' }));

    expect(await screen.findByText(/De Estación Origen a Plaza del Pilar/)).toBeTruthy();
    expect(screen.getByText('Dónde coger la bici')).toBeTruthy();
    expect(screen.getByText('Dónde dejarla')).toBeTruthy();
    expect(screen.getByText(/Ahora: 6 bicis y 4 huecos libres/)).toBeTruthy();
    expect(screen.getByText(/Ahora: 1 bicis y 7 huecos libres/)).toBeTruthy();
    const originLinks = screen.getAllByRole('link', { name: 'Estación Origen' });
    expect(originLinks[0].getAttribute('href')).toBe('/estadisticas/estaciones/101');
    expect(originLinks.every((link) => link.getAttribute('href') === '/estadisticas/estaciones/101')).toBe(true);
    const destinationLinks = screen.getAllByRole('link', { name: 'Estación Destino' });
    expect(destinationLinks[0].getAttribute('href')).toBe('/estadisticas/estaciones/102');
    expect(destinationLinks.every((link) => link.getAttribute('href') === '/estadisticas/estaciones/102')).toBe(true);
    expect(screen.getByText('Otras para coger')).toBeTruthy();
    expect(screen.getByText('Otras para dejar')).toBeTruthy();
    expect(
      screen
        .getAllByRole('link', { name: /Alternativa Destino|Alternativa Origen/ })
        .length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/no es una ruta real/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/no se envían a analítica/)).toBeTruthy();

    const eventNames = analyticsCalls().map(
      ([event]) => (event as { name: string }).name,
    );
    expect(eventNames).toContain('workflow_start');
    expect(eventNames).toContain('workflow_complete');
    expect(eventNames).not.toContain('navigation_click');
    const serialized = JSON.stringify(analyticsCalls());
    expect(serialized).not.toContain('Estación Origen');
    expect(serialized).not.toContain('Estación Destino');
    expect(serialized).not.toContain('Plaza del Pilar');
  });

  it('marks stale availability instead of presenting it as current', async () => {
    const staleStations = STATIONS.map((item) =>
      station(
        item.id,
        item.name,
        item.lat,
        item.lon,
        item.bikesAvailable,
        item.anchorsFree,
        '2020-01-01T00:00:00.000Z',
      ),
    );
    render(
      <PlannerClient
        initialDestinationSlug="plaza-del-pilar"
        initialStations={staleStations}
      />,
    );
    const origin = screen.getAllByRole('combobox')[0] as HTMLInputElement;
    fireEvent.focus(origin);
    fireEvent.change(origin, { target: { value: 'Origen' } });
    fireEvent.mouseDown(screen.getByRole('option', { name: /Estación Origen/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Sugerir estaciones' }));

    expect(await screen.findByText('Disponibilidad desactualizada')).toBeTruthy();
    expect(screen.getAllByText(/Último dato: 6 bicis/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Ahora: 6 bicis/)).toBeNull();
  });

  it('geocodes addresses only on submit and keeps them out of analytics', async () => {
    const coordinates: Record<string, { lat: string; lon: string; display_name: string }> = {
      'Calle Mayor 1': {
        lat: '41.6500',
        lon: '-0.8800',
        display_name: 'Calle Mayor 1, Zaragoza, España',
      },
      'Calle Alfonso 1': {
        lat: '41.6560',
        lon: '-0.8790',
        display_name: 'Calle Alfonso 1, Zaragoza, España',
      },
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.hostname === 'nominatim.openstreetmap.org') {
        const query = url.searchParams.get('q') ?? '';
        return {
          ok: true,
          status: 200,
          json: async () => [coordinates[query]],
        };
      }
      if (url.pathname === '/api/predictions') {
        return { ok: true, status: 200, json: async () => ({ predictions: [] }) };
      }
      throw new Error(`Unexpected fetch ${String(input)}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<PlannerClient initialStations={STATIONS} />);
    const [origin, destination] = screen.getAllByRole('combobox') as HTMLInputElement[];
    fireEvent.focus(origin);
    fireEvent.change(origin, { target: { value: 'Calle Mayor 1' } });
    fireEvent.focus(destination);
    fireEvent.change(destination, { target: { value: 'Calle Alfonso 1' } });
    expect(
      fetchMock.mock.calls.some(([input]) =>
        String(input).includes('nominatim.openstreetmap.org'),
      ),
    ).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Sugerir estaciones' }));
    expect(await screen.findByText(/De Calle Mayor 1, Zaragoza a Calle Alfonso 1, Zaragoza/)).toBeTruthy();

    const nominatimUrls = fetchMock.mock.calls
      .map(([input]) => String(input))
      .filter((url) => url.includes('nominatim.openstreetmap.org'));
    expect(nominatimUrls).toHaveLength(2);
    expect(nominatimUrls.every((url) => !url.includes('analytics'))).toBe(true);

    const analyticsSerialized = JSON.stringify(analyticsCalls());
    expect(analyticsSerialized).not.toContain('Calle Mayor');
    expect(analyticsSerialized).not.toContain('Calle Alfonso');
    expect(analyticsSerialized).not.toContain('Zaragoza');
  });

  it('reports station availability failures without exposing the typed addresses', async () => {
    fetchStationsMock.mockRejectedValue(new Error('network down'));
    render(<PlannerClient />);
    const [origin, destination] = screen.getAllByRole('combobox') as HTMLInputElement[];
    fireEvent.change(origin, { target: { value: 'Calle Secreta 7' } });
    fireEvent.change(destination, { target: { value: 'Avenida Privada 9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sugerir estaciones' }));

    expect(
      await screen.findByText(/No hemos podido cargar la disponibilidad actual/),
    ).toBeTruthy();
    expect(trackEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'operation_error',
        payload: expect.objectContaining({
          operation: 'stations',
          error_category: 'network',
        }),
      }),
    );
    const serialized = JSON.stringify(analyticsCalls());
    expect(serialized).not.toContain('Calle Secreta');
    expect(serialized).not.toContain('Avenida Privada');
  });

  it('renders the English copy when the locale is English', () => {
    routeLocation.publicHref = '/en/planificar';
    render(<PlannerClient initialStations={STATIONS} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Plan a trip' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Origin' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Destination' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Swap origin and destination' }),
    ).toBeTruthy();
  });
});
