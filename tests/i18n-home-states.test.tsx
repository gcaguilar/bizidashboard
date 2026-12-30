// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StationSnapshot } from '@/lib/api-types';

const { navigateMock, fetchStationsMock, routeLocation } = vi.hoisted(() => ({
  navigateMock: vi.fn(),
  fetchStationsMock: vi.fn(),
  routeLocation: { pathname: '/', publicHref: '/en' },
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    useLocation: () => routeLocation,
    useNavigate: () => navigateMock,
  };
});

vi.mock('@/lib/fetch-stations', () => ({
  fetchStations: fetchStationsMock,
}));

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('@/components/StationFavoriteButton', () => ({
  StationFavoriteButton: () => <button type="button">star</button>,
}));

import { HomeFavoriteStations } from '@/app/_components/home/HomeFavoriteStations';
import { NearbyBikesCta } from '@/app/_components/home/NearbyBikesCta';

const station: StationSnapshot = {
  id: '101',
  name: 'Plaza Aragón',
  lat: 41.65,
  lon: -0.88,
  capacity: 20,
  bikesAvailable: 5,
  anchorsFree: 6,
  recordedAt: '2026-04-01T11:59:00.000Z',
};

function setGeolocation(value: unknown) {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value,
  });
}

describe('home states and errors in English', () => {
  beforeEach(() => {
    navigateMock.mockReset();
    fetchStationsMock.mockReset();
    routeLocation.pathname = '/en';
    routeLocation.publicHref = '/en';
    window.localStorage.clear();
  });

  afterEach(() => {
    setGeolocation(undefined);
  });

  it('renders the nearby CTA unsupported, locating and denied states in English', () => {
    setGeolocation(undefined);
    const { unmount } = render(<NearbyBikesCta />);

    fireEvent.click(screen.getByRole('button', { name: /Bikes near you/ }));
    expect(screen.getByRole('status').textContent).toBe(
      'Your browser does not support geolocation. Search for your station below or open it in BiciRadar.',
    );
    unmount();

    setGeolocation({ getCurrentPosition: vi.fn() });
    const locatingView = render(<NearbyBikesCta mode="anchors" />);
    fireEvent.click(screen.getByRole('button', { name: /Where do I leave the bike\?/ }));
    expect(screen.getByRole('button').textContent).toContain('Finding your location…');
    expect(screen.queryByRole('status')).toBeNull();
    locatingView.unmount();

    setGeolocation({
      getCurrentPosition: (_success: PositionCallback, error?: PositionErrorCallback) => {
        error?.({ code: 1, message: 'denied' } as GeolocationPositionError);
      },
    });
    render(<NearbyBikesCta />);
    fireEvent.click(screen.getByRole('button', { name: /Bikes near you/ }));
    expect(screen.getByRole('status').textContent).toBe(
      'We could not access your location. Search for your station below or open it in BiciRadar.',
    );
    expect(screen.queryByText(/No hemos podido/)).toBeNull();
    expect(screen.queryByText(/Buscando tu ubicación/)).toBeNull();
  });

  it('renders the nearby CTA empty and fetch error states in English', async () => {
    setGeolocation({
      getCurrentPosition: (success: PositionCallback) => {
        success({
          coords: { latitude: 41.65, longitude: -0.88 },
        } as GeolocationPosition);
      },
    });

    fetchStationsMock.mockRejectedValueOnce(new Error('network'));
    const errorView = render(<NearbyBikesCta />);
    fireEvent.click(screen.getByRole('button', { name: /Bikes near you/ }));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(
        'We could not load the stations. Please try again in a few seconds.',
      );
    });
    errorView.unmount();

    fetchStationsMock.mockResolvedValueOnce([]);
    const emptyView = render(<NearbyBikesCta />);
    fireEvent.click(screen.getByRole('button', { name: /Bikes near you/ }));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(
        'There is currently no station with bikes available.',
      );
    });
    emptyView.unmount();

    fetchStationsMock.mockResolvedValueOnce([]);
    render(<NearbyBikesCta mode="anchors" />);
    fireEvent.click(screen.getByRole('button', { name: /Where do I leave the bike\?/ }));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(
        'There is currently no station with free docks.',
      );
    });
  });

  it('renders saved favorites metadata in English', () => {
    window.localStorage.setItem(
      'bizidashboard-favorite-stations',
      JSON.stringify([station.id]),
    );
    const html = render(
      <HomeFavoriteStations stations={[station]} refreshedAt={null} />,
    ).container.innerHTML;

    expect(html).toContain('Saved only in this browser.');
    expect(html).toContain('Status as of the latest sample.');
    expect(html).toContain('Balanced');
    expect(html).not.toContain('Guardadas solo en este navegador.');
    expect(html).not.toContain('Estado en la última muestra.');
  });
});
