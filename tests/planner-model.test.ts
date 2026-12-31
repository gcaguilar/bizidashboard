import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StationSnapshot } from '@/lib/api-types';
import {
  PLANNER_SUGGESTIONS_LIMIT,
  getPlannerDestinations,
  matchPlannerEndpointText,
  plannerEndpointFromDestination,
  resolvePlannerAvailabilityState,
  resolvePlannerDestinationSlug,
  searchPlannerSuggestions,
  swapPlannerFields,
  type PlannerEndpoint,
  type PlannerField,
} from '@/app/planificar/_components/planner-model';
import {
  findDropoffStations,
  findPickupStations,
  planTrip,
} from '@/lib/trip-planner';

function station(
  id: string,
  name: string,
  lat: number,
  lon: number,
  bikes = 5,
  anchors = 5,
  recordedAt = '2026-12-31T10:00:00.000Z',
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

const STATIONS = [
  station('1', '1-Plaza Aragón', 41.65, -0.88, 4, 6),
  station('2', '2-Delicias Renfe', 41.6587, -0.9113, 0, 8),
  station('3', '3-Parque Grande', 41.6332, -0.895, 7, 0),
];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('planner destination catalogue', () => {
  it('accepts only a canonical published slug from the current city catalogue', () => {
    const destinations = getPlannerDestinations('es');
    expect(destinations).toHaveLength(5);
    expect(resolvePlannerDestinationSlug('plaza-del-pilar', destinations)?.slug).toBe(
      'plaza-del-pilar',
    );
    expect(resolvePlannerDestinationSlug(' Plaza-del-Pilar ', destinations)).toBeNull();
    expect(resolvePlannerDestinationSlug('plaza-del-pilar/extra', destinations)).toBeNull();
    expect(resolvePlannerDestinationSlug('plaza_del_pilar', destinations)).toBeNull();
    expect(resolvePlannerDestinationSlug('no-existe', destinations)).toBeNull();
    expect(resolvePlannerDestinationSlug(null, destinations)).toBeNull();
  });

  it('keeps the catalogue isolated to Zaragoza', async () => {
    vi.stubEnv('CITY', 'madrid');
    vi.resetModules();
    const model = await import('@/app/planificar/_components/planner-model');
    expect(model.getPlannerDestinations('es')).toEqual([]);
    expect(model.resolvePlannerDestinationSlug('plaza-del-pilar', [])).toBeNull();
  });
});

describe('planner suggestions and text resolution', () => {
  it('suggests real stations and catalogue destinations with accents folded', () => {
    const destinations = getPlannerDestinations('es');
    const suggestions = searchPlannerSuggestions('plaza', STATIONS, destinations);
    expect(suggestions.some((item) => item.kind === 'station' && item.station.id === '1')).toBe(true);
    expect(
      suggestions.some(
        (item) => item.kind === 'destination' && item.destination.slug === 'plaza-del-pilar',
      ),
    ).toBe(true);

    const accented = searchPlannerSuggestions('aragon', STATIONS, destinations);
    expect(accented.some((item) => item.kind === 'station' && item.station.id === '1')).toBe(true);
    expect(searchPlannerSuggestions('p', STATIONS, destinations)).toEqual([]);
    expect(
      searchPlannerSuggestions('plaza', STATIONS, destinations, { limit: 1 }),
    ).toHaveLength(1);
    expect(
      searchPlannerSuggestions('a', STATIONS, destinations, {
        limit: PLANNER_SUGGESTIONS_LIMIT,
      }),
    ).toEqual([]);
  });

  it('resolves exact station/destination text before geocoding and rejects ambiguity', () => {
    const destinations = getPlannerDestinations('es');
    expect(matchPlannerEndpointText('2', STATIONS, destinations)).toMatchObject({
      kind: 'station',
      stationId: '2',
    });
    expect(matchPlannerEndpointText('plaza aragon', STATIONS, destinations)).toMatchObject({
      kind: 'station',
      stationId: '1',
    });
    expect(matchPlannerEndpointText('Plaza del Pilar', STATIONS, destinations)).toMatchObject({
      kind: 'destination',
      destinationSlug: 'plaza-del-pilar',
    });
    expect(matchPlannerEndpointText('plaza', STATIONS, destinations)).toBeNull();
    expect(matchPlannerEndpointText('calle inventada 1', STATIONS, destinations)).toBeNull();
  });

  it('converts catalogue destinations and stations into validated points', () => {
    const [destination] = getPlannerDestinations('es');
    const point = plannerEndpointFromDestination(destination);
    expect(point).toMatchObject({
      kind: 'destination',
      destinationSlug: destination.slug,
      lat: destination.lat,
      lon: destination.lon,
    });
    expect(
      plannerEndpointFromDestination({ ...destination, lat: Number.NaN }),
    ).toBeNull();
  });
});

describe('planner swap and availability state', () => {
  const point = (lat: number, lon: number): PlannerEndpoint => ({
    kind: 'station',
    label: 'Estación A',
    lat,
    lon,
    stationId: '1',
  });

  it('swaps origin and destination fields preserving resolved points', () => {
    const origin: PlannerField = { text: 'Origen', point: point(41.65, -0.88) };
    const destination: PlannerField = {
      text: 'Destino',
      point: { kind: 'destination', label: 'Plaza del Pilar', lat: 41.656, lon: -0.879 },
    };
    const swapped = swapPlannerFields({
      origin,
      destination,
      originUsesLocation: false,
    });
    expect(swapped.origin).toEqual(destination);
    expect(swapped.destination).toEqual(origin);
    expect(swapped.originUsesLocation).toBe(false);

    const fromLocation = swapPlannerFields(
      {
        origin: { text: 'Ubicación', point: null },
        destination,
        originUsesLocation: true,
      },
      {
        currentLocation: {
          kind: 'location',
          label: 'Tu ubicación',
          lat: 41.64,
          lon: -0.89,
        },
      },
    );
    expect(fromLocation.origin).toEqual(destination);
    expect(fromLocation.destination.point).toMatchObject({
      kind: 'location',
      lat: 41.64,
    });
    expect(fromLocation.originUsesLocation).toBe(false);
  });

  it('distinguishes fresh, stale and empty availability without inventing zero', () => {
    const now = Date.parse('2026-12-31T10:05:00.000Z');
    expect(
      resolvePlannerAvailabilityState(
        [station('1', 'A', 41.65, -0.88, 1, 1, '2026-12-31T10:00:00.000Z')],
        now,
      ),
    ).toBe('ok');
    expect(
      resolvePlannerAvailabilityState(
        [station('1', 'A', 41.65, -0.88, 1, 1, '2026-12-31T09:00:00.000Z')],
        now,
      ),
    ).toBe('stale');
    expect(resolvePlannerAvailabilityState([], now)).toBe('empty');
    expect(
      resolvePlannerAvailabilityState(
        [station('1', 'A', 41.65, -0.88, 1, 1, 'not-a-date')],
        now,
      ),
    ).toBe('stale');
  });
});

describe('trip planner availability and alternatives', () => {
  it('ignores non-finite availability and coordinates', () => {
    const invalid = [
      station('nan-bikes', 'A', 41.65, -0.88, Number.NaN, Number.NaN),
      station(
        'inf-bikes',
        'B',
        41.65,
        -0.88,
        Number.POSITIVE_INFINITY,
        Number.POSITIVE_INFINITY,
      ),
      station('nan-lat', 'C', Number.NaN, -0.88, 5, 5),
      station('valid', 'D', 41.6501, -0.88, 2, 2),
    ];
    expect(findPickupStations(invalid, { lat: 41.65, lon: -0.88 }).map((s) => s.station.id)).toEqual(
      ['valid'],
    );
    expect(findDropoffStations(invalid, { lat: 41.65, lon: -0.88 }).map((s) => s.station.id)).toEqual(
      ['valid'],
    );
  });

  it('returns the requested number of real alternatives per side', () => {
    const stations = [
      station('a', 'A', 41.6501, -0.88),
      station('b', 'B', 41.6502, -0.88),
      station('c', 'C', 41.6503, -0.88),
      station('d', 'D', 41.6504, -0.88),
      station('e', 'E', 41.6505, -0.88),
    ];
    const plan = planTrip(stations, { lat: 41.65, lon: -0.88 }, { lat: 41.65, lon: -0.88 }, {
      alternativesLimit: 3,
    });
    expect(plan.pickup?.station.id).toBe('a');
    expect(plan.alternativePickups.map((item) => item.station.id)).toEqual(['b', 'c', 'd']);
    expect(plan.alternativeDropoffs).toHaveLength(3);
  });
});
