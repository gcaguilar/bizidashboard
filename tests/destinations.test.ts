import { describe, expect, it } from 'vitest';
import type { StationSnapshot } from '@/lib/api-types';
import {
  buildBestTimeSlots,
  buildDestinationFaq,
  compareDestinationStations,
  destinationPath,
  findDestinationByAlias,
  findDestinationBySlug,
  findDestinationsForDistrict,
  findDestinationsForStation,
  findNearestStation,
  formatDestinationDistance,
  getDestinationMapUrl,
  getStationsWithinRadius,
  haversineDistanceMeters,
  isValidDestinationSlug,
  listDestinations,
  normalizeDestinationSlug,
  normalizeDestinationText,
  resolveDestinationSlug,
  selectAlternativeStations,
  selectNearbyStations,
  summarizeAvailability,
  summarizeDestinationHistory,
  type Destination,
  type DestinationDailyDemandRow,
  type DestinationHourlyProfileRow,
  type NearbyStation,
} from '@/lib/destinations';

function station(
  overrides: Partial<StationSnapshot> & Pick<StationSnapshot, 'id' | 'lat' | 'lon'>,
): StationSnapshot {
  return {
    name: overrides.id,
    capacity: 20,
    bikesAvailable: 5,
    anchorsFree: 10,
    recordedAt: '2026-12-30T10:00:00.000Z',
    ...overrides,
  };
}

const originDestination: Destination = {
  ...findDestinationBySlug('plaza-del-pilar')!,
  lat: 41.65,
  lon: -0.88,
  searchRadius: 400,
};

const stations = [
  station({ id: 'a', name: 'Alfa', lat: 41.651, lon: -0.88, bikesAvailable: 3, anchorsFree: 4 }),
  station({ id: 'b', name: 'Beta', lat: 41.652, lon: -0.88, bikesAvailable: 7, anchorsFree: 1 }),
  station({ id: 'c', name: 'Gamma', lat: 41.653, lon: -0.88, bikesAvailable: 0, anchorsFree: 8 }),
  station({ id: 'far', name: 'Lejana', lat: 41.66, lon: -0.88, bikesAvailable: 9, anchorsFree: 9 }),
];

function nearbyFixture(): NearbyStation[] {
  return selectNearbyStations(originDestination, stations);
}

