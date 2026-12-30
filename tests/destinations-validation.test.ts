import { describe, expect, it } from 'vitest';
import {
  DESTINATION_OSM_VALIDATION_NOTE_ES,
  DESTINATION_VALIDATION_DATE,
  DESTINATIONS,
  findDestinationBySlug,
} from '@/lib/destinations';
import {
  DESTINATION_OSM_VALIDATION_NOTE_EN,
  localizeDestination,
} from '@/lib/i18n/destinations-editorial';

/**
 * Contrato de la verificación documental del 2026-12-30 (ver
 * docs/growth/17-destination-validation.md). Las coordenadas y los límites
 * corresponden al lookup de Nominatim para cada objeto OSM; los recuentos de
 * estaciones GBFS no se fijan aquí porque el feed cambia con el tiempo.
 */
const VALIDATED_DESTINATIONS = [
  {
    slug: 'estacion-delicias',
    osmType: 'way',
    osmId: '23735099',
    lat: 41.6587586,
    lon: -0.9113239,
    searchRadius: 650,
    bbox: { south: 41.6574923, north: 41.6600553, west: -0.9137901, east: -0.9085589 },
    nearestStationId: '278',
    stationsWithinRadius: 8,
  },
  {
    slug: 'campus-san-francisco',
    osmType: 'relation',
    osmId: '6158346',
    lat: 41.6421614,
    lon: -0.9002304,
    searchRadius: 750,
    bbox: { south: 41.6397129, north: 41.6446344, west: -0.9067985, east: -0.8959795 },
    nearestStationId: '76',
    stationsWithinRadius: 18,
  },
  {
    slug: 'hospital-miguel-servet',
    osmType: 'way',
    osmId: '24582484',
    lat: 41.6345573,
    lon: -0.899798,
    searchRadius: 650,
    bbox: { south: 41.6334056, north: 41.6357006, west: -0.9011363, east: -0.8981526 },
    nearestStationId: '91',
    stationsWithinRadius: 7,
  },
  {
    slug: 'plaza-del-pilar',
    osmType: 'relation',
    osmId: '1352308',
    lat: 41.6562964,
    lon: -0.878942,
    searchRadius: 550,
    bbox: { south: 41.6551274, north: 41.6574602, west: -0.8811911, east: -0.8764149 },
    nearestStationId: '113',
    stationsWithinRadius: 8,
  },
  {
    slug: 'parque-grande',
    osmType: 'way',
    osmId: '42365048',
    lat: 41.6331968,
    lon: -0.8950924,
    searchRadius: 800,
    bbox: { south: 41.6286879, north: 41.6377711, west: -0.9002843, east: -0.891691 },
    nearestStationId: '195',
    stationsWithinRadius: 11,
  },
] as const;

describe('documentary validation of destinations (OSM + GBFS)', () => {
  it('pins the five validated coordinates, radii and OSM objects', () => {
    expect(DESTINATIONS).toHaveLength(VALIDATED_DESTINATIONS.length);

    for (const expected of VALIDATED_DESTINATIONS) {
      const destination = findDestinationBySlug(expected.slug);
      expect(destination, expected.slug).not.toBeNull();
      expect(destination!.lat, expected.slug).toBe(expected.lat);
      expect(destination!.lon, expected.slug).toBe(expected.lon);
      expect(destination!.searchRadius, expected.slug).toBe(expected.searchRadius);
      expect(
        destination!.lat >= expected.bbox.south && destination!.lat <= expected.bbox.north,
        `${expected.slug} lat inside OSM bbox`,
      ).toBe(true);
      expect(
        destination!.lon >= expected.bbox.west && destination!.lon <= expected.bbox.east,
        `${expected.slug} lon inside OSM bbox`,
      ).toBe(true);
    }
  });

  it('keeps documentary validation evidence in Spanish and English sourceNotes', () => {
    expect(DESTINATION_VALIDATION_DATE).toBe('2026-12-30');

    for (const expected of VALIDATED_DESTINATIONS) {
      const spanish = findDestinationBySlug(expected.slug)!;
      const osmUrl = `https://www.openstreetmap.org/${expected.osmType}/${expected.osmId}`;

      expect(spanish.sourceNote).toContain(`OSM ${expected.osmType} ${expected.osmId}`);
      expect(spanish.sourceNote).toContain(osmUrl);
      expect(spanish.sourceNote).toContain('OpenStreetMap');
      expect(spanish.sourceNote).toContain('Nominatim');
      expect(spanish.sourceNote).toContain('GBFS oficial de Zaragoza');
      expect(spanish.sourceNote).toContain('verificado documentalmente');
      expect(spanish.sourceNote).toContain('pendiente de comprobación sobre el terreno');
      expect(spanish.sourceNote).toContain('sin visita física');
      expect(spanish.sourceNote).toContain(DESTINATION_VALIDATION_DATE);
      expect(spanish.sourceNote).toContain(DESTINATION_OSM_VALIDATION_NOTE_ES);

      const english = localizeDestination(spanish, 'en');
      expect(english.sourceNote).toContain(`OSM ${expected.osmType} ${expected.osmId}`);
      expect(english.sourceNote).toContain(osmUrl);
      expect(english.sourceNote).toContain('OpenStreetMap');
      expect(english.sourceNote).toContain('Nominatim');
      expect(english.sourceNote).toContain('official Zaragoza GBFS feed');
      expect(english.sourceNote).toContain('documentary verification complete');
      expect(english.sourceNote).toContain('field check pending');
      expect(english.sourceNote).toContain('no site visit');
      expect(english.sourceNote).toContain(DESTINATION_VALIDATION_DATE);
      expect(english.sourceNote).toContain(DESTINATION_OSM_VALIDATION_NOTE_EN);
    }
  });

  it('records the GBFS nearest station and radius counts in the validation doc', async () => {
    const { readFile } = await import('node:fs/promises');
    const doc = await readFile('docs/growth/17-destination-validation.md', 'utf8');

    expect(doc).toContain('verificación documental');
    expect(doc).toContain('pendiente de comprobación sobre el terreno');
    expect(doc).toContain('línea recta');
    expect(doc).toContain('2026-12-30');

    for (const expected of VALIDATED_DESTINATIONS) {
      expect(doc).toContain(expected.slug);
      expect(doc).toContain(`${expected.osmType} ${expected.osmId}`);
      expect(doc).toContain(String(expected.lat));
      expect(doc).toContain(String(expected.lon));
      expect(doc).toContain(expected.nearestStationId);
      expect(doc).toContain(`${expected.stationsWithinRadius} estaciones`);
      expect(doc).toContain(`${expected.searchRadius} m`);
    }
  });
});
