import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDefaultDashboardMapView, roundDashboardMapViewState } from '@/lib/map-view-state';
import { resetInstanceConfig } from '@/lib/instance-config';

afterEach(() => {
  vi.unstubAllEnvs();
  resetInstanceConfig();
});

describe('map view state helpers', () => {
  it('rounds map state with normalized precision', () => {
    expect(
      roundDashboardMapViewState({ latitude: 41.654321, longitude: -0.876543, zoom: 12.345 })
    ).toEqual({
      latitude: 41.6543,
      longitude: -0.8765,
      zoom: 12.3,
    });
  });

  it('leaves already rounded values untouched', () => {
    expect(roundDashboardMapViewState({ latitude: 41.65, longitude: -0.88, zoom: 12 })).toEqual({
      latitude: 41.65,
      longitude: -0.88,
      zoom: 12,
    });
  });

  it('derives the default map view from configured coordinates and zoom', () => {
    vi.stubEnv('CITY', 'valencia');
    vi.stubEnv('MAP_CENTER_LAT', '39.47');
    vi.stubEnv('MAP_CENTER_LNG', '-0.38');
    vi.stubEnv('MAP_ZOOM', '11');
    resetInstanceConfig();

    expect(getDefaultDashboardMapView()).toEqual({
      latitude: 39.47,
      longitude: -0.38,
      zoom: 11,
    });
  });
});
