// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const { routeLocation } = vi.hoisted(() => ({
  routeLocation: {
    pathname: '/estadisticas/estaciones',
    publicHref: '/estadisticas/estaciones',
  },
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
    className,
    onClick,
  }: {
    children: ReactNode;
    href?: string;
    className?: string;
    onClick?: () => void;
  }) => (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  ),
}));

vi.mock('@/components/StationFavoriteButton', () => ({
  StationFavoriteButton: () => (
    <button type="button" aria-label="favorite">
      ★
    </button>
  ),
}));

import { StationsDirectory } from '@/app/estadisticas/estaciones/_components/StationsDirectory';
import { getStationsDirectoryCopy } from '@/app/estadisticas/estaciones/_components/stations-directory-copy';
import {
  buildCompareSelectionHref,
  buildDirectoryFilterCounts,
  enrichDirectoryStations,
  filterDirectoryStations,
  getAvailableSortKeys,
  getDirectoryDistrictOptions,
  getValidStationHistory,
  parseStationIdentity,
  sortDirectoryStations,
  toggleCompareSelection,
  type StationDirectoryEntry,
} from '@/app/estadisticas/estaciones/_components/stations-directory-model';
import {
  STATIONS_DIRECTORY_STORAGE_KEY,
  parseStationsDirectoryState,
  resetStationsDirectorySnapshotCache,
} from '@/app/estadisticas/estaciones/_components/stations-directory-state';
import { FAVORITES_STORAGE_KEY } from '@/lib/use-favorite-stations';

function makeEntry(overrides: Partial<StationDirectoryEntry> & { id: string }): StationDirectoryEntry {
  const { id, station: stationOverrides, ...rest } = overrides;
  return {
    station: {
      name: `Estación ${id}`,
      lat: 41.65,
      lon: -0.88,
      capacity: 20,
      bikesAvailable: 5,
      anchorsFree: 5,
      ...(stationOverrides ?? {}),
      id,
    } as StationDirectoryEntry['station'],
    currentOccupancy: 0.25,
    turnover: null,
    districtName: null,
    districtSlug: null,
    street: null,
    ...rest,
  };
}

const ROWS: StationDirectoryEntry[] = [
  makeEntry({
    id: '2',
    station: {
      id: '2',
      name: '1-Palacio Congresos',
      lat: 41.65,
      lon: -0.88,
      capacity: 19,
      bikesAvailable: 8,
      anchorsFree: 11,
    },
    currentOccupancy: 8 / 19,
    turnover: { turnoverScore: 12, emptyHours: 2, fullHours: 1 },
    districtName: 'Centro',
    districtSlug: 'centro',
    street: 'Calle Mayor 1',
  }),
  makeEntry({
    id: '3',
    station: {
      id: '3',
      name: '81-Tauromaquia',
      lat: 41.66,
      lon: -0.89,
      capacity: 19,
      bikesAvailable: 0,
      anchorsFree: 19,
    },
    currentOccupancy: 0,
    turnover: null,
    districtName: 'Universidad',
    districtSlug: 'universidad',
  }),
  makeEntry({
    id: '4',
    station: {
      id: '4',
      name: '2-Pabellón Aragón',
      lat: 41.67,
      lon: -0.9,
      capacity: 19,
      bikesAvailable: 19,
      anchorsFree: 0,
    },
    currentOccupancy: 1,
    turnover: { turnoverScore: 0.4, emptyHours: 0, fullHours: 10 },
    districtName: 'Centro',
    districtSlug: 'centro',
  }),
  makeEntry({
    id: '5',
    station: {
      id: '5',
      name: 'Estación sin número',
      lat: 41.68,
      lon: -0.91,
      capacity: 20,
      bikesAvailable: 5,
      anchorsFree: 5,
    },
    currentOccupancy: 0.25,
    turnover: null,
    districtName: null,
    districtSlug: null,
  }),
];

function stationHrefs(): string[] {
  return Array.from(document.querySelectorAll('a[href^="/estadisticas/estaciones/"]')).map(
    (link) => link.getAttribute('href') ?? '',
  );
}