describe('destinations catalog', () => {
  it('ships the five expected published pilot destinations', () => {
    expect(listDestinations().map((destination) => destination.slug)).toEqual([
      'estacion-delicias',
      'campus-san-francisco',
      'hospital-miguel-servet',
      'plaza-del-pilar',
      'parque-grande',
    ]);
    expect(listDestinations().every((destination) => destination.published)).toBe(true);
    expect(listDestinations().every((destination) => destination.searchRadius > 0)).toBe(true);
  });

  it('normalizes accents, casing and separators', () => {
    expect(normalizeDestinationText('  Estación  Zaragoza–Delicias ')).toBe(
      'estacion zaragoza delicias',
    );
    expect(normalizeDestinationSlug('Campus San Francisco')).toBe('campus-san-francisco');
    expect(normalizeDestinationSlug('Plaza de Nuestra Señora del Pilar')).toBe(
      'plaza-de-nuestra-senora-del-pilar',
    );
  });

  it('encodes destination paths as one URL segment and validates canonical slugs strictly', () => {
    expect(destinationPath('plaza-del-pilar')).toBe('/destinos/plaza-del-pilar');
    expect(destinationPath('Plaza del Pilar')).toBe('/destinos/Plaza%20del%20Pilar');
    expect(destinationPath('a/b?c#d')).toBe('/destinos/a%2Fb%3Fc%23d');

    expect(isValidDestinationSlug('plaza-del-pilar')).toBe(true);
    expect(isValidDestinationSlug('Plaza-del-pilar')).toBe(false);
    expect(isValidDestinationSlug('plaza--del--pilar')).toBe(false);
    expect(isValidDestinationSlug('-plaza-del-pilar')).toBe(false);
    expect(isValidDestinationSlug('plaza-del-pilar-')).toBe(false);
    expect(isValidDestinationSlug('plaza del pilar')).toBe(false);
    expect(isValidDestinationSlug('a'.repeat(97))).toBe(false);
  });

  it('resolves safe route variants to the canonical catalog entry and rejects invalid route input', () => {
    expect(resolveDestinationSlug('Plaza del Pilar')?.slug).toBe('plaza-del-pilar');
    expect(resolveDestinationSlug('ESTACION-DELICIAS')?.slug).toBe('estacion-delicias');
    expect(resolveDestinationSlug('estación-delicias')?.slug).toBe('estacion-delicias');
    expect(resolveDestinationSlug('plaza--del--pilar')?.slug).toBe('plaza-del-pilar');
    expect(resolveDestinationSlug('Plaza%20del%20Pilar')?.slug).toBe('plaza-del-pilar');
    expect(resolveDestinationSlug('../plaza-del-pilar')).toBeNull();
    expect(resolveDestinationSlug('%2e%2e%2fplaza-del-pilar')).toBeNull();
    expect(resolveDestinationSlug('plaza-del-pilar/extra')).toBeNull();
    expect(resolveDestinationSlug('plaza-del-pilar%2Fextra')).toBeNull();
    expect(resolveDestinationSlug(' <script> ')).toBeNull();
    expect(resolveDestinationSlug('no-existe')).toBeNull();
    expect(resolveDestinationSlug('')).toBeNull();
  });

  it('resolves slugs and aliases without caring about accents or case', () => {
    expect(findDestinationBySlug('estacion-delicias')?.name).toBe('Estación Zaragoza-Delicias');
    expect(findDestinationBySlug('Estación Delicias')?.slug).toBe('estacion-delicias');
    expect(findDestinationByAlias('UNIZAR')?.slug).toBe('campus-san-francisco');
    expect(findDestinationByAlias('parque labordeta')?.slug).toBe('parque-grande');
    expect(findDestinationByAlias('  Plaza de Nuestra Señora del Pilar ')?.slug).toBe(
      'plaza-del-pilar',
    );
    expect(findDestinationByAlias('hospital miguel servet')?.slug).toBe('hospital-miguel-servet');
    expect(findDestinationBySlug('destino-inexistente')).toBeNull();
    expect(findDestinationByAlias('   ')).toBeNull();
  });
});

