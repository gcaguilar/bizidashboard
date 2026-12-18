import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildStationDistrictMap, findDistrictName, type DistrictCollection } from '@/lib/districts';
import { fetchDistrictCollection } from '@/lib/districts.server';
import { fetchDistrictCollection as fetchClientDistrictCollection } from '@/lib/districts';
import { resetInstanceConfig } from '@/lib/instance-config';

const customCollection: DistrictCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-1, 41],
            [-0.5, 41],
            [-0.5, 41.5],
            [-1, 41.5],
            [-1, 41],
          ],
        ],
      },
      properties: { barrio: 'Centro Histórico' },
    },
  ],
};

describe('fetchDistrictCollection', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    delete (globalThis as Record<string, unknown>).window;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetInstanceConfig();
  });

  it('loads the bundled district geojson on the server runtime', async () => {
    const collection = await fetchDistrictCollection();

    expect(collection?.type).toBe('FeatureCollection');
    expect(collection?.features.length ?? 0).toBeGreaterThan(0);
  });

  it('uses the configured nameProperty for station-district assignment', () => {
    vi.stubEnv('CITY', 'zaragoza');
    vi.stubEnv('DISTRICTS_NAME_PROPERTY', 'barrio');
    resetInstanceConfig();

    expect(findDistrictName([-0.75, 41.25], customCollection)).toBe('Centro Histórico');
    expect(
      buildStationDistrictMap(
        [
          { id: 'inside', lon: -0.75, lat: 41.25 },
          { id: 'outside', lon: -2, lat: 42 },
        ],
        customCollection
      )
    ).toEqual(new Map([['inside', 'Centro Histórico']]));
  });

  it('degrades to null when districts are disabled', async () => {
    vi.stubEnv('CITY', 'zaragoza');
    vi.stubEnv('DISTRICTS_GEOJSON_URL', '');
    resetInstanceConfig();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchDistrictCollection()).resolves.toBeNull();
    await expect(fetchClientDistrictCollection()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
