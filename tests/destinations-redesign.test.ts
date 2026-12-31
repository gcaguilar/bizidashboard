import { describe, expect, it } from 'vitest';
import {
  buildDestinationStationRisks,
  classifyDestinationRisk,
  destinationPlannerPath,
  filterDestinationIndexItems,
  getDestinationCategoryOptions,
  getDestinationStationMapUrl,
  haversineDistanceMeters,
  listDestinations,
  listLocalizedDestinations,
  rankDestinationStationsForMode,
  resolveDestinationDistrictHref,
  summarizeAvailability,
  type DestinationsIndexItem,
  type DestinationHourlyProfileRow,
  type NearbyStation,
} from '@/lib/destinations';
import { buildDestinationMapModel } from '@/app/destinos/_components/destination-local-map';

function indexItem(slug: string, locale: 'es' | 'en' = 'es'): DestinationsIndexItem {
  const destination = listLocalizedDestinations(locale).find((item) => item.slug === slug)!;
  return {
    destination,
    availability: summarizeAvailability([]),
    nearestStation: null,
    recordedAt: null,
    dataState: 'ok',
  };
}

function station(
  id: string,
  distanceMeters: number,
  overrides: Partial<NearbyStation> = {},
): NearbyStation {
  return {
    id,
    name: id,
    lat: 41.65,
    lon: -0.88,
    capacity: 20,
    bikesAvailable: 5,
    anchorsFree: 5,
    recordedAt: '2026-12-31T10:00:00.000Z',
    distanceMeters,
    ...overrides,
  };
}

function profile(
  stationId: string,
  hour: number,
  sampleCount: number,
  emptyShare?: number,
  fullShare?: number,
): DestinationHourlyProfileRow {
  return {
    stationId,
    hour,
    avgBikes: 5,
    avgAnchors: 5,
    avgOccupancy: 0.5,
    sampleCount,
    ...(emptyShare === undefined ? {} : { emptyShare }),
    ...(fullShare === undefined ? {} : { fullShare }),
  };
}

describe('destinations catalog scope', () => {
  it('keeps the five published destinations and does not expand the catalog', () => {
    expect(listDestinations().map((destination) => destination.slug)).toEqual([
      'estacion-delicias',
      'campus-san-francisco',
      'hospital-miguel-servet',
      'plaza-del-pilar',
      'parque-grande',
    ]);
  });
});

describe('destination index search and real categories', () => {
  const items = listLocalizedDestinations('es').map((destination) =>
    indexItem(destination.slug, 'es'),
  );

  it('derives category options from loaded destinations only', () => {
    const options = getDestinationCategoryOptions(items);
    expect(options.map((option) => option.category)).toEqual([
      'transporte',
      'universidad',
      'sanidad',
      'turismo',
      'parque',
    ]);
    expect(options.every((option) => option.count === 1)).toBe(true);
    expect(options.map((option) => option.label)).toContain('Sanidad');
    expect(
      getDestinationCategoryOptions(
        listLocalizedDestinations('en').map((destination) =>
          indexItem(destination.slug, 'en'),
        ),
      ).map((option) => option.label),
    ).toContain('Healthcare');
  });

  it('filters by name, alias, district, description and category without accents', () => {
    expect(
      filterDestinationIndexItems(items, { query: 'plaza pilar' }).map(
        (item) => item.destination.slug,
      ),
    ).toEqual(['plaza-del-pilar']);
    expect(
      filterDestinationIndexItems(items, { query: 'estacion' }).map(
        (item) => item.destination.slug,
      ),
    ).toEqual(['estacion-delicias']);
    expect(
      filterDestinationIndexItems(items, { query: 'estación' }).map(
        (item) => item.destination.slug,
      ),
    ).toEqual(['estacion-delicias']);
    expect(
      filterDestinationIndexItems(items, { query: 'unizar' }).map(
        (item) => item.destination.slug,
      ),
    ).toEqual(['campus-san-francisco']);
    expect(
      filterDestinationIndexItems(items, { query: 'universidad' }).map(
        (item) => item.destination.slug,
      ),
    ).toEqual(['campus-san-francisco', 'hospital-miguel-servet', 'parque-grande']);
    expect(
      filterDestinationIndexItems(items, { category: 'sanidad' }).map(
        (item) => item.destination.slug,
      ),
    ).toEqual(['hospital-miguel-servet']);
    expect(
      filterDestinationIndexItems(items, {
        query: 'pilar',
        category: 'sanidad',
      }),
    ).toEqual([]);
    expect(filterDestinationIndexItems(items, { query: '   ' })).toHaveLength(5);
  });
});

