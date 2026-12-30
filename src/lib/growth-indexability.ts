import {
  CITY_EVENT_CATEGORY_LABELS,
  isCityEventDateKey,
  isCityEventIndexable,
  type CityEvent,
} from '@/lib/city-events';
import { listDestinations, type Destination } from '@/lib/destinations';
import { isGrowthCity } from '@/lib/growth-city';

/**
 * Criterios compartidos de indexación editorial para destinos y eventos.
 *
 * La decisión se toma solo con contenido propio y verificable del catálogo:
 * identidad, texto, ubicación/fechas, fuente y estado de publicación. No usa
 * disponibilidad en vivo, estaciones cercanas, perfiles horarios, históricos
 * ni el análisis comparativo de un evento (que exigiría consultas históricas
 * por URL). Los estados vacíos de esas capas se explican en la propia ficha y
 * no convierten una página editorialmente completa en no indexable.
 */

export const GROWTH_INDEXABILITY_CRITERIA = {
  destination: {
    minNameLength: 3,
    minDescriptionLength: 80,
    minCategoryLabelLength: 3,
    minSourceNoteLength: 30,
  },
  cityEvent: {
    minTitleLength: 3,
    minSummaryLength: 12,
    minDescriptionLength: 30,
    minSourceLabelLength: 3,
  },
} as const;

function trimmedLength(value: unknown): number {
  return typeof value === 'string' ? value.trim().length : 0;
}

function isValidHttpUrl(value: unknown): boolean {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return false;
  }
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function hasValidDestinationCoordinates(destination: Destination): boolean {
  return (
    Number.isFinite(destination.lat) &&
    Number.isFinite(destination.lon) &&
    destination.lat >= -90 &&
    destination.lat <= 90 &&
    destination.lon >= -180 &&
    destination.lon <= 180
  );
}

export function hasSufficientDestinationEditorialContent(
  destination: Destination | null | undefined,
): boolean {
  if (!destination) {
    return false;
  }
  const criteria = GROWTH_INDEXABILITY_CRITERIA.destination;
  return (
    trimmedLength(destination.slug) > 0 &&
    trimmedLength(destination.name) >= criteria.minNameLength &&
    trimmedLength(destination.description) >= criteria.minDescriptionLength &&
    trimmedLength(destination.categoryLabel) >= criteria.minCategoryLabelLength &&
    trimmedLength(destination.sourceNote) >= criteria.minSourceNoteLength &&
    hasValidDestinationCoordinates(destination) &&
    Number.isFinite(destination.searchRadius) &&
    destination.searchRadius > 0
  );
}

/** Un destino solo es indexable en la ciudad de crecimiento y si está publicado. */
export function isDestinationIndexable(
  destination: Destination | null | undefined,
): boolean {
  return Boolean(
    isGrowthCity() &&
      destination &&
      destination.published &&
      hasSufficientDestinationEditorialContent(destination),
  );
}

export function getIndexableDestinations(
  destinations: readonly Destination[] = listDestinations(),
): Destination[] {
  return destinations.filter((destination) => isDestinationIndexable(destination));
}

export function isDestinationsHubIndexable(
  destinations: readonly Destination[] | null | undefined = listDestinations(),
): boolean {
  if (!isGrowthCity() || !destinations) {
    return false;
  }
  return destinations.some((destination) => isDestinationIndexable(destination));
}

export function hasSufficientCityEventEditorialContent(
  event: CityEvent | null | undefined,
): boolean {
  if (!event) {
    return false;
  }
  const criteria = GROWTH_INDEXABILITY_CRITERIA.cityEvent;
  return (
    trimmedLength(event.id) > 0 &&
    trimmedLength(event.slug) > 0 &&
    trimmedLength(event.title) >= criteria.minTitleLength &&
    trimmedLength(event.summary) >= criteria.minSummaryLength &&
    trimmedLength(event.description) >= criteria.minDescriptionLength &&
    Boolean(CITY_EVENT_CATEGORY_LABELS[event.category]) &&
    isCityEventDateKey(event.from) &&
    isCityEventDateKey(event.to) &&
    event.from <= event.to &&
    trimmedLength(event.source?.label) >= criteria.minSourceLabelLength &&
    isValidHttpUrl(event.source?.url) &&
    event.sourceVerifiedAt !== null &&
    isCityEventDateKey(event.sourceVerifiedAt)
  );
}

/**
 * Reutiliza `isCityEventIndexable` (solo eventos finalizados y verificados)
 * y añade la suficiencia editorial. Las fechas futuras y las entradas
 * pendientes quedan fuera aunque el resto de campos sea completo.
 */
export function isCityEventPubliclyIndexable(
  event: CityEvent | null | undefined,
): boolean {
  return Boolean(
    isGrowthCity() &&
      isCityEventIndexable(event) &&
      hasSufficientCityEventEditorialContent(event),
  );
}

export function getIndexableCityEvents(
  events: readonly CityEvent[] | null | undefined = [],
): CityEvent[] {
  return (events ?? []).filter((event) => isCityEventPubliclyIndexable(event));
}

export function getIndexableCityEventYears(
  events: readonly CityEvent[] | null | undefined = [],
): number[] {
  if (!isGrowthCity()) {
    return [];
  }
  return Array.from(
    new Set(getIndexableCityEvents(events).map((event) => event.year)),
  ).sort((left, right) => left - right);
}

export function isCityEventYearIndexable(
  year: number | string | null | undefined,
  events: readonly CityEvent[] | null | undefined,
): boolean {
  if (!isGrowthCity()) {
    return false;
  }
  const parsedYear =
    typeof year === 'number' ? year : Number.parseInt(String(year ?? ''), 10);
  if (!Number.isInteger(parsedYear)) {
    return false;
  }
  return getIndexableCityEvents(events).some((event) => event.year === parsedYear);
}

export function isCityEventsHubIndexable(
  events: readonly CityEvent[] | null | undefined,
  options: { hasCalendar?: boolean } = {},
): boolean {
  if (!isGrowthCity() || options.hasCalendar === false) {
    return false;
  }
  return getIndexableCityEvents(events).length > 0;
}