beforeEach(() => {
  routeLocation.pathname = '/estadisticas/estaciones';
  routeLocation.publicHref = '/estadisticas/estaciones';
  window.localStorage.clear();
  window.sessionStorage.clear();
  resetStationsDirectorySnapshotCache();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
  resetStationsDirectorySnapshotCache();
});

describe('stations directory model', () => {
  it('separates public number from the internal id and keeps nameless numbers safe', () => {
    expect(parseStationIdentity('1-Palacio Congresos')).toEqual({
      publicNumber: '1',
      displayName: 'Palacio Congresos',
    });
    expect(parseStationIdentity('22- Delicias Llegadas')).toEqual({
      publicNumber: '22',
      displayName: 'Delicias Llegadas',
    });
    expect(parseStationIdentity('101')).toEqual({
      publicNumber: null,
      displayName: '101',
    });
    expect(parseStationIdentity('Estación sin número')).toEqual({
      publicNumber: null,
      displayName: 'Estación sin número',
    });

    const enriched = enrichDirectoryStations(ROWS);
    expect(enriched[0]).toMatchObject({
      publicNumber: '1',
      displayName: 'Palacio Congresos',
      street: 'Calle Mayor 1',
    });
    expect(enriched[0]?.station.id).toBe('2');
  });

  it('searches by name, public number, street and accents without matching internal ids', () => {
    const enriched = enrichDirectoryStations([
      ...ROWS,
      makeEntry({
        id: '9999',
        station: {
          id: '9999',
          name: '50-Ejemplo',
          lat: 0,
          lon: 0,
          capacity: 10,
          bikesAvailable: 2,
          anchorsFree: 8,
        },
      }),
    ]);
    const search = (query: string) =>
      filterDirectoryStations(enriched, {
        query,
        filter: 'todas',
        district: 'all',
        favoriteIds: [],
      }).map((row) => row.station.id);

    expect(search('PALACIO')).toEqual(['2']);
    expect(search('pabellon')).toEqual(['4']);
    expect(search('81')).toEqual(['3']);
    expect(search('calle mayor')).toEqual(['2']);
    expect(search('tauromaquia')).toEqual(['3']);
    expect(search('9999')).toEqual([]);
  });

  it('counts chips over the search and district scope and applies availability filters', () => {
    const enriched = enrichDirectoryStations(ROWS);
    const counts = buildDirectoryFilterCounts(enriched, {
      query: '',
      district: 'all',
      favoriteIds: ['3'],
    });
    expect(counts).toEqual({
      todas: 4,
      'con-bicis': 3,
      'con-huecos': 3,
      'casi-vacias': 1,
      'casi-llenas': 1,
      favoritas: 1,
    });

    expect(
      filterDirectoryStations(enriched, {
        query: '',
        filter: 'favoritas',
        district: 'all',
        favoriteIds: ['3'],
      }).map((row) => row.station.id),
    ).toEqual(['3']);

    expect(
      filterDirectoryStations(enriched, {
        query: '',
        filter: 'con-bicis',
        district: 'Centro',
        favoriteIds: [],
      }).map((row) => row.station.id),
    ).toEqual(['2', '4']);

    const scoped = buildDirectoryFilterCounts(enriched, {
      query: 'palacio',
      district: 'Centro',
      favoriteIds: [],
    });
    expect(scoped.todas).toBe(1);
    expect(scoped['con-bicis']).toBe(1);
  });

  it('only exposes historical sorts when valid history exists and puts missing history last', () => {
    const withoutHistory = enrichDirectoryStations(
      ROWS.map((row) => ({ ...row, turnover: null })),
    );
    expect(getAvailableSortKeys(false)).toEqual(['bicis', 'huecos', 'ocupacion', 'nombre']);
    expect(getAvailableSortKeys(true)).toContain('usadas');
    expect(getAvailableSortKeys(true)).toContain('problematicas');

    const enriched = enrichDirectoryStations([
      ...ROWS,
      makeEntry({
        id: '6',
        station: {
          id: '6',
          name: '90-Histórico inválido',
          lat: 0,
          lon: 0,
          capacity: 10,
          bikesAvailable: 2,
          anchorsFree: 8,
        },
        turnover: { turnoverScore: Number.NaN, emptyHours: 1, fullHours: 1 },
      }),
    ]);
    expect(getValidStationHistory(enriched[4]!)).toBeNull();

    const byMostUsed = sortDirectoryStations(enriched, 'usadas', 'es');
    expect(byMostUsed[0]?.station.id).toBe('2');
    expect(byMostUsed[1]?.station.id).toBe('4');
    expect(byMostUsed.slice(2).every((row) => getValidStationHistory(row) === null)).toBe(true);

    const byName = sortDirectoryStations(enriched, 'nombre', 'es').map((row) => row.displayName);
    expect(byName[0]).toBe('Estación sin número');
    expect(byName[1]).toBe('Histórico inválido');
    expect(byName[2]).toBe('Pabellón Aragón');

    const names = getDirectoryDistrictOptions(enriched, 'es').map((option) => option.name);
    expect(names).toEqual(['Centro', 'Universidad']);

    expect(withoutHistory.every((row) => getValidStationHistory(row) === null)).toBe(true);
  });

  it('limits compare selection to two stations and builds the SSR compare link', () => {
    expect(toggleCompareSelection([], '2')).toEqual(['2']);
    expect(toggleCompareSelection(['2'], '4')).toEqual(['2', '4']);
    expect(toggleCompareSelection(['2', '4'], '5')).toEqual(['2', '4']);
    expect(toggleCompareSelection(['2', '4'], '2')).toEqual(['4']);
    expect(buildCompareSelectionHref(['2'])).toBeNull();
    expect(buildCompareSelectionHref(['2', '4'])).toBe(
      '/comparar?dimension=stations&left=2&right=4',
    );
  });

  it('normalizes persisted directory state and rejects corrupt values', () => {
    expect(parseStationsDirectoryState('{malformed')).toMatchObject({
      query: '',
      filter: 'todas',
      district: 'all',
      sort: 'bicis',
      selectedIds: [],
    });
    expect(
      parseStationsDirectoryState(
        JSON.stringify({
          query: 'centro',
          filter: 'favoritas',
          district: 'Centro',
          sort: 'usadas',
          selectedIds: ['2', '2', '4', '5', 7],
        }),
      ),
    ).toEqual({
      query: 'centro',
      filter: 'favoritas',
      district: 'Centro',
      sort: 'usadas',
      selectedIds: ['2', '4'],
    });
    expect(parseStationsDirectoryState(JSON.stringify({ filter: 'inventado', sort: 'x' }))).toMatchObject({
      filter: 'todas',
      sort: 'bicis',
    });
  });
});