describe('arrive/depart station ranking', () => {
  const stations = [
    station('lejos-con-hueco', 50, { bikesAvailable: 0, anchorsFree: 5 }),
    station('cerca-sin-hueco', 20, { bikesAvailable: 4, anchorsFree: 0 }),
    station('mas-cerca-con-hueco', 10, { bikesAvailable: 0, anchorsFree: 2 }),
  ];

  it('prioritises free docks when arriving and picks the closest usable station', () => {
    const ranking = rankDestinationStationsForMode(stations, 'arrive');
    expect(ranking.hasBestWithAvailability).toBe(true);
    expect(ranking.best?.id).toBe('mas-cerca-con-hueco');
    expect(ranking.alternatives.map((item) => item.id)).toEqual([
      'lejos-con-hueco',
      'cerca-sin-hueco',
    ]);
  });

  it('prioritises available bikes when leaving and excludes stations without bikes from the best slot', () => {
    const ranking = rankDestinationStationsForMode(stations, 'depart');
    expect(ranking.hasBestWithAvailability).toBe(true);
    expect(ranking.best?.id).toBe('cerca-sin-hueco');
    expect(ranking.alternatives.map((item) => item.id)).toEqual([
      'mas-cerca-con-hueco',
      'lejos-con-hueco',
    ]);
  });

  it('falls back to the nearest real station with an explicit flag when no station meets the need', () => {
    const unavailable = [
      station('uno', 30, { bikesAvailable: 0, anchorsFree: 0 }),
      station('dos', 10, { bikesAvailable: 0, anchorsFree: 0 }),
    ];
    const ranking = rankDestinationStationsForMode(unavailable, 'depart');
    expect(ranking.hasBestWithAvailability).toBe(false);
    expect(ranking.best?.id).toBe('dos');
    expect(ranking.alternatives.map((item) => item.id)).toEqual(['uno']);
  });

  it('does not treat unknown availability as a valid option and respects the alternatives limit', () => {
    const unknown = [
      station('sin-dato', 5, {
        bikesAvailable: undefined as unknown as number,
        anchorsFree: undefined as unknown as number,
      }),
      station('con-bici', 40, { bikesAvailable: 2, anchorsFree: 1 }),
    ];
    const ranking = rankDestinationStationsForMode(unknown, 'depart', {
      alternativesLimit: 0,
    });
    expect(ranking.best?.id).toBe('con-bici');
    expect(ranking.hasBestWithAvailability).toBe(true);
    expect(ranking.alternatives).toEqual([]);
  });
});

describe('historical risk and destination links', () => {
  it('classifies historical shares with explicit thresholds and null for missing data', () => {
    expect(classifyDestinationRisk(null)).toBeNull();
    expect(classifyDestinationRisk(Number.NaN)).toBeNull();
    expect(classifyDestinationRisk(0)).toBe('low');
    expect(classifyDestinationRisk(0.149)).toBe('low');
    expect(classifyDestinationRisk(0.15)).toBe('medium');
    expect(classifyDestinationRisk(0.349)).toBe('medium');
    expect(classifyDestinationRisk(0.35)).toBe('high');
  });

  it('aggregates per-station risk only for the target hour with enough samples', () => {
    const profiles = [
      profile('a', 13, 10, 0.4, 0.1),
      profile('a', 14, 50, 0.9, 0.9),
      profile('a', 13, 10, 0.2, 0.3),
      profile('b', 13, 2, 0.5, 0.5),
      profile('c', 13, 5, 0.2),
      profile('d', 13, 3),
    ];
    const risks = buildDestinationStationRisks(profiles, ['a', 'b', 'c', 'd'], 13);
    expect(risks.map((risk) => risk.stationId)).toEqual(['a', 'c']);
    expect(risks[0]).toMatchObject({
      stationId: 'a',
      hour: 13,
      sampleCount: 20,
    });
    expect(risks[0]!.emptyShare).toBeCloseTo(0.3);
    expect(risks[0]!.fullShare).toBeCloseTo(0.2);
    expect(risks[1]).toMatchObject({
      stationId: 'c',
      emptyShare: 0.2,
      fullShare: null,
      sampleCount: 5,
    });
    expect(buildDestinationStationRisks(profiles, [], 13)).toEqual([]);
    expect(
      buildDestinationStationRisks([profile('a', 13, 2, 0.5, 0.5)], ['a'], 13),
    ).toEqual([]);
  });

  it('builds the planner handoff with ?destino=slug and station map links', () => {
    expect(destinationPlannerPath('plaza-del-pilar')).toBe(
      '/planificar?destino=plaza-del-pilar',
    );
    expect(destinationPlannerPath('campus-san-francisco')).toBe(
      '/planificar?destino=campus-san-francisco',
    );
    const mapUrl = getDestinationStationMapUrl({ lat: 41.65, lon: -0.88 });
    expect(mapUrl).toContain('openstreetmap.org');
    expect(mapUrl).toContain('mlat=41.65');
    expect(mapUrl).toContain('mlon=-0.88');
  });
});

