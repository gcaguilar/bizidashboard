import type { Destination } from '@/lib/destinations';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';

type DestinationEnglishEditorial = {
  name: string;
  categoryLabel: string;
  description: string;
  sourceNote: string;
  aliases: readonly string[];
};

/**
 * Reusable English note for the documentary verification (does not replace a
 * field check). Prefixed with the OSM object and id in each `sourceNote`.
 */
export const DESTINATION_OSM_VALIDATION_NOTE_EN =
  'Coordinates and object verified against OpenStreetMap (Nominatim lookup) on 2026-12-30 and checked against the official Zaragoza GBFS feed; distances are straight-line. Status: documentary verification complete, field check pending (no site visit).';

/**
 * English editorial content of the pilot destinations, keyed by the stable
 * Spanish slug (URLs and ids never change). Spanish remains the source of
 * truth in `DESTINATIONS`; this map only feeds localized copies.
 */
export const DESTINATION_ENGLISH_EDITORIAL: Readonly<
  Record<string, DestinationEnglishEditorial>
> = {
  'estacion-delicias': {
    name: 'Zaragoza-Delicias Station',
    categoryLabel: 'Transport',
    description:
      'Zaragoza railway and bus interchange in the La Almozara district. A common arrival and departure point for combining train or bus travel with the public bike system.',
    sourceNote: `Zaragoza-Delicias Station (OSM way 23735099, https://www.openstreetmap.org/way/23735099). ${DESTINATION_OSM_VALIDATION_NOTE_EN}`,
    aliases: [
      'Zaragoza-Delicias Station',
      'Delicias Station',
      'Zaragoza-Delicias',
      'Delicias train station',
      'Delicias bus station',
    ],
  },
  'campus-san-francisco': {
    name: 'San Francisco Campus (University of Zaragoza)',
    categoryLabel: 'University',
    description:
      'University of Zaragoza campus in the Universidad district. A cluster of faculties, halls of residence and facilities that concentrates daily trips between classes, the library and public transport.',
    sourceNote: `San Francisco Campus - University of Zaragoza (OSM relation 6158346, https://www.openstreetmap.org/relation/6158346). ${DESTINATION_OSM_VALIDATION_NOTE_EN}`,
    aliases: [
      'San Francisco Campus',
      'University of Zaragoza',
      'Unizar',
      'San Francisco Campus faculties',
      'University of Zaragoza faculties',
    ],
  },
  'hospital-miguel-servet': {
    name: 'Miguel Servet University Hospital',
    categoryLabel: 'Healthcare',
    description:
      'Reference hospital in the Universidad district. A workplace and visitor destination with steady demand throughout the day, next to Paseo de Isabel la Católica.',
    sourceNote: `Miguel Servet University Hospital (OSM way 24582484, https://www.openstreetmap.org/way/24582484). ${DESTINATION_OSM_VALIDATION_NOTE_EN}`,
    aliases: [
      'Miguel Servet University Hospital',
      'Miguel Servet Hospital',
      'Miguel Servet',
      'Servet University Hospital',
    ],
  },
  'plaza-del-pilar': {
    name: 'Plaza del Pilar',
    categoryLabel: 'Tourism and old town',
    description:
      'Central square of the Casco Histórico next to the Basílica de Nuestra Señora del Pilar. One of the most visited spots in Zaragoza and a landmark for exploring the city centre by bike.',
    sourceNote: `Plaza de Nuestra Señora del Pilar (OSM relation 1352308, https://www.openstreetmap.org/relation/1352308). ${DESTINATION_OSM_VALIDATION_NOTE_EN}`,
    aliases: [
      'Plaza del Pilar',
      'Pilar Square',
      'Pilar Basilica',
      'Basilica del Pilar',
      'El Pilar',
      'Pilar',
    ],
  },
  'parque-grande': {
    name: 'Parque Grande José Antonio Labordeta',
    categoryLabel: 'Park',
    description:
      'Large urban park in the Universidad district, with paths, viewpoints and sports facilities. An outdoor leisure destination with several entrances around its perimeter.',
    sourceNote: `Parque Grande José Antonio Labordeta (OSM way 42365048, https://www.openstreetmap.org/way/42365048). ${DESTINATION_OSM_VALIDATION_NOTE_EN}`,
    aliases: [
      'Parque Grande José Antonio Labordeta',
      'Parque Grande',
      'Labordeta Park',
      'José Antonio Labordeta Park',
      'Parque Labordeta',
      'Labordeta',
    ],
  },
};

/**
 * Returns a localized copy of a destination. Spanish returns the original
 * object untouched; English merges the editorial translation while keeping
 * slug, coordinates, radius, publication flags and district data as data.
 */
export function localizeDestination(
  destination: Destination,
  locale: Locale = DEFAULT_LOCALE,
): Destination {
  if (locale === DEFAULT_LOCALE) {
    return destination;
  }
  const editorial = DESTINATION_ENGLISH_EDITORIAL[destination.slug];
  if (!editorial) {
    return destination;
  }
  const aliases = Array.from(new Set([...editorial.aliases, ...destination.aliases]));
  return {
    ...destination,
    name: editorial.name,
    categoryLabel: editorial.categoryLabel,
    description: editorial.description,
    sourceNote: editorial.sourceNote,
    aliases,
  };
}

export function localizeDestinations(
  destinations: readonly Destination[],
  locale: Locale = DEFAULT_LOCALE,
): Destination[] {
  return destinations.map((destination) => localizeDestination(destination, locale));
}
