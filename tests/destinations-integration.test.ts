import { describe, expect, it } from 'vitest';
import {
  DESTINATIONS,
  destinationPath,
  destinationsPath,
  findDestinationsForDistrict,
  findDestinationsForStation,
  listDestinations,
} from '@/lib/destinations';
import { appRoutes } from '@/lib/routes';

const PILOT_SLUGS = [
  'estacion-delicias',
  'campus-san-francisco',
  'hospital-miguel-servet',
  'plaza-del-pilar',
  'parque-grande',
];

describe('destinations integration', () => {
  it('exposes five published pilot destinations with stable paths', () => {
    const published = listDestinations();
    expect(published.map((destination) => destination.slug)).toEqual(PILOT_SLUGS);
    expect(destinationsPath()).toBe('/destinos');
    expect(destinationPath('estacion-delicias')).toBe('/destinos/estacion-delicias');
    expect(appRoutes.destinations()).toBe('/destinos');
    expect(appRoutes.destination('estacion-delicias')).toBe('/destinos/estacion-delicias');
  });

  it('links a station to the destinations whose search radius includes it', () => {
    const delicias = DESTINATIONS.find((destination) => destination.slug === 'estacion-delicias')!;
    const matches = findDestinationsForStation({ lat: delicias.lat, lon: delicias.lon });
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0]!.destination.slug).toBe('estacion-delicias');
    expect(matches[0]!.distanceMeters).toBeLessThan(5);
  });

  it('returns no destination matches for invalid coordinates or unmatched stations', () => {
    expect(findDestinationsForStation({ lat: Number.NaN, lon: 0 })).toEqual([]);
    expect(findDestinationsForStation({ lat: 0, lon: 0 })).toEqual([]);
    expect(findDestinationsForStation({ lat: 41.6587586, lon: -0.9113239 }, { limit: 0 })).toEqual([]);
  });

  it('links a district to its published destinations', () => {
    const universidad = findDestinationsForDistrict('universidad');
    expect(universidad.map((destination) => destination.slug).sort()).toEqual([
      'campus-san-francisco',
      'hospital-miguel-servet',
      'parque-grande',
    ]);
    expect(findDestinationsForDistrict('  Universidad  ')).toHaveLength(3);
    expect(findDestinationsForDistrict('distrito-inexistente')).toEqual([]);
    expect(findDestinationsForDistrict('')).toEqual([]);
  });
});