describe('destination local map model', () => {
  const destination = listDestinations().find(
    (item) => item.slug === 'plaza-del-pilar',
  )!;

  it('uses the selected arrive/depart station as the star and keeps real destination/station coordinates', () => {
    const selected = station('selected', 40, {
      name: 'Estación Seleccionada',
      lat: 41.655,
      lon: -0.88,
    });
    const alternative = station('alternative', 120, {
      name: 'Estación Alternativa',
      lat: 41.657,
      lon: -0.879,
    });
    const model = buildDestinationMapModel({
      destination,
      selectedStation: selected,
      alternatives: [selected, alternative].slice(1),
      destinationLabel: 'Destino: Plaza del Pilar',
    });

    expect(model.selectedStationId).toBe('selected');
    expect(model.station).toEqual({
      id: 'selected',
      name: 'Estación Seleccionada',
      lat: 41.655,
      lon: -0.88,
    });
    expect(model.alternatives).toHaveLength(2);
    expect(model.alternatives[0]).toMatchObject({
      station: {
        id: 'plaza-del-pilar',
        name: 'Destino: Plaza del Pilar',
        lat: destination.lat,
        lon: destination.lon,
      },
    });
    expect(model.alternatives[0]!.distanceMeters).toBeCloseTo(
      haversineDistanceMeters(selected, destination),
    );
    expect(model.alternatives[1]).toMatchObject({
      station: {
        id: 'alternative',
        name: 'Estación Alternativa',
        lat: 41.657,
        lon: -0.879,
      },
    });
    expect(model.alternatives[1]!.distanceMeters).toBeCloseTo(
      haversineDistanceMeters(selected, alternative),
    );
  });

  it('falls back to the destination as the primary point when there is no selected station', () => {
    const model = buildDestinationMapModel({
      destination,
      selectedStation: null,
      alternatives: [station('alternative', 120)],
      destinationLabel: 'Destino: Plaza del Pilar',
    });
    expect(model.selectedStationId).toBeNull();
    expect(model.station).toEqual({
      id: 'plaza-del-pilar',
      name: destination.name,
      lat: destination.lat,
      lon: destination.lon,
    });
    expect(model.alternatives).toHaveLength(1);
    expect(model.alternatives[0]!.distanceMeters).toBe(120);
  });
});

describe('published district link census helper', () => {
  it('only builds the district URL when the declared slug is published', () => {
    expect(
      resolveDestinationDistrictHref('casco-historico', ['centro', 'universidad']),
    ).toBeNull();
    expect(
      resolveDestinationDistrictHref('la-almozara', ['centro', 'universidad']),
    ).toBeNull();
    expect(
      resolveDestinationDistrictHref('casco-historico', [
        'centro',
        'universidad',
        'Casco Histórico',
      ]),
    ).toBe('/estadisticas/barrios/casco-historico');
    expect(resolveDestinationDistrictHref(null, ['centro'])).toBeNull();
    expect(resolveDestinationDistrictHref('', ['centro'])).toBeNull();
  });
});
