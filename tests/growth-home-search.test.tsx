// @vitest-environment jsdom

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  navigateMock,
  searchHeaderContentMock,
  trackEventMock,
  growthCityRef,
  routeLocation,
} = vi.hoisted(() => ({
  navigateMock: vi.fn(),
  searchHeaderContentMock: vi.fn(),
  trackEventMock: vi.fn(),
  growthCityRef: { value: true },
  routeLocation: { pathname: '/', publicHref: '/' },
}));

vi.mock('@tanstack/react-router', async () => {
  const actual =
    await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    useLocation: () => routeLocation,
    useNavigate: () => navigateMock,
  };
});

vi.mock('@/server-functions/global-search', () => ({
  searchHeaderContent: searchHeaderContentMock,
}));

vi.mock('@/lib/growth-city', () => ({
  isGrowthCity: () => growthCityRef.value,
}));

vi.mock('@/lib/analytics', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/analytics')>();
  return {
    ...actual,
    trackEvent: trackEventMock,
  };
});

import { PublicSearchForm } from '@/app/_components/PublicSearchForm';
import { GLOBAL_SEARCH_DEBOUNCE_MS } from '@/app/_components/search/useGlobalSearchSuggestions';

type MockResult = {
  id: string;
  group: string;
  groupTitle: string;
  title: string;
  description: string;
  href: string;
};

function result(
  overrides: Pick<MockResult, 'id' | 'group' | 'title' | 'href'> & Partial<MockResult>,
): MockResult {
  return {
    groupTitle: overrides.group,
    description: `Descripción de ${overrides.title}`,
    ...overrides,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const STATIONS = [
  { id: '101', name: 'Plaza Aragón', bikesAvailable: 4 },
  { id: '102', name: 'Delicias Renfe', bikesAvailable: 0 },
];

const DISTRICTS = [
  { name: 'Plazas', slug: 'plazas' },
  { name: 'Delicias', slug: 'delicias' },
];

async function flushAsync() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function advanceSearch(ms = GLOBAL_SEARCH_DEBOUNCE_MS) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
  await flushAsync();
}

function renderSearchForm(
  props: Partial<React.ComponentProps<typeof PublicSearchForm>> = {},
) {
  return render(
    <PublicSearchForm
      stations={STATIONS}
      districts={DISTRICTS}
      eventSource="home_search"
      {...props}
    />,
  );
}

function typeQuery(query: string) {
  const input = screen.getByRole('combobox');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: query } });
  return input;
}