describe('haversine and station selection', () => {
  it('computes pure haversine distances', () => {
    expect(haversineDistanceMeters({ lat: 41.65, lon: -0.88 }, { lat: 41.65, lon: -0.88 })).toBe(0);
    const oneDegreeLat = haversineDistanceMeters(
      { lat: 41.65, lon: -0.88 },
      { lat: 41.66, lon: -0.88 },
    );
    expect(oneDegreeLat).toBeGreaterThan(1100);
    expect(oneDegreeLat).toBeLessThan(1130);
  });

  it('filters by radius, ignores invalid coordinates and sorts by distance', () => {
    const withInvalid = [...stations, station({ id: 'nan', lat: Number.NaN, lon: -0.88 })];
    const result = getStationsWithinRadius(withInvalid, originDestination, 400);

    expect(result.map((item) => item.id)).toEqual(['a', 'b', 'c']);
    expect(result[0]!.distanceMeters).toBeLessThan(result[1]!.distanceMeters);
    expect(result[1]!.distanceMeters).toBeLessThan(result[2]!.distanceMeters);
    expect(result.every((item) => item.distanceMeters <= 400)).toBe(true);
    expect(getStationsWithinRadius(stations, originDestination, -1)).toEqual([]);
  });

  it('selects nearby stations for a destination and degrades cleanly without stations', () => {
    expect(selectNearbyStations(originDestination, stations).map((item) => item.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
    expect(
      selectNearbyStations({ ...originDestination, published: false }, stations),
    ).toEqual([]);
    expect(selectNearbyStations(originDestination, [])).toEqual([]);
    expect(findNearestStation([], originDestination)).toBeNull();
  });

  it('finds the nearest station and ordered alternatives excluding it', () => {
    const nearby = nearbyFixture();
    const nearest = findNearestStation(stations, originDestination);
    expect(nearest?.id).toBe('a');
    expect(nearest?.distanceMeters).toBeCloseTo(nearby[0]!.distanceMeters);

    expect(
      selectAlternativeStations(nearby, { excludeStationId: nearest?.id, limit: 2 }).map(
        (item) => item.id,
      ),
    ).toEqual(['b', 'c']);
    expect(selectAlternativeStations(nearby, { excludeStationId: 'a', limit: 0 })).toEqual([]);
  });
});

describe('destination summaries and comparisons', () => {
  it('summarizes availability and degrades to zeros with empty or missing data', () => {
    const summary = summarizeAvailability(nearbyFixture());
    expect(summary).toEqual({
      stationCount: 3,
      bikesAvailable: 10,
      anchorsFree: 13,
      capacity: 60,
      stationsWithBikes: 2,
      stationsWithAnchors: 3,
      stationsWithBoth: 2,
      emptyStations: 1,
      fullStations: 0,
    });
    expect(summarizeAvailability([])).toEqual({
      stationCount: 0,
      bikesAvailable: 0,
      anchorsFree: 0,
      capacity: 0,
      stationsWithBikes: 0,
      stationsWithAnchors: 0,
      stationsWithBoth: 0,
      emptyStations: 0,
      fullStations: 0,
    });
  });

  it('compares nearby stations by distance and current availability', () => {
    const comparison = compareDestinationStations(nearbyFixture());
    expect(comparison.state).toBe('ok');
    expect(comparison.stationCount).toBe(3);
    expect(comparison.nearestStationId).toBe('a');
    expect(comparison.mostBikesStationId).toBe('b');
    expect(comparison.mostBikes).toBe(7);
    expect(comparison.mostAnchorsStationId).toBe('c');
    expect(comparison.mostAnchors).toBe(8);
    expect(comparison.averageBikes).toBeCloseTo(10 / 3);
    expect(comparison.averageAnchors).toBeCloseTo(13 / 3);

    expect(compareDestinationStations([])).toMatchObject({
      state: 'empty',
      stationCount: 0,
      nearestStationId: null,
      mostBikesStationId: null,
      mostAnchorsStationId: null,
      averageDistanceMeters: null,
    });
  });

  it('formats approximate distances in meters and builds the OSM link', () => {
    expect(formatDestinationDistance(123.6)).toBe('124 m');
    expect(formatDestinationDistance(450)).toBe('450 m');
    expect(formatDestinationDistance(12345, 'es')).toBe('12.345 m');
    expect(formatDestinationDistance(12345, 'en')).toBe('12,345 m');
    expect(formatDestinationDistance(Number.NaN)).toBe('—');

    const pilar = findDestinationBySlug('plaza-del-pilar')!;
    expect(getDestinationMapUrl(pilar)).toContain('openstreetmap.org');
    expect(getDestinationMapUrl(pilar)).toContain('mlat=41.6562964');
    expect(getDestinationMapUrl(pilar)).toContain('mlon=-0.878942');
  });
});

describe('best time slots from hourly profiles', () => {
  const profiles: DestinationHourlyProfileRow[] = [
    {
      stationId: 'a',
      hour: 8,
      avgBikes: 2,
      avgAnchors: 8,
      avgOccupancy: 0.2,
      sampleCount: 2,
      emptyShare: 0.1,
      fullShare: 0,
    },
    {
      stationId: 'b',
      hour: 8,
      avgBikes: 6,
      avgAnchors: 4,
      avgOccupancy: 0.6,
      sampleCount: 2,
      emptyShare: 0,
      fullShare: 0.2,
    },
    {
      stationId: 'a',
      hour: 9,
      avgBikes: 4,
      avgAnchors: 10,
      avgOccupancy: 0.3,
      sampleCount: 5,
      emptyShare: 0,
      fullShare: 0,
    },
    {
      stationId: 'a',
      hour: 9,
      avgBikes: 2,
      avgAnchors: 6,
      avgOccupancy: 0.2,
      sampleCount: 5,
      emptyShare: 0,
      fullShare: 0,
    },
    {
      stationId: 'a',
      hour: 17,
      avgBikes: 7,
      avgAnchors: 2,
      avgOccupancy: 0.8,
      sampleCount: 4,
      emptyShare: 0,
      fullShare: 0.1,
    },
    {
      stationId: 'c',
      hour: 17,
      avgBikes: 99,
      avgAnchors: 99,
      avgOccupancy: 0.9,
      sampleCount: 50,
      emptyShare: 0,
      fullShare: 0,
    },
    {
      stationId: 'a',
      hour: 3,
      avgBikes: 5,
      avgAnchors: 5,
      avgOccupancy: 0.5,
      sampleCount: 1,
      emptyShare: 0,
      fullShare: 0,
    },
  ];

  it('aggregates weighted profiles, filters unrelated stations and orders best hours', () => {
    const result = buildBestTimeSlots(profiles, ['a', 'b']);

    expect(result.state).toBe('ok');
    expect(result.hours.map((slot) => slot.hour)).toEqual([8, 9, 17]);

    const hour8 = result.hours.find((slot) => slot.hour === 8)!;
    expect(hour8.avgBikes).toBeCloseTo(4);
    expect(hour8.avgAnchors).toBeCloseTo(6);
    expect(hour8.avgOccupancy).toBeCloseTo(0.4);
    expect(hour8.emptyShare).toBeCloseTo(0.05);
    expect(hour8.fullShare).toBeCloseTo(0.1);
    expect(hour8.sampleCount).toBe(4);
    expect(hour8.stationCount).toBe(2);

    const hour9 = result.hours.find((slot) => slot.hour === 9)!;
    expect(hour9.avgBikes).toBeCloseTo(3);
    expect(hour9.avgAnchors).toBeCloseTo(8);

    expect(result.bestForBikes.map((slot) => slot.hour)).toEqual([17, 8, 9]);
    expect(result.bestForAnchors.map((slot) => slot.hour)).toEqual([9, 8, 17]);
  });

  it('returns an empty state without profiles, without stations or below the sample threshold', () => {
    expect(buildBestTimeSlots([], ['a'])).toEqual({
      state: 'empty',
      hours: [],
      bestForBikes: [],
      bestForAnchors: [],
    });
    expect(buildBestTimeSlots(profiles, [])).toEqual({
      state: 'empty',
      hours: [],
      bestForBikes: [],
      bestForAnchors: [],
    });
    expect(buildBestTimeSlots(profiles, ['a'], { minSamples: 10 }).state).toBe('ok');
    expect(buildBestTimeSlots(profiles, ['a'], { minSamples: 11 }).state).toBe('empty');
    expect(buildBestTimeSlots(profiles.slice(0, 1), ['a']).state).toBe('empty');
  });

  it('includes low-sample hours only when the threshold allows it', () => {
    const result = buildBestTimeSlots(profiles, ['a'], { minSamples: 1 });
    expect(result.hours.map((slot) => slot.hour)).toEqual([3, 8, 9, 17]);
  });
});

describe('historical summary', () => {
  it('aggregates demand and occupancy for the destination stations', () => {
    const rows: DestinationDailyDemandRow[] = [
      { stationId: 'a', day: '2026-12-01', demandScore: 10, avgOccupancy: 0.4, sampleCount: 10 },
      { stationId: 'b', day: '2026-12-01', demandScore: 30, avgOccupancy: 0.6, sampleCount: 30 },
      { stationId: 'a', day: '2026-12-02', demandScore: 20, avgOccupancy: 0.2, sampleCount: 20 },
      { stationId: 'c', day: '2026-12-02', demandScore: 500, avgOccupancy: 0.9, sampleCount: 100 },
    ];

    const summary = summarizeDestinationHistory(rows, ['a', 'b']);
    expect(summary.state).toBe('ok');
    expect(summary.days).toBe(2);
    expect(summary.firstDay).toBe('2026-12-01');
    expect(summary.lastDay).toBe('2026-12-02');
    expect(summary.stationCount).toBe(2);
    expect(summary.totalDemand).toBe(60);
    expect(summary.averageDailyDemand).toBe(30);
    expect(summary.averageOccupancy).toBeCloseTo(26 / 60);
    expect(summary.sampleCount).toBe(60);
  });

  it('returns an empty summary when there are no aggregates or no stations', () => {
    expect(summarizeDestinationHistory([], ['a'])).toMatchObject({
      state: 'empty',
      days: 0,
      firstDay: null,
      lastDay: null,
      totalDemand: 0,
    });
    const rows: DestinationDailyDemandRow[] = [
      { stationId: 'a', day: '2026-12-01', demandScore: 10, avgOccupancy: 0.4, sampleCount: 10 },
    ];
    expect(summarizeDestinationHistory(rows, []).state).toBe('empty');
  });
});

describe('destination FAQ', () => {
  it('answers with real nearby data and never invents figures without data', () => {
    const nearby = nearbyFixture();
    const availability = summarizeAvailability(nearby);
    const bestTimes = buildBestTimeSlots([], ['a']);

    const withData = buildDestinationFaq({
      destination: originDestination,
      nearbyStations: nearby,
      nearestStation: nearby[0] ?? null,
      availability,
      bestTimes,
    });
    expect(withData).toHaveLength(4);
    expect(withData[0]!.question).toContain(originDestination.name);
    expect(withData[0]!.answer).toContain('Alfa');
    expect(withData[0]!.answer).toContain('distancia geográfica aproximada en línea recta');
    expect(withData[1]!.answer).toContain('10 bicis');
    expect(withData[1]!.answer).toContain('13 huecos');
    expect(withData[2]!.answer).toContain('Todavía no hay suficientes perfiles horarios');

    const withoutData = buildDestinationFaq({
      destination: originDestination,
      nearbyStations: [],
      nearestStation: null,
      availability: summarizeAvailability([]),
      bestTimes: buildBestTimeSlots([], []),
      stationDataAvailable: false,
    });
    expect(withoutData[0]!.answer).toContain('No hay datos de la red de estaciones');
    expect(withoutData[1]!.answer).toContain('No hay datos de disponibilidad');
    expect(withoutData[3]!.answer).toContain('No hay datos suficientes');
  });
});

describe('localized destination link helpers', () => {
  it('returns English editorial names and distances when a locale is requested', () => {
    const pilar = findDestinationBySlug('plaza-del-pilar')!;
    const english = findDestinationsForStation(
      { lat: pilar.lat, lon: pilar.lon },
      { locale: 'en' },
    );
    expect(english[0]!.destination.name).toBe('Plaza del Pilar');
    expect(english[0]!.destination.categoryLabel).toBe('Tourism and old town');

    const delicias = findDestinationBySlug('estacion-delicias')!;
    const englishDelicias = findDestinationsForStation(
      { lat: delicias.lat, lon: delicias.lon },
      { locale: 'en' },
    );
    expect(englishDelicias[0]!.destination.name).toBe('Zaragoza-Delicias Station');

    const districtEnglish = findDestinationsForDistrict('universidad', { locale: 'en' });
    expect(districtEnglish.map((destination) => destination.name)).toContain(
      'San Francisco Campus (University of Zaragoza)',
    );
    expect(findDestinationsForDistrict('universidad').map((destination) => destination.name)).toContain(
      'Campus San Francisco (Universidad de Zaragoza)',
    );
  });
});
