/**
 * Modelo puro del planificador: puntos de origen/destino, catálogo de destinos
 * de la ciudad, sugerencias de estaciones/destinos y estado de frescura de la
 * disponibilidad. Sin React, sin red y sin DOM.
 */
import type { StationSnapshot } from '@/lib/api-types';
import type { DataState } from '@/lib/data-state';
import {
  isValidDestinationSlug,
  listLocalizedDestinations,
  type Destination,
} from '@/lib/destinations';
import { isGrowthCity } from '@/lib/growth-city';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';

export const PLANNER_SUGGESTION_MIN_LENGTH = 2;
export const PLANNER_SUGGESTIONS_LIMIT = 8;
export const PLANNER_ALTERNATIVES_LIMIT = 3;
/**
 * Mismo umbral que las fichas de destino: si la muestra más reciente supera
 * este margen, la disponibilidad se presenta como desactualizada, nunca como
 * «ahora».
 */
export const PLANNER_DATA_STALE_AFTER_MS = 10 * 60_000;

export type PlannerEndpointKind = 'address' | 'station' | 'destination' | 'location';

export type PlannerEndpoint = {
  kind: PlannerEndpointKind;
  label: string;
  lat: number;
  lon: number;
  stationId?: string;
  destinationSlug?: string;
};

export type PlannerField = {
  text: string;
  point: PlannerEndpoint | null;
};

export type PlannerFields = {
  origin: PlannerField;
  destination: PlannerField;
  originUsesLocation: boolean;
};

export type PlannerSuggestion =
  | { kind: 'station'; station: StationSnapshot; score: number }
  | { kind: 'destination'; destination: Destination; score: number };

export type PlannerRequestErrorCode =
  | 'geolocation_denied'
  | 'geolocation_unsupported'
  | 'geolocation_unavailable'
  | 'origin_not_found'
  | 'destination_not_found'
  | 'geocode_network'
  | 'stations_network';

export class PlannerRequestError extends Error {
  readonly code: PlannerRequestErrorCode;

  constructor(code: PlannerRequestErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PlannerRequestError';
    this.code = code;
  }
}