describe('growth home search global suggestions', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    navigateMock.mockReset();
    searchHeaderContentMock.mockReset();
    trackEventMock.mockClear();
    growthCityRef.value = true;
    routeLocation.pathname = '/';
    routeLocation.publicHref = '/';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps local stations/districts and adds deduplicated global suggestions', async () => {
    searchHeaderContentMock.mockResolvedValue([
      result({
        id: 'station:101',
        group: 'stations',
        title: 'Plaza Aragón',
        description: 'Estación 101',
        href: '/estadisticas/estaciones/101',
      }),
      result({
        id: 'destination:plaza-del-pilar',
        group: 'destinations',
        title: 'Plaza del Pilar',
        href: '/destinos/plaza-del-pilar',
      }),
      result({
        id: 'destination:plaza-del-pilar-duplicate',
        group: 'destinations',
        title: 'Plaza del Pilar',
        href: '/destinos/plaza-del-pilar',
      }),
      result({
        id: 'destination:plaza-aragón',
        group: 'destinations',
        title: 'Plaza Aragón',
        href: '/destinos/plaza-aragon',
      }),
      result({
        id: 'event:2026:plaza',
        group: 'events',
        title: 'Plaza llena',
        href: '/eventos/2026/plaza-llena',
      }),
      result({
        id: 'insight:plaza',
        group: 'insights',
        title: 'Plaza con más uso',
        href: '/descubre/2026/12/plaza',
      }),
      result({
        id: 'report:2026-12',
        group: 'reports',
        title: 'Informe plaza',
        href: '/informes/2026-12',
      }),
    ]);

    renderSearchForm();
    typeQuery('Pla');
    await advanceSearch();

    expect(searchHeaderContentMock).toHaveBeenCalledWith({ data: { q: 'Pla', locale: 'es' } });
    expect(screen.getByRole('option', { name: /Plaza Aragón/ })).toBeTruthy();
    expect(screen.getByRole('option', { name: /Plazas/ })).toBeTruthy();
    expect(screen.getByRole('option', { name: /Plaza del Pilar/ })).toBeTruthy();
    expect(screen.getByRole('option', { name: /Plaza llena/ })).toBeTruthy();
    expect(screen.getByRole('option', { name: /Plaza con más uso/ })).toBeTruthy();
    expect(screen.queryByRole('option', { name: /Informe plaza/ })).toBeNull();

    expect(screen.getAllByRole('option', { name: /Plaza del Pilar/ })).toHaveLength(1);
    expect(screen.getAllByRole('option', { name: /Plaza Aragón/ })).toHaveLength(1);
    expect(screen.getByRole('option', { name: /Plaza del Pilar/ }).textContent).toContain('Destino');
    expect(screen.getByRole('option', { name: /Plaza llena/ }).textContent).toContain(
      'Acontecimiento',
    );
    expect(screen.getByRole('option', { name: /Plaza con más uso/ }).textContent).toContain(
      'Descubrimiento',
    );
  });

  it('debounces queries and discards stale responses', async () => {
    const first = deferred<MockResult[]>();
    const second = deferred<MockResult[]>();
    searchHeaderContentMock
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    renderSearchForm();
    const input = typeQuery('Pri');

    await advanceSearch(GLOBAL_SEARCH_DEBOUNCE_MS - 50);
    expect(searchHeaderContentMock).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: 'Pla' } });
    await advanceSearch(GLOBAL_SEARCH_DEBOUNCE_MS);

    expect(searchHeaderContentMock).toHaveBeenCalledTimes(1);
    expect(searchHeaderContentMock).toHaveBeenLastCalledWith({ data: { q: 'Pla', locale: 'es' } });

    fireEvent.change(input, { target: { value: 'Pil' } });
    await advanceSearch();

    expect(searchHeaderContentMock).toHaveBeenCalledTimes(2);
    expect(searchHeaderContentMock).toHaveBeenLastCalledWith({ data: { q: 'Pil', locale: 'es' } });

    await act(async () => {
      second.resolve([
        result({
          id: 'destination:pilar',
          group: 'destinations',
          title: 'Plaza del Pilar',
          href: '/destinos/plaza-del-pilar',
        }),
      ]);
    });
    await flushAsync();
    expect(screen.getByRole('option', { name: /Plaza del Pilar/ })).toBeTruthy();

    await act(async () => {
      first.resolve([
        result({
          id: 'destination:antiguo',
          group: 'destinations',
          title: 'Resultado obsoleto',
          href: '/destinos/obsoleto',
        }),
      ]);
    });
    await flushAsync();

    expect(screen.queryByRole('option', { name: /Resultado obsoleto/ })).toBeNull();
    expect(screen.getByRole('option', { name: /Plaza del Pilar/ })).toBeTruthy();
  });

  it('supports keyboard navigation and touch selection for global results', async () => {
    searchHeaderContentMock.mockResolvedValue([
      result({
        id: 'destination:pilar',
        group: 'destinations',
        title: 'Plaza del Pilar',
        href: '/destinos/plaza-del-pilar',
      }),
      result({
        id: 'event:2026:pilar',
        group: 'events',
        title: 'Fiestas del Pilar',
        href: '/eventos/2026/fiestas-del-pilar#programa',
      }),
    ]);

    const firstView = renderSearchForm();
    let input = typeQuery('Pil');
    await advanceSearch();

    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-expanded')).toBe('true');
    const listbox = screen.getByRole('listbox');
    expect(input.getAttribute('aria-controls')).toBe(listbox.getAttribute('id'));

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    const firstOption = screen.getByRole('option', { name: /Plaza del Pilar/ });
    expect(firstOption.getAttribute('aria-selected')).toBe('true');
    expect(input.getAttribute('aria-activedescendant')).toBe(firstOption.getAttribute('id'));

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: /Fiestas del Pilar/ }).getAttribute('aria-selected')).toBe(
      'true',
    );
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(navigateMock).toHaveBeenCalledWith({
      to: '/eventos/2026/fiestas-del-pilar',
      hash: 'programa',
    });

    firstView.unmount();
    navigateMock.mockReset();
    searchHeaderContentMock.mockResolvedValue([
      result({
        id: 'destination:pilar',
        group: 'destinations',
        title: 'Plaza del Pilar',
        href: '/destinos/plaza-del-pilar',
      }),
    ]);

    renderSearchForm();
    input = typeQuery('Pil');
    await advanceSearch();

    fireEvent.pointerDown(screen.getByRole('option', { name: /Plaza del Pilar/ }), {
      pointerType: 'touch',
    });
    expect(navigateMock).toHaveBeenCalledWith({
      to: '/destinos/plaza-del-pilar',
      hash: undefined,
    });
  });

  it('tracks analytics without query text, titles, hrefs or entity IDs', async () => {
    searchHeaderContentMock.mockResolvedValue([
      result({
        id: 'destination:secret-id-987654',
        group: 'destinations',
        title: 'Secreto Pilar',
        description: 'Descripción secreta',
        href: '/destinos/secreto-pilar',
      }),
    ]);

    renderSearchForm();
    typeQuery('Secreto');
    await advanceSearch();

    fireEvent.mouseDown(screen.getByRole('option', { name: /Secreto Pilar/ }));
    await flushAsync();

    expect(trackEventMock).toHaveBeenCalled();
    const serialized = JSON.stringify(trackEventMock.mock.calls.map(([event]) => event));
    expect(serialized).not.toContain('Secreto');
    expect(serialized).not.toContain('secreto');
    expect(serialized).not.toContain('secret-id');
    expect(serialized).not.toContain('/destinos/');
    expect(serialized).not.toContain('"q"');
    expect(serialized).not.toContain('"query"');

    const selectCall = trackEventMock.mock.calls
      .map(([event]) => event)
      .find((event) => event?.name === 'search_result_select');
    expect(selectCall?.payload).toMatchObject({
      surface: 'public',
      source: 'home_search',
      search_type: 'home_unified_suggestions',
      section: 'suggestions',
      action: 'navigate',
    });
    expect(selectCall?.payload.entity_type).toBeUndefined();
  });

  it('hides destination and event suggestions outside growth cities while keeping insights', async () => {
    growthCityRef.value = false;
    searchHeaderContentMock.mockResolvedValue([
      result({
        id: 'destination:pilar',
        group: 'destinations',
        title: 'Pilar destino',
        href: '/destinos/plaza-del-pilar',
      }),
      result({
        id: 'event:2026:pilar',
        group: 'events',
        title: 'Pilar evento',
        href: '/eventos/2026/fiestas-del-pilar',
      }),
      result({
        id: 'insight:pilar',
        group: 'insights',
        title: 'Pilar descubrimiento',
        href: '/descubre/2026/12/pilar',
      }),
    ]);

    renderSearchForm({ stations: [], districts: [] });
    typeQuery('Pil');
    await advanceSearch();

    expect(screen.queryByRole('option', { name: /Pilar destino/ })).toBeNull();
    expect(screen.queryByRole('option', { name: /Pilar evento/ })).toBeNull();
    expect(screen.getByRole('option', { name: /Pilar descubrimiento/ })).toBeTruthy();
  });

  it('renders translated global suggestion badges in English', async () => {
    routeLocation.pathname = '/en';
    routeLocation.publicHref = '/en';
    searchHeaderContentMock.mockResolvedValue([
      result({
        id: 'destination:pilar',
        group: 'destinations',
        title: 'Plaza del Pilar',
        href: '/destinos/plaza-del-pilar',
      }),
      result({
        id: 'event:2026:pilar',
        group: 'events',
        title: 'Fiestas del Pilar',
        href: '/eventos/2026/fiestas-del-pilar',
      }),
      result({
        id: 'insight:pilar',
        group: 'insights',
        title: 'Pilar insight',
        href: '/descubre/2026/12/pilar',
      }),
    ]);

    renderSearchForm({ stations: [], districts: [] });
    typeQuery('Pil');
    await advanceSearch();

    expect(screen.getByRole('option', { name: /Plaza del Pilar/ }).textContent).toContain(
      'Destination',
    );
    expect(screen.getByRole('option', { name: /Fiestas del Pilar/ }).textContent).toContain('Event');
    expect(screen.getByRole('option', { name: /Pilar insight/ }).textContent).toContain('Discovery');
    expect(screen.queryByText('Destino')).toBeNull();
    expect(searchHeaderContentMock).toHaveBeenCalledWith({
      data: { q: 'Pil', locale: 'en' },
    });
  });

  it('closes the list on Escape and opens future suggestions again for new queries', async () => {
    searchHeaderContentMock.mockResolvedValue([
      result({
        id: 'destination:pilar',
        group: 'destinations',
        title: 'Plaza del Pilar',
        href: '/destinos/plaza-del-pilar',
      }),
    ]);

    renderSearchForm();
    const input = typeQuery('Pil');
    await advanceSearch();
    expect(screen.getByRole('option', { name: /Plaza del Pilar/ })).toBeTruthy();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('option', { name: /Plaza del Pilar/ })).toBeNull();
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect((input as HTMLInputElement).value).toBe('');

    fireEvent.change(input, { target: { value: 'Pla' } });
    await advanceSearch();
    expect(screen.getByRole('option', { name: /Plaza del Pilar/ })).toBeTruthy();
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(searchHeaderContentMock).toHaveBeenLastCalledWith({
      data: { q: 'Pla', locale: 'es' },
    });
  });
});