describe('StationsDirectory rendering and interaction', () => {
  it('renders SSR links, separate public number and ID, bars, text, filters and map/list access', () => {
    const html = renderToStaticMarkup(<StationsDirectory stationRows={ROWS} />);

    expect(html).toContain('href="/estadisticas/estaciones/2"');
    expect(html).toContain('Palacio Congresos');
    expect(html).toContain('Nº 1');
    expect(html).toContain('ID 2');
    expect(html).not.toContain('href="/estadisticas/estaciones/1"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="42"');
    expect(html).toContain('Ocupación 42%');
    expect(html).toContain('8 bicis');
    expect(html).toContain('11 huecos');
    expect(html).toContain('href="/dashboard"');
    expect(html).toContain('Mapa avanzado');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('Lista');
    expect(html).toContain('Busca por nombre, número o calle');
    expect(html).toContain('Todas');
    expect(html).toContain('Con bicis');
    expect(html).toContain('Con huecos');
    expect(html).toContain('Favoritas');
    expect(html).toContain('Centro');
    expect(html).toContain('Universidad');
    expect(html).toContain('Más usadas');
    expect(html).toContain('Limpiar filtros');
    expect(html).toContain('Histórico: actividad 12');
  });

  it('searches, filters by district/favorites, shows counts and resets', () => {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(['3']));
    render(<StationsDirectory stationRows={ROWS} />);

    expect(screen.getByTestId('stations-directory-count').textContent).toBe(
      'Mostrando 4 de 4 estaciones',
    );
    expect(screen.getByRole('button', { name: /^Todas/ }).textContent).toContain('4');

    const search = screen.getByLabelText('Buscar estación');
    fireEvent.change(search, { target: { value: 'palacio' } });
    expect(screen.getByTestId('stations-directory-count').textContent).toBe(
      'Mostrando 1 de 4 estaciones',
    );
    expect(screen.getByRole('button', { name: /^Todas/ }).textContent).toContain('1');
    expect(stationHrefs()).toEqual(['/estadisticas/estaciones/2']);

    fireEvent.change(search, { target: { value: '81' } });
    expect(stationHrefs()).toEqual(['/estadisticas/estaciones/3']);

    fireEvent.change(search, { target: { value: 'calle mayor' } });
    expect(stationHrefs()).toEqual(['/estadisticas/estaciones/2']);

    fireEvent.click(screen.getByRole('button', { name: /^Limpiar filtros/ }));
    expect((search as HTMLInputElement).value).toBe('');
    expect(screen.getByTestId('stations-directory-count').textContent).toBe(
      'Mostrando 4 de 4 estaciones',
    );

    fireEvent.click(screen.getByRole('button', { name: /^Favoritas/ }));
    expect(stationHrefs()).toEqual(['/estadisticas/estaciones/3']);
    expect(screen.getByRole('button', { name: /^Favoritas/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: /^Todas/ }));
    fireEvent.change(screen.getByLabelText('Barrio'), { target: { value: 'Universidad' } });
    expect(stationHrefs()).toEqual(['/estadisticas/estaciones/3']);

    fireEvent.change(screen.getByLabelText('Barrio'), { target: { value: 'Centro' } });
    expect(stationHrefs()).toEqual([
      '/estadisticas/estaciones/4',
      '/estadisticas/estaciones/2',
    ]);

    fireEvent.click(screen.getByRole('button', { name: /^Con bicis/ }));
    expect(stationHrefs()).toEqual([
      '/estadisticas/estaciones/4',
      '/estadisticas/estaciones/2',
    ]);

    fireEvent.click(screen.getByRole('button', { name: /^Con huecos/ }));
    expect(stationHrefs()).toEqual(['/estadisticas/estaciones/2']);

    fireEvent.click(screen.getByRole('button', { name: /^Limpiar filtros/ }));
    expect((screen.getByLabelText('Barrio') as HTMLSelectElement).value).toBe('all');
    expect(screen.getByRole('button', { name: /^Todas/ }).getAttribute('aria-pressed')).toBe('true');
    expect(stationHrefs()).toHaveLength(4);
  });

  it('hides historical sorts without history and sorts valid history before missing data', () => {
    const noHistory = ROWS.map((row) => ({ ...row, turnover: null }));
    const { unmount } = render(<StationsDirectory stationRows={noHistory} />);
    expect(screen.queryByRole('option', { name: 'Más usadas' })).toBeNull();
    expect(screen.queryByRole('option', { name: 'Con más problemas' })).toBeNull();
    unmount();

    render(<StationsDirectory stationRows={ROWS} />);
    const sort = screen.getByLabelText('Ordenar por') as HTMLSelectElement;
    fireEvent.change(sort, { target: { value: 'usadas' } });
    expect(stationHrefs()).toEqual([
      '/estadisticas/estaciones/2',
      '/estadisticas/estaciones/4',
      '/estadisticas/estaciones/5',
      '/estadisticas/estaciones/3',
    ]);
    expect(screen.getAllByText('Sin histórico').length).toBe(2);

    fireEvent.change(sort, { target: { value: 'problematicas' } });
    expect(stationHrefs()[0]).toBe('/estadisticas/estaciones/4');

    fireEvent.change(sort, { target: { value: 'nombre' } });
    expect(stationHrefs()[0]).toBe('/estadisticas/estaciones/5');
  });

  it('persists search, filters, sort and selection when returning to the directory', () => {
    const first = render(<StationsDirectory stationRows={ROWS} />);
    fireEvent.change(screen.getByLabelText('Buscar estación'), {
      target: { value: 'palacio' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Con huecos/ }));
    fireEvent.change(screen.getByLabelText('Barrio'), { target: { value: 'Centro' } });
    fireEvent.change(screen.getByLabelText('Ordenar por'), { target: { value: 'nombre' } });
    fireEvent.click(screen.getByLabelText('Comparar Palacio Congresos'));
    expect(window.sessionStorage.getItem(STATIONS_DIRECTORY_STORAGE_KEY)).toContain('palacio');
    first.unmount();

    render(<StationsDirectory stationRows={ROWS} />);
    expect((screen.getByLabelText('Buscar estación') as HTMLInputElement).value).toBe('palacio');
    expect((screen.getByLabelText('Barrio') as HTMLSelectElement).value).toBe('Centro');
    expect((screen.getByLabelText('Ordenar por') as HTMLSelectElement).value).toBe('nombre');
    expect(screen.getByRole('button', { name: /^Con huecos/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect((screen.getByLabelText('Comparar Palacio Congresos') as HTMLInputElement).checked).toBe(
      true,
    );
    expect(screen.getByText('1 de 2 seleccionadas')).toBeTruthy();
  });

  it('compares a selection of two stations and enforces the limit', () => {
    render(<StationsDirectory stationRows={ROWS} />);

    fireEvent.click(screen.getByLabelText('Comparar Palacio Congresos'));
    expect(screen.getByText('1 de 2 seleccionadas')).toBeTruthy();
    expect(screen.getByText('Selecciona una segunda estación para comparar.')).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Comparar selección' }) as HTMLButtonElement).disabled,
    ).toBe(true);

    fireEvent.click(screen.getByLabelText('Comparar Pabellón Aragón'));
    const compareLink = screen.getByRole('link', { name: 'Comparar selección' });
    expect(compareLink.getAttribute('href')).toBe(
      '/comparar?dimension=stations&left=2&right=4',
    );
    expect((screen.getByLabelText('Comparar Tauromaquia') as HTMLInputElement).disabled).toBe(
      true,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Quitar selección' }));
    expect(screen.queryByText('1 de 2 seleccionadas')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Comparar selección' })).toBeNull();
  });

  it('shows empty filtered state and clears it', () => {
    render(<StationsDirectory stationRows={ROWS} />);
    fireEvent.change(screen.getByLabelText('Buscar estación'), {
      target: { value: 'no existe' },
    });
    expect(screen.getByTestId('stations-directory-empty').textContent).toContain(
      'Ninguna estación cumple ese filtro ahora mismo.',
    );
    fireEvent.click(
      screen.getByTestId('stations-directory-empty').querySelector('button') as HTMLButtonElement,
    );
    expect(stationHrefs()).toHaveLength(4);
  });

  it('renders English copy through the shared locale hook', () => {
    routeLocation.pathname = '/estadisticas/estaciones';
    routeLocation.publicHref = '/en/estadisticas/estaciones';
    const html = renderToStaticMarkup(<StationsDirectory stationRows={ROWS} />);
    expect(html).toContain('Search by name, number or street');
    expect(html).toContain('With bikes');
    expect(html).toContain('Advanced map');
    expect(html).toContain('Clear filters');
    expect(html).not.toContain('Busca por nombre');
    expect(getStationsDirectoryCopy('en').compareCta).toBe('Compare selection');
    expect(getStationsDirectoryCopy('es').compareCta).toBe('Comparar selección');
  });

  it('keeps the route wired to InteriorHeader, RelatedContent and SSR breadcrumbs', () => {
    const source = readFileSync(
      path.join(process.cwd(), 'src/app/estadisticas/estaciones/index.tsx'),
      'utf8',
    );
    expect(source).toContain('InteriorHeader');
    expect(source).toContain('RelatedContent');
    expect(source).toContain('getStationsDirectoryEntries');
    expect(source).toContain('buildBreadcrumbStructuredData(breadcrumbs)');
    expect(source).toContain('<SiteBreadcrumbs items={breadcrumbs}');
    expect(source).toContain("path: appRoutes.statsEstaciones()");
  });
});