export function isValidPlannerCoordinate(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

export function normalizePlannerText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Destinos publicados de la ciudad actual; fuera de la ciudad growth es []. */
export function getPlannerDestinations(locale: Locale = DEFAULT_LOCALE): Destination[] {
  if (!isGrowthCity()) {
    return [];
  }
  return listLocalizedDestinations(locale);
}

/**
 * Valida `?destino=slug` contra el catálogo publicado de la ciudad. Solo acepta
 * el slug canónico exacto que llega desde la ficha; no resuelve alias ni texto
 * libre para no precargar destinos ambiguos.
 */
export function resolvePlannerDestinationSlug(
  rawSlug: string | null | undefined,
  destinations: readonly Destination[],
): Destination | null {
  if (typeof rawSlug !== 'string') {
    return null;
  }
  const slug = rawSlug.trim();
  if (!isValidDestinationSlug(slug)) {
    return null;
  }
  return (
    destinations.find(
      (destination) => destination.published !== false && destination.slug === slug,
    ) ?? null
  );
}

export function plannerEndpointFromStation(station: StationSnapshot): PlannerEndpoint | null {
  if (!isValidPlannerCoordinate(station.lat, station.lon)) {
    return null;
  }
  return {
    kind: 'station',
    label: station.name,
    lat: station.lat,
    lon: station.lon,
    stationId: station.id,
  };
}

export function plannerEndpointFromDestination(destination: Destination): PlannerEndpoint | null {
  if (!isValidPlannerCoordinate(destination.lat, destination.lon)) {
    return null;
  }
  return {
    kind: 'destination',
    label: destination.name,
    lat: destination.lat,
    lon: destination.lon,
    destinationSlug: destination.slug,
  };
}

function matchScore(haystack: string, normalizedQuery: string): number | null {
  if (!haystack || !normalizedQuery) {
    return null;
  }
  if (haystack === normalizedQuery) {
    return 0;
  }
  if (haystack.startsWith(normalizedQuery)) {
    return 1;
  }
  const words = haystack.split(' ');
  if (words.some((word) => word.startsWith(normalizedQuery))) {
    return 2;
  }
  if (haystack.includes(normalizedQuery)) {
    return 3;
  }
  return null;
}

function stationSearchScore(station: StationSnapshot, query: string, normalizedQuery: string): number | null {
  const nameScore = matchScore(normalizePlannerText(station.name), normalizedQuery);
  const idScore =
    station.id.toLowerCase() === query.toLowerCase()
      ? 0
      : station.id.toLowerCase().startsWith(query.toLowerCase())
        ? 2
        : null;
  if (nameScore === null) {
    return idScore;
  }
  if (idScore === null) {
    return nameScore;
  }
  return Math.min(nameScore, idScore);
}

function destinationSearchScore(
  destination: Destination,
  normalizedQuery: string,
): number | null {
  const candidates = [
    destination.name,
    destination.slug,
    destination.categoryLabel,
    destination.districtName ?? '',
    ...destination.aliases,
  ]
    .map(normalizePlannerText)
    .filter(Boolean);

  let best: number | null = null;
  for (const candidate of candidates) {
    const score = matchScore(candidate, normalizedQuery);
    if (score !== null && (best === null || score < best)) {
      best = score;
    }
  }
  return best;
}

/**
 * Sugerencias locales combinadas: estaciones reales de la red y destinos del
 * catálogo de la ciudad. No llama a geocodificación externa mientras se escribe.
 */
export function searchPlannerSuggestions(
  query: string,
  stations: readonly StationSnapshot[],
  destinations: readonly Destination[],
  options: { limit?: number } = {},
): PlannerSuggestion[] {
  const trimmed = query.trim();
  const normalizedQuery = normalizePlannerText(trimmed);
  if (trimmed.length < PLANNER_SUGGESTION_MIN_LENGTH || !normalizedQuery) {
    return [];
  }

  const limit =
    options.limit !== undefined && Number.isFinite(options.limit)
      ? Math.max(0, Math.floor(options.limit))
      : PLANNER_SUGGESTIONS_LIMIT;
  if (limit === 0) {
    return [];
  }

  const stationSuggestions: PlannerSuggestion[] = [];
  for (const station of stations) {
    if (!isValidPlannerCoordinate(station.lat, station.lon)) {
      continue;
    }
    const score = stationSearchScore(station, trimmed, normalizedQuery);
    if (score !== null) {
      stationSuggestions.push({ kind: 'station', station, score });
    }
  }

  const destinationSuggestions: PlannerSuggestion[] = [];
  for (const destination of destinations) {
    if (destination.published === false) {
      continue;
    }
    const score = destinationSearchScore(destination, normalizedQuery);
    if (score !== null) {
      destinationSuggestions.push({ kind: 'destination', destination, score });
    }
  }

  return [...stationSuggestions, ...destinationSuggestions]
    .sort((left, right) => {
      if (left.score !== right.score) {
        return left.score - right.score;
      }
      const leftLabel =
        left.kind === 'station' ? left.station.name : left.destination.name;
      const rightLabel =
        right.kind === 'station' ? right.station.name : right.destination.name;
      return (
        leftLabel.localeCompare(rightLabel, 'es') ||
        (left.kind === 'station' ? left.station.id : left.destination.slug).localeCompare(
          right.kind === 'station' ? right.station.id : right.destination.slug,
          'es',
        )
      );
    })
    .slice(0, limit);
}

/**
 * Resuelve un texto escrito a mano contra estaciones o destinos del catálogo
 * antes de acudir a la geocodificación. Solo devuelve coincidencias exactas o
 * inequívocas.
 */
export function matchPlannerEndpointText(
  query: string,
  stations: readonly StationSnapshot[],
  destinations: readonly Destination[],
): PlannerEndpoint | null {
  const trimmed = query.trim();
  const normalizedQuery = normalizePlannerText(trimmed);
  if (!trimmed || !normalizedQuery) {
    return null;
  }

  const exactStation = stations.find((station) => {
    if (!isValidPlannerCoordinate(station.lat, station.lon)) {
      return false;
    }
    return (
      station.id.toLowerCase() === trimmed.toLowerCase() ||
      normalizePlannerText(station.name) === normalizedQuery
    );
  });
  if (exactStation) {
    return plannerEndpointFromStation(exactStation);
  }

  const exactDestination = destinations.find((destination) => {
    if (destination.published === false) {
      return false;
    }
    const names = [destination.name, destination.slug, ...destination.aliases].map(
      normalizePlannerText,
    );
    return names.includes(normalizedQuery);
  });
  if (exactDestination) {
    return plannerEndpointFromDestination(exactDestination);
  }

  const stationMatches = stations.filter((station) => {
    if (!isValidPlannerCoordinate(station.lat, station.lon)) {
      return false;
    }
    return normalizePlannerText(station.name).includes(normalizedQuery);
  });
  const destinationMatches = destinations.filter((destination) => {
    if (destination.published === false) {
      return false;
    }
    const names = [destination.name, destination.slug, ...destination.aliases].map(
      normalizePlannerText,
    );
    return names.some((name) => name.includes(normalizedQuery));
  });
  if (stationMatches.length === 1 && destinationMatches.length === 0) {
    return plannerEndpointFromStation(stationMatches[0]);
  }
  if (destinationMatches.length === 1 && stationMatches.length === 0) {
    return plannerEndpointFromDestination(destinationMatches[0]);
  }

  return null;
}

/**
 * Intercambia origen y destino conservando los puntos ya resueltos. Si el
 * origen era la ubicación actual, pasa al destino como punto conocido y se
 * desactiva el modo ubicación para que el origen sea el destino anterior.
 */
export function swapPlannerFields(
  fields: PlannerFields,
  options: {
    currentLocation?: PlannerEndpoint | null;
    locationLabel?: string;
  } = {},
): PlannerFields {
  if (!fields.originUsesLocation) {
    return {
      origin: fields.destination,
      destination: fields.origin,
      originUsesLocation: false,
    };
  }

  const location = options.currentLocation ?? null;
  return {
    origin: fields.destination,
    destination: location
      ? { text: location.label, point: location }
      : { text: options.locationLabel ?? '', point: null },
    originUsesLocation: false,
  };
}

export function getLatestPlannerRecordedAt(
  stations: readonly Pick<StationSnapshot, 'recordedAt'>[],
): string | null {
  let latestTime = Number.NEGATIVE_INFINITY;
  let latestIso: string | null = null;

  for (const station of stations) {
    if (!station.recordedAt) {
      continue;
    }
    const time = Date.parse(station.recordedAt);
    if (Number.isFinite(time) && time > latestTime) {
      latestTime = time;
      latestIso = station.recordedAt;
    }
  }

  return latestIso;
}

/**
 * Estado de la muestra de estaciones usada para planificar. Nunca convierte la
 * ausencia de datos en disponibilidad cero.
 */
export function resolvePlannerAvailabilityState(
  stations: readonly Pick<StationSnapshot, 'recordedAt'>[],
  nowMs: number = Date.now(),
): DataState {
  if (stations.length === 0) {
    return 'empty';
  }
  const latest = getLatestPlannerRecordedAt(stations);
  if (!latest) {
    return 'stale';
  }
  const time = Date.parse(latest);
  if (!Number.isFinite(time)) {
    return 'stale';
  }
  if (time > nowMs + 5 * 60_000) {
    return 'stale';
  }
  return nowMs - time <= PLANNER_DATA_STALE_AFTER_MS ? 'ok' : 'stale';
}
