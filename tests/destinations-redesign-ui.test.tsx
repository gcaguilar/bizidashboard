// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import {
  findDestinationBySlug,
  listLocalizedDestinations,
  summarizeAvailability,
  type DestinationBestTimes,
  type DestinationStationRisk,
  type DestinationsIndexItem,
  type NearbyStation,
} from '@/lib/destinations';

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    className,
  }: {
    children: ReactNode;
    href?: string;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('@/app/_components/TrackedAnchor', () => ({
  TrackedAnchor: ({
    children,
    href,
    className,
  }: {
    children: ReactNode;
    href?: string;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('@/lib/i18n/use-locale', async () => {
  const { createTranslator } = await import('@/lib/i18n/messages');
  return {
    useLocale: () => 'es',
    useT: () => ({ locale: 'es', t: createTranslator('es') }),
  };
});

import { DestinationsExplorer } from '@/app/destinos/_components/destination-explorer';
import { DestinationModeExperience } from '@/app/destinos/_components/destination-mode-experience';

function nearbyStation(
  overrides: Partial<NearbyStation> & Pick<NearbyStation, 'id' | 'name'>,
): NearbyStation {
  return {
    lat: 41.6563,
    lon: -0.8789,
    capacity: 20,
    bikesAvailable: 5,
    anchorsFree: 5,
    recordedAt: '2026-12-31T10:00:00.000Z',
    distanceMeters: 100,
    ...overrides,
  };
}

function indexItems(): DestinationsIndexItem[] {
  return listLocalizedDestinations('es').map((destination) => {
    const station = nearbyStation({
      id: `${destination.slug}-station`,
      name: `Estación ${destination.name}`,
      lat: destination.lat,
      lon: destination.lon,
      bikesAvailable: destination.slug === 'plaza-del-pilar' ? 3 : 6,
      anchorsFree: destination.slug === 'plaza-del-pilar' ? 9 : 4,
    });
    return {
      destination,
      availability: summarizeAvailability([station]),
      nearestStation: station,
      recordedAt: station.recordedAt,
      dataState: 'ok',
    };
  });
}

function buildBestTimes(): DestinationBestTimes {
  const hours = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    avgBikes: hour === 8 ? 9 : 4,
    avgAnchors: hour === 18 ? 11 : 4,
    avgOccupancy: 0.5,
    emptyShare: 0.1,
    fullShare: 0.1,
    sampleCount: 10,
    stationCount: 3,
  }));
  return {
    state: 'ok',
    hours,
    bestForBikes: [hours[8]!],
    bestForAnchors: [hours[18]!],
  };
}

afterEach(() => {
  cleanup();
});

describe('DestinationsExplorer', () => {
  it('searches, filters by real categories, shows availability and links to detail and planner', () => {
    const { container } = render(
      <DestinationsExplorer
        items={indexItems()}
        stationDataUnavailable={false}
        locale="es"
      />,
    );

    const search = screen.getByRole('searchbox', { name: 'Buscar destino' });
    expect(screen.getByRole('heading', { level: 2, name: 'Plaza del Pilar' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Parque Grande José Antonio Labordeta' })).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(6);
    expect(screen.getByText('5 destinos')).toBeTruthy();

    for (const label of [
      'Todas',
      'Transporte',
      'Universidad',
      'Sanidad',
      'Turismo y casco urbano',
      'Parque',
    ]) {
      expect(screen.getByRole('button', { name: new RegExp(`^${label}`) }).getAttribute('aria-pressed')).toMatch(
        label === 'Todas' ? 'true' : 'false',
      );
    }

    const plazaCard = container.querySelector('article');
    const plazaArticle = screen
      .getByRole('heading', { level: 2, name: 'Plaza del Pilar' })
      .closest('article')!;
    expect(within(plazaArticle).getByText('Bicis disponibles')).toBeTruthy();
    expect(within(plazaArticle).getByText('Huecos libres')).toBeTruthy();
    expect(within(plazaArticle).getByText('3')).toBeTruthy();
    expect(within(plazaArticle).getByText('9')).toBeTruthy();
    expect(
      within(plazaArticle)
        .getByRole('link', { name: 'Ver detalle de Plaza del Pilar' })
        .getAttribute('href'),
    ).toBe('/destinos/plaza-del-pilar');
    expect(
      within(plazaArticle)
        .getByRole('link', { name: 'Planificar trayecto a Plaza del Pilar' })
        .getAttribute('href'),
    ).toBe('/planificar?destino=plaza-del-pilar');
    expect(screen.getAllByRole('link', { name: /^Planificar trayecto a / })).toHaveLength(5);
    expect(plazaCard).toBeTruthy();

    fireEvent.change(search, { target: { value: 'pilar' } });
    expect(screen.getByText('1 destino')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Plaza del Pilar' })).toBeTruthy();
    expect(
      screen.queryByRole('heading', { level: 2, name: 'Estación Zaragoza-Delicias' }),
    ).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /^Sanidad/ }));
    expect(screen.getByText('0 destinos')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Ningún destino coincide con estos filtros' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    expect((search as HTMLInputElement).value).toBe('');
    expect(screen.getByText('5 destinos')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /^Todas/ }).getAttribute('aria-pressed'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /^Turismo y casco urbano/ }));
    expect(screen.getByText('1 destino')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Plaza del Pilar' })).toBeTruthy();
    expect(
      screen.queryByRole('heading', { level: 2, name: 'Estación Zaragoza-Delicias' }),
    ).toBeNull();
  });

  it('hides availability figures when station data is unavailable', () => {
    render(
      <DestinationsExplorer
        items={indexItems()}
        stationDataUnavailable
        locale="es"
      />,
    );
    expect(screen.queryByText('Bicis disponibles')).toBeNull();
    expect(screen.getAllByText('Disponibilidad de estaciones no disponible ahora mismo.').length).toBeGreaterThan(0);
  });
});

describe('DestinationModeExperience', () => {
  const destination = findDestinationBySlug('plaza-del-pilar')!;
  const stations = [
    nearbyStation({
      id: 'nearest',
      name: 'Estación Cerca',
      distanceMeters: 40,
      bikesAvailable: 0,
      anchorsFree: 12,
    }),
    nearbyStation({
      id: 'middle',
      name: 'Estación Media',
      distanceMeters: 120,
      bikesAvailable: 6,
      anchorsFree: 1,
    }),
    nearbyStation({
      id: 'far',
      name: 'Estación Lejana',
      distanceMeters: 250,
      bikesAvailable: 4,
      anchorsFree: 5,
    }),
  ];
  const risks: DestinationStationRisk[] = [
    {
      stationId: 'nearest',
      hour: 13,
      emptyShare: 0.1,
      fullShare: 0.4,
      sampleCount: 20,
    },
    {
      stationId: 'middle',
      hour: 13,
      emptyShare: 0.05,
      fullShare: 0.2,
      sampleCount: 20,
    },
  ];

  it('switches priority between free docks and bikes, updates best option, risk, map and best-time order', async () => {
    render(
      <DestinationModeExperience
        destination={destination}
        nearbyStations={stations}
        stationRisks={risks}
        riskHour={13}
        bestTimes={buildBestTimes()}
        locale="es"
      />,
    );

    const arrive = screen.getByRole('button', { name: /^Llegar/ });
    const depart = screen.getByRole('button', { name: /^Salir/ });
    expect(arrive.getAttribute('aria-pressed')).toBe('true');
    expect(depart.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('Prioridad actual: huecos libres')).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 4, name: 'Estación Cerca' }),
    ).toBeTruthy();
    expect(
      screen.getByText('Riesgo de quedarse sin huecos: alto (40%)'),
    ).toBeTruthy();
    expect(screen.getByText('Riesgo histórico a esta hora (13:00-14:00)')).toBeTruthy();

    const mapRegion = await screen.findByRole('region', {
      name: 'Mapa local: destino y mejor opción',
    });
    expect(
      mapRegion.querySelector('[data-reserved-map-height="true"]')?.className,
    ).toContain('min-h-[380px]');
    expect(mapRegion.getAttribute('data-map-slot')).toBe('destination-local-map');
    expect(
      await within(mapRegion).findByText(/Estación seleccionada: Estación Cerca/),
    ).toBeTruthy();
    expect(within(mapRegion).getAllByText(/Destino: Plaza del Pilar/).length).toBeGreaterThan(0);
    expect(within(mapRegion).getAllByText(/Estación Lejana/).length).toBeGreaterThan(0);
    expect(within(mapRegion).getByRole('img')).toBeTruthy();
    expect(
      within(mapRegion).getByText('Mejor opción para llegar: Estación Cerca'),
    ).toBeTruthy();

    let slots = Array.from(document.querySelectorAll('[data-slot]')).map(
      (node) => (node as HTMLElement).dataset.slot,
    );
    expect(slots).toEqual(['anchors', 'bikes']);
    expect(screen.getByText(/18:00-19:00/)).toBeTruthy();
    expect(screen.getByText(/08:00-09:00/)).toBeTruthy();
    expect(
      screen.getByText('Mostramos primero las horas con más huecos libres porque has elegido llegar.'),
    ).toBeTruthy();

    expect(screen.getAllByText('Estación Media').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Estación Lejana').length).toBeGreaterThan(0);
    expect(
      screen.getByText('Riesgo de quedarse sin huecos: medio (20%)'),
    ).toBeTruthy();
    expect(screen.getByText('Sin datos horarios suficientes para esta hora')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Planificar trayecto a Plaza del Pilar' }).getAttribute('href'),
    ).toBe('/planificar?destino=plaza-del-pilar');
    expect(
      screen
        .getByRole('link', { name: 'Ver Estación Cerca en OpenStreetMap' })
        .getAttribute('href'),
    ).toContain('openstreetmap.org');

    fireEvent.click(depart);

    expect(arrive.getAttribute('aria-pressed')).toBe('false');
    expect(depart.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Prioridad actual: bicis disponibles')).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 4, name: 'Estación Media' }),
    ).toBeTruthy();
    expect(
      screen.getByText('Riesgo de quedarse sin bicis: bajo (5%)'),
    ).toBeTruthy();
    expect(
      within(mapRegion).getByText(/Estación seleccionada: Estación Media/),
    ).toBeTruthy();
    expect(
      within(mapRegion).getByText('Mejor opción para salir: Estación Media'),
    ).toBeTruthy();
    expect(
      screen.getByText('Mostramos primero las horas con más bicis disponibles porque has elegido salir.'),
    ).toBeTruthy();
    slots = Array.from(document.querySelectorAll('[data-slot]')).map(
      (node) => (node as HTMLElement).dataset.slot,
    );
    expect(slots).toEqual(['bikes', 'anchors']);
    expect(screen.getAllByText('Estación Cerca').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Estación Lejana').length).toBeGreaterThan(0);
  });

  it('states explicitly when no real station has availability for the chosen mode', async () => {
    render(
      <DestinationModeExperience
        destination={destination}
        nearbyStations={[
          nearbyStation({
            id: 'empty',
            name: 'Estación Vacía',
            bikesAvailable: 0,
            anchorsFree: 0,
          }),
        ]}
        stationRisks={[]}
        riskHour={13}
        bestTimes={{ state: 'empty', hours: [], bestForBikes: [], bestForAnchors: [] }}
        locale="es"
      />,
    );

    expect(
      screen.getByText(
        'Ninguna estación cercana tiene huecos libres ahora mismo; mostramos la más cercana como referencia.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Sin datos horarios suficientes para esta hora')).toBeTruthy();
    expect(screen.getByText('No hay más estaciones dentro del radio de búsqueda.')).toBeTruthy();
    const mapRegion = await screen.findByRole('region', {
      name: 'Mapa local: destino y mejor opción',
    });
    expect(
      await within(mapRegion).findByText(/Estación seleccionada: Estación Vacía/),
    ).toBeTruthy();
    expect(within(mapRegion).getAllByText(/Destino: Plaza del Pilar/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /^Salir/ }));
    expect(
      screen.getByText(
        'Ninguna estación cercana tiene bicis disponibles ahora mismo; mostramos la más cercana como referencia.',
      ),
    ).toBeTruthy();
  });
});
