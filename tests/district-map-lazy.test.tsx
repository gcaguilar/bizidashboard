// @vitest-environment jsdom

import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mapRenderSpy = vi.hoisted(() => vi.fn());

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    className,
  }: {
    children: React.ReactNode;
    href?: string;
    className?: string;
  }) => React.createElement('a', { href, className }, children),
}));

vi.mock('@/app/dashboard/_components/MapEngine', () => ({
  MapEngine: ({ stations }: { stations: unknown[] }) => {
    mapRenderSpy(stations.length);
    return React.createElement('div', { 'data-testid': 'district-map-engine' }, 'map');
  },
}));

import { DistrictMapSection } from '@/app/estadisticas/barrios/_components/DistrictMapSection';

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  callback: IntersectionObserverCallback;
  observed: Element[] = [];
  disconnected = false;
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    FakeIntersectionObserver.instances.push(this);
  }
  observe(element: Element) {
    this.observed.push(element);
  }
  unobserve() {}
  disconnect() {
    this.disconnected = true;
  }
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
  trigger(isIntersecting: boolean) {
    this.callback(
      this.observed.map(
        (target) =>
          ({
            target,
            isIntersecting,
            intersectionRatio: isIntersecting ? 1 : 0,
          }) as IntersectionObserverEntry,
      ),
      this as unknown as IntersectionObserver,
    );
  }
}

const rows = [
  {
    station: {
      id: 's1',
      name: 'Plaza Mayor',
      lat: 41.65,
      lon: -0.88,
      capacity: 20,
      bikesAvailable: 4,
      anchorsFree: 8,
      recordedAt: '2026-12-30T11:58:00.000Z',
    },
    districtSlug: 'centro',
    districtName: 'Centro',
  },
];

describe('DistrictMapSection lazy loading', () => {
  const originalIntersectionObserver = globalThis.IntersectionObserver;

  beforeEach(() => {
    mapRenderSpy.mockClear();
    FakeIntersectionObserver.instances = [];
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalIntersectionObserver) {
      globalThis.IntersectionObserver = originalIntersectionObserver;
    }
  });

  it('does not import or render MapEngine until the map approaches the viewport', async () => {
    render(
      <DistrictMapSection
        rows={rows}
        title="Mapa de Centro"
        description="Estaciones reales"
        locale="es"
      />,
    );

    expect(screen.getByText('Cargar mapa')).toBeTruthy();
    expect(screen.getByText('Plaza Mayor')).toBeTruthy();
    expect(mapRenderSpy).not.toHaveBeenCalled();
    expect(screen.queryByTestId('district-map-engine')).toBeNull();
    expect(FakeIntersectionObserver.instances).toHaveLength(1);

    await act(async () => {
      FakeIntersectionObserver.instances[0]?.trigger(true);
    });

    await waitFor(() => {
      expect(screen.getByTestId('district-map-engine')).toBeTruthy();
    });
    expect(mapRenderSpy).toHaveBeenCalledWith(1);
  });

  it('allows an explicit button load even without an intersection event', async () => {
    render(
      <DistrictMapSection
        rows={rows}
        title="Mapa de Centro"
        description="Estaciones reales"
        locale="es"
      />,
    );
    expect(mapRenderSpy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Cargar mapa'));
    await waitFor(() => {
      expect(screen.getByTestId('district-map-engine')).toBeTruthy();
    });
    expect(mapRenderSpy).toHaveBeenCalledWith(1);
  });
});
