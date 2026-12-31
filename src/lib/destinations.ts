import type { StationSnapshot } from '@/lib/api-types';
import type { DataState } from '@/lib/data-state';
import { formatHourRange, formatInteger } from '@/lib/format';
import { isGrowthCity } from '@/lib/growth-city';
import { appRoutes } from '@/lib/routes';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  createDestinationTranslator,
  formatDestinationDateTimeLabel,
} from '@/lib/i18n/destinations';
import {
  localizeDestination,
  localizeDestinations,
} from '@/lib/i18n/destinations-editorial';

export type DestinationCategory =
  | 'transporte'
  | 'universidad'
  | 'sanidad'
  | 'turismo'
  | 'parque';

export type DestinationPoint = {
  lat: number;
  lon: number;
};

export type Destination = {
  slug: string;
  name: string;
  category: DestinationCategory;
  categoryLabel: string;
  aliases: readonly string[];
  description: string;
  lat: number;
  lon: number;
  /** Radio máximo en metros para considerar estaciones cercanas. */
  searchRadius: number;
  published: boolean;
  /** Barrio de Zaragoza en el que se encuentra el destino, si se conoce. */
  districtName: string | null;
  districtSlug: string | null;
  /** Fuente y estado de verificación de las coordenadas del destino. */
  sourceNote: string;
};

export const DESTINATION_VALIDATION_DATE = '2026-12-30';

/**
 * Nota reutilizable de verificación documental (no sustituye la comprobación
 * sobre el terreno). Se prefija en cada `sourceNote` con el objeto OSM y su ID.
 */
export const DESTINATION_OSM_VALIDATION_NOTE_ES =
  'Coordenadas y objeto verificados documentalmente contra OpenStreetMap (Nominatim lookup) el 2026-12-30 y contrastados con el GBFS oficial de Zaragoza; distancias en línea recta. Estado: verificado documentalmente, pendiente de comprobación sobre el terreno (sin visita física).';

export const DESTINATIONS: readonly Destination[] = [
  {
    slug: 'estacion-delicias',
    name: 'Estación Zaragoza-Delicias',
    category: 'transporte',
    categoryLabel: 'Transporte',
    aliases: [
      'Estación Delicias',
      'Delicias',
      'Zaragoza-Delicias',
      'Estación de tren Delicias',
      'Estación de autobuses Delicias',
    ],
    description:
      'Intercambiador ferroviario y de autobuses de Zaragoza, en el barrio de La Almozara. Punto de llegada y salida habitual para combinar el tren o el bus con la bici pública.',
    lat: 41.6587586,
    lon: -0.9113239,
    searchRadius: 650,
    published: true,
    districtName: 'La Almozara',
    districtSlug: 'la-almozara',
    sourceNote: `Estación Zaragoza-Delicias (OSM way 23735099, https://www.openstreetmap.org/way/23735099). ${DESTINATION_OSM_VALIDATION_NOTE_ES}`,
  },
  {
    slug: 'campus-san-francisco',
    name: 'Campus San Francisco (Universidad de Zaragoza)',
    category: 'universidad',
    categoryLabel: 'Universidad',
    aliases: [
      'Campus San Francisco',
      'Universidad de Zaragoza',
      'Unizar',
      'Campus Plaza San Francisco',
      'Facultades Universidad de Zaragoza',
    ],
    description:
      'Campus universitario de la Universidad de Zaragoza en el barrio de Universidad. Zona de facultades, residencias y equipamientos que concentra desplazamientos diarios entre clase, biblioteca y transporte público.',
    lat: 41.6421614,
    lon: -0.9002304,
    searchRadius: 750,
    published: true,
    districtName: 'Universidad',
    districtSlug: 'universidad',
    sourceNote: `Campus San Francisco - Universidad de Zaragoza (OSM relation 6158346, https://www.openstreetmap.org/relation/6158346). ${DESTINATION_OSM_VALIDATION_NOTE_ES}`,
  },
  {
    slug: 'hospital-miguel-servet',
    name: 'Hospital Universitario Miguel Servet',
    category: 'sanidad',
    categoryLabel: 'Sanidad',
    aliases: [
      'Hospital Miguel Servet',
      'Miguel Servet',
      'Hospital Universitario Miguel Servet',
      'Servet',
    ],
    description:
      'Hospital de referencia en el barrio de Universidad. Centro de trabajo y de visitas con demanda sostenida a lo largo del día, junto al Paseo de Isabel la Católica.',
    lat: 41.6345573,
    lon: -0.899798,
    searchRadius: 650,
    published: true,
    districtName: 'Universidad',
    districtSlug: 'universidad',
    sourceNote: `Miguel Servet University Hospital (OSM way 24582484, https://www.openstreetmap.org/way/24582484). ${DESTINATION_OSM_VALIDATION_NOTE_ES}`,
  },
  {
    slug: 'plaza-del-pilar',
    name: 'Plaza del Pilar',
    category: 'turismo',
    categoryLabel: 'Turismo y casco urbano',
    aliases: [
      'Plaza de Nuestra Señora del Pilar',
      'Plaza del Pilar',
      'El Pilar',
      'Basílica del Pilar',
      'Pilar',
    ],
    description:
      'Plaza central del Casco Histórico junto a la Basílica de Nuestra Señora del Pilar. Uno de los puntos más visitados de Zaragoza y una referencia para recorrer el centro en bici.',
    lat: 41.6562964,
    lon: -0.878942,
    searchRadius: 550,
    published: true,
    districtName: 'Casco Histórico',
    districtSlug: 'casco-historico',
    sourceNote: `Plaza de Nuestra Señora del Pilar (OSM relation 1352308, https://www.openstreetmap.org/relation/1352308). ${DESTINATION_OSM_VALIDATION_NOTE_ES}`,
  },
  {
    slug: 'parque-grande',
    name: 'Parque Grande José Antonio Labordeta',
    category: 'parque',
    categoryLabel: 'Parque',
    aliases: [
      'Parque Grande',
      'Parque Grande José Antonio Labordeta',
      'Labordeta',
      'Parque Labordeta',
    ],
    description:
      'Gran parque urbano del barrio de Universidad, con paseos, miradores y equipamientos deportivos. Un destino de ocio al aire libre con varios accesos repartidos por su perímetro.',
    lat: 41.6331968,
    lon: -0.8950924,
    searchRadius: 800,
    published: true,
    districtName: 'Universidad',
    districtSlug: 'universidad',
    sourceNote: `Parque Grande José Antonio Labordeta (OSM way 42365048, https://www.openstreetmap.org/way/42365048). ${DESTINATION_OSM_VALIDATION_NOTE_ES}`,
  },
];

/** Ruta pública del índice de destinos. Se mantiene aquí para no tocar `routes.ts`. */
export function destinationsPath(): string {
  return '/destinos';
}

/** Ruta pública de un destino concreto, con el slug codificado como segmento. */
export function destinationPath(slug: string): string {
  return `/destinos/${encodeURIComponent(slug)}`;
}

/** Enlace al planificador con el destino preseleccionado (`?destino=slug`). */
export function destinationPlannerPath(slug: string): string {
  return `${appRoutes.planner()}?destino=${encodeURIComponent(slug)}`;
}

export const DESTINATION_SLUG_MAX_LENGTH = 96;
const DESTINATION_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const DESTINATION_ROUTE_INPUT_PATTERN =
  /^[\p{L}\p{M}\p{N}](?:[\p{L}\p{M}\p{N}\s_-]*[\p{L}\p{M}\p{N}])?$/u;
const DESTINATION_ROUTE_INPUT_MAX_LENGTH = 160;

/** Formato estricto de slug canónico (minúsculas, números y guiones simples). */
export function isValidDestinationSlug(value: string): boolean {
  return (
    value.length > 0 &&
    value.length <= DESTINATION_SLUG_MAX_LENGTH &&
    DESTINATION_SLUG_PATTERN.test(value)
  );
}

/**
 * Resuelve el slug de una URL de detalle aceptando mayúsculas, tildes o
 * separadores humanos, pero solo si la entrada no contiene caracteres de ruta
 * ni control. El llamador debe emitir un 308 si el resultado no coincide ya con
 * el slug canónico.
 */
export function resolveDestinationSlug(
  value: string | null | undefined,
): Destination | null {
  if (!value || value.length > DESTINATION_ROUTE_INPUT_MAX_LENGTH) {
    return null;
  }
  let decoded = value;
  if (value.includes('%')) {
    try {
      decoded = decodeURIComponent(value);
    } catch {
      return null;
    }
  }
  if (decoded.length > DESTINATION_ROUTE_INPUT_MAX_LENGTH) {
    return null;
  }
  if (!DESTINATION_ROUTE_INPUT_PATTERN.test(decoded)) {
    return null;
  }
  const normalized = normalizeDestinationSlug(decoded);
  if (!isValidDestinationSlug(normalized)) {
    return null;
  }
  return findDestinationBySlug(normalized);
}

export function normalizeDestinationText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeDestinationSlug(value: string): string {
  return normalizeDestinationText(value).replace(/\s+/g, '-');
}

export function listDestinations(options: { includeUnpublished?: boolean } = {}): Destination[] {
  if (!isGrowthCity()) {
    return [];
  }

  return DESTINATIONS.filter((destination) => options.includeUnpublished || destination.published);
}

/** Destinos publicados con los campos editoriales en el idioma indicado. */
export function listLocalizedDestinations(
  locale: Locale = DEFAULT_LOCALE,
  options: { includeUnpublished?: boolean } = {},
): Destination[] {
  return localizeDestinations(listDestinations(options), locale);
}

export function findDestinationBySlug(
  slug: string | null | undefined,
  options: { includeUnpublished?: boolean } = {},
): Destination | null {
  if (!slug) {
    return null;
  }

  const normalizedSlug = normalizeDestinationSlug(slug);
  if (!normalizedSlug) {
    return null;
  }

  return (
    listDestinations(options).find(
      (destination) => normalizeDestinationSlug(destination.slug) === normalizedSlug,
    ) ?? null
  );
}

/** Resuelve un texto libre (nombre, alias o slug) a un destino publicado. */
export function findDestinationByAlias(
  query: string | null | undefined,
  options: { includeUnpublished?: boolean } = {},
): Destination | null {
  if (!query) {
    return null;
  }

  const normalizedQuery = normalizeDestinationText(query);
  if (!normalizedQuery) {
    return null;
  }

  const destinations = listDestinations(options);
  const exactSlug = destinations.find(
    (destination) => normalizeDestinationSlug(destination.slug) === normalizeDestinationSlug(query),
  );
  if (exactSlug) {
    return exactSlug;
  }

  const exactName = destinations.find(
    (destination) =>
      normalizeDestinationText(destination.name) === normalizedQuery ||
      destination.aliases.some((alias) => normalizeDestinationText(alias) === normalizedQuery),
  );
  if (exactName) {
    return exactName;
  }

  return (
    destinations.find((destination) => {
      if (normalizeDestinationText(destination.name).includes(normalizedQuery)) {
        return true;
      }

      return destination.aliases.some((alias) =>
        normalizeDestinationText(alias).includes(normalizedQuery),
      );
    }) ?? null
  );
}

export function haversineDistanceMeters(from: DestinationPoint, to: DestinationPoint): number {
  const earthRadiusMeters = 6_371_000;
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const deltaLatitude = toRadians(to.lat - from.lat);
  const deltaLongitude = toRadians(to.lon - from.lon);
  const fromLatitude = toRadians(from.lat);
  const toLatitude = toRadians(to.lat);
  const haversineA =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(fromLatitude) * Math.cos(toLatitude) * Math.sin(deltaLongitude / 2) ** 2;
  const haversineC = 2 * Math.atan2(Math.sqrt(haversineA), Math.sqrt(1 - haversineA));

  return earthRadiusMeters * haversineC;
}

export type NearbyStation = StationSnapshot & {
  distanceMeters: number;
};

/**
 * Mismo umbral de 10 minutos que la etiqueta de frescura de la interfaz
 * (`freshness.ts`, `DISCONNECTED_AFTER_MINUTES`) y las métricas de frescura
 * (`metrics.ts`, `FRESH_DATA_MAX_AGE_MS`). No se inventa un umbral nuevo.
 */
export const DESTINATION_DATA_STALE_AFTER_MS = 10 * 60_000;

export function isDestinationRecordedAtFresh(
  recordedAt: string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!recordedAt) {
    return false;
  }

  const recordedTime = Date.parse(recordedAt);
  if (!Number.isFinite(recordedTime)) {
    return false;
  }

  return recordedTime <= nowMs && nowMs - recordedTime <= DESTINATION_DATA_STALE_AFTER_MS;
}

export function isDestinationDataStateCurrent(
  dataState: DataState | null | undefined,
): boolean {
  return dataState === 'ok' || dataState === 'partial';
}

export function resolveDestinationDataState(input: {
  nearbyStations?: readonly Pick<StationSnapshot, 'recordedAt'>[];
  responseState?: DataState | null;
  recordedAt?: string | null;
  hasStations?: boolean;
  nowMs?: number;
}): DataState {
  const {
    responseState,
    recordedAt = null,
    hasStations = Boolean(recordedAt),
    nowMs = Date.now(),
  } = input;

  if (
    responseState === 'error' ||
    responseState === 'loading' ||
    responseState === 'no_coverage'
  ) {
    return responseState;
  }

  if (responseState === 'stale') {
    return 'stale';
  }

  if (responseState === 'empty') {
    return 'empty';
  }

  // El total incluye todas las estaciones: una muestra reciente no valida las demás.
  if (input.nearbyStations?.some(s => !isDestinationRecordedAtFresh(s.recordedAt, nowMs)) ||
      (hasStations && !isDestinationRecordedAtFresh(recordedAt, nowMs))) {
    return 'stale';
  }

  if (responseState === 'partial') {
    return 'partial';
  }

  if (responseState === 'ok') {
    return 'ok';
  }

  return hasStations ? 'ok' : 'empty';
}

function hasFiniteCoordinates(station: Pick<StationSnapshot, 'lat' | 'lon'>): boolean {
  return Number.isFinite(station.lat) && Number.isFinite(station.lon);
}

export function getStationsWithinRadius(
  stations: readonly StationSnapshot[],
  origin: DestinationPoint,
  radiusMeters: number,
): NearbyStation[] {
  if (Number.isNaN(radiusMeters) || radiusMeters < 0) {
    return [];
  }

  return stations
    .filter(hasFiniteCoordinates)
    .map((station) => ({
      ...station,
      distanceMeters: haversineDistanceMeters(origin, station),
    }))
    .filter((station) => station.distanceMeters <= radiusMeters)
    .sort(
      (left, right) =>
        left.distanceMeters - right.distanceMeters ||
        left.name.localeCompare(right.name, 'es') ||
        left.id.localeCompare(right.id, 'es'),
    );
}

export function selectNearbyStations(
  destination: Destination,
  stations: readonly StationSnapshot[],
): NearbyStation[] {
  if (!destination.published) {
    return [];
  }

  return getStationsWithinRadius(stations, destination, destination.searchRadius);
}

export function findNearestStation(
  stations: readonly StationSnapshot[],
  origin: DestinationPoint,
): NearbyStation | null {
  const nearest = getStationsWithinRadius(stations, origin, Number.POSITIVE_INFINITY)[0];
  return nearest ?? null;
}

export function selectAlternativeStations(
  nearbyStations: readonly NearbyStation[],
  options: { excludeStationId?: string | null; limit?: number } = {},
): NearbyStation[] {
  const limit =
    options.limit === undefined
      ? 3
      : Number.isFinite(options.limit)
        ? Math.max(0, Math.floor(options.limit))
        : 0;

  if (limit === 0) {
    return [];
  }

  return [...nearbyStations]
    .sort(
      (left, right) =>
        left.distanceMeters - right.distanceMeters ||
        left.name.localeCompare(right.name, 'es') ||
        left.id.localeCompare(right.id, 'es'),
    )
    .filter((station) => station.id !== options.excludeStationId)
    .slice(0, limit);
}

export type DestinationStationRanking = {
  best: NearbyStation | null;
  alternatives: NearbyStation[];
  /** `false` si ninguna estación dentro del radio tiene la disponibilidad pedida. */
  hasBestWithAvailability: boolean;
};

function stationNeedValue(
  station: Pick<NearbyStation, 'bikesAvailable' | 'anchorsFree'>,
  mode: DestinationTravelMode,
): number | null {
  return mode === 'depart'
    ? toKnownNonNegativeNumber(station.bikesAvailable)
    : toKnownNonNegativeNumber(station.anchorsFree);
}

function stationSatisfiesMode(
  station: Pick<NearbyStation, 'bikesAvailable' | 'anchorsFree'>,
  mode: DestinationTravelMode,
): boolean {
  const value = stationNeedValue(station, mode);
  return value !== null && value > 0;
}

/**
 * Ordena estaciones reales cerca del destino según el modo elegido:
 * - `arrive` (llegar): prioriza huecos libres para dejar la bici.
 * - `depart` (salir): prioriza bicis disponibles para cogerla.
 *
 * La mejor opción es la estación más cercana que cumple la necesidad actual;
 * las alternativas son el resto de estaciones reales del radio. Si ninguna
 * cumple, se devuelve la más cercana como referencia con el aviso explícito.
 */
export function rankDestinationStationsForMode(
  stations: readonly NearbyStation[],
  mode: DestinationTravelMode,
  options: { alternativesLimit?: number } = {},
): DestinationStationRanking {
  const alternativesLimit =
    options.alternativesLimit === undefined
      ? 3
      : Number.isFinite(options.alternativesLimit)
        ? Math.max(0, Math.floor(options.alternativesLimit))
        : 0;

  const sorted = [...stations].sort((left, right) => {
    const leftEligible = stationSatisfiesMode(left, mode) ? 0 : 1;
    const rightEligible = stationSatisfiesMode(right, mode) ? 0 : 1;
    if (leftEligible !== rightEligible) {
      return leftEligible - rightEligible;
    }
    return (
      left.distanceMeters - right.distanceMeters ||
      left.name.localeCompare(right.name, 'es') ||
      left.id.localeCompare(right.id, 'es')
    );
  });

  const best = sorted[0] ?? null;
  return {
    best,
    alternatives: sorted.slice(1, 1 + alternativesLimit),
    hasBestWithAvailability: best ? stationSatisfiesMode(best, mode) : false,
  };
}

export type AvailabilitySummary = {
  stationCount: number;
  bikesAvailable: number;
  anchorsFree: number;
  capacity: number;
  stationsWithBikes: number;
  stationsWithAnchors: number;
  stationsWithBoth: number;
  emptyStations: number;
  fullStations: number;
};

function toNonNegativeNumber(value: unknown): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
}

function toKnownNonNegativeNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return null;
  }

  return numeric;
}

export function hasStationAvailabilityData(
  station: Partial<Pick<StationSnapshot, 'bikesAvailable' | 'anchorsFree'>>,
): boolean {
  return (
    toKnownNonNegativeNumber(station.bikesAvailable) !== null ||
    toKnownNonNegativeNumber(station.anchorsFree) !== null
  );
}

export function hasAvailabilityData(
  stations: ReadonlyArray<Partial<Pick<StationSnapshot, 'bikesAvailable' | 'anchorsFree'>>>,
): boolean {
  return stations.some(hasStationAvailabilityData);
}

export function summarizeAvailability(
  stations: ReadonlyArray<
    Pick<StationSnapshot, 'bikesAvailable' | 'anchorsFree' | 'capacity'>
  >,
): AvailabilitySummary {
  const summary: AvailabilitySummary = {
    stationCount: stations.length,
    bikesAvailable: 0,
    anchorsFree: 0,
    capacity: 0,
    stationsWithBikes: 0,
    stationsWithAnchors: 0,
    stationsWithBoth: 0,
    emptyStations: 0,
    fullStations: 0,
  };

  for (const station of stations) {
    const bikes = toKnownNonNegativeNumber(station.bikesAvailable);
    const anchors = toKnownNonNegativeNumber(station.anchorsFree);
    const capacity = toKnownNonNegativeNumber(station.capacity);

    if (bikes !== null) {
      summary.bikesAvailable += bikes;
      if (bikes > 0) {
        summary.stationsWithBikes += 1;
      } else {
        summary.emptyStations += 1;
      }
    }

    if (anchors !== null) {
      summary.anchorsFree += anchors;
      if (anchors > 0) {
        summary.stationsWithAnchors += 1;
      } else {
        summary.fullStations += 1;
      }
    }

    if (capacity !== null) {
      summary.capacity += capacity;
    }

    if (bikes !== null && anchors !== null && bikes > 0 && anchors > 0) {
      summary.stationsWithBoth += 1;
    }
  }

  return summary;
}

/** Alias explícito para el resumen de disponibilidad de un destino. */
export const summarizeDestinationAvailability = summarizeAvailability;

export type DestinationHourlyProfileRow = {
  stationId: string;
  hour: number;
  avgBikes: number;
  avgAnchors: number;
  avgOccupancy: number;
  sampleCount: number;
  emptyShare?: number;
  fullShare?: number;
};

export type DestinationHourlySlot = {
  hour: number;
  avgBikes: number;
  avgAnchors: number;
  avgOccupancy: number;
  emptyShare: number;
  fullShare: number;
  sampleCount: number;
  stationCount: number;
};

export type DestinationBestTimes = {
  state: 'ok' | 'empty';
  hours: DestinationHourlySlot[];
  bestForBikes: DestinationHourlySlot[];
  bestForAnchors: DestinationHourlySlot[];
};

export type DestinationTravelMode = 'arrive' | 'depart';

export type DestinationStationRisk = {
  stationId: string;
  hour: number;
  emptyShare: number | null;
  fullShare: number | null;
  sampleCount: number;
};

export type DestinationRiskLevel = 'low' | 'medium' | 'high';

function normalizeShare(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Clasifica el riesgo histórico (0–1) de una estación a una hora concreta.
 * Devuelve `null` cuando no hay muestra suficiente para afirmar nada.
 */
export function classifyDestinationRisk(
  share: number | null | undefined,
): DestinationRiskLevel | null {
  if (typeof share !== 'number' || !Number.isFinite(share)) {
    return null;
  }
  const normalized = normalizeShare(share);
  if (normalized >= 0.35) return 'high';
  if (normalized >= 0.15) return 'medium';
  return 'low';
}

/**
 * Calcula el riesgo histórico por estación para una hora local concreta a
 * partir de los perfiles horarios agregados. No inventa porcentajes: si una
 * estación no alcanza el mínimo de muestras, se omite.
 */
export function buildDestinationStationRisks(
  profiles: readonly DestinationHourlyProfileRow[],
  stationIds: StationFilter | undefined,
  hour: number,
  options: { minSamples?: number } = {},
): DestinationStationRisk[] {
  const minSamples =
    options.minSamples === undefined
      ? MIN_DESTINATION_HOURLY_SAMPLES
      : Math.max(1, Math.floor(options.minSamples));
  const targetHour = ((Math.trunc(hour) % 24) + 24) % 24;
  const stationFilter = toStationFilterSet(stationIds);

  if (stationFilter && stationFilter.size === 0) {
    return [];
  }

  type Accumulator = {
    samples: number;
    emptyWeighted: number;
    emptyWeight: number;
    fullWeighted: number;
    fullWeight: number;
  };
  const byStation = new Map<string, Accumulator>();

  for (const row of profiles) {
    if (stationFilter && !stationFilter.has(row.stationId)) {
      continue;
    }
    if (
      !Number.isFinite(row.hour) ||
      !Number.isFinite(row.sampleCount) ||
      row.sampleCount <= 0
    ) {
      continue;
    }
    const rowHour = ((Math.trunc(row.hour) % 24) + 24) % 24;
    if (rowHour !== targetHour) {
      continue;
    }

    const weight = row.sampleCount;
    const current = byStation.get(row.stationId) ?? {
      samples: 0,
      emptyWeighted: 0,
      emptyWeight: 0,
      fullWeighted: 0,
      fullWeight: 0,
    };
    current.samples += weight;

    if (typeof row.emptyShare === 'number' && Number.isFinite(row.emptyShare)) {
      current.emptyWeighted += normalizeShare(row.emptyShare) * weight;
      current.emptyWeight += weight;
    }
    if (typeof row.fullShare === 'number' && Number.isFinite(row.fullShare)) {
      current.fullWeighted += normalizeShare(row.fullShare) * weight;
      current.fullWeight += weight;
    }

    byStation.set(row.stationId, current);
  }

  const risks: DestinationStationRisk[] = [];
  for (const [stationId, value] of byStation.entries()) {
    if (value.samples < minSamples) {
      continue;
    }
    const emptyShare =
      value.emptyWeight > 0 ? value.emptyWeighted / value.emptyWeight : null;
    const fullShare =
      value.fullWeight > 0 ? value.fullWeighted / value.fullWeight : null;
    if (emptyShare === null && fullShare === null) {
      continue;
    }
    risks.push({
      stationId,
      hour: targetHour,
      emptyShare,
      fullShare,
      sampleCount: value.samples,
    });
  }

  return risks.sort((left, right) => left.stationId.localeCompare(right.stationId, 'es'));
}

export const MIN_DESTINATION_HOURLY_SAMPLES = 3;

type StationFilter = ReadonlyArray<string> | ReadonlySet<string>;

function toStationFilterSet(stationIds: StationFilter | undefined): Set<string> | null {
  if (stationIds === undefined) {
    return null;
  }

  return new Set(stationIds);
}

export function buildBestTimeSlots(
  profiles: readonly DestinationHourlyProfileRow[],
  stationIds?: StationFilter,
  options: { minSamples?: number; limit?: number } = {},
): DestinationBestTimes {
  const minSamples =
    options.minSamples === undefined
      ? MIN_DESTINATION_HOURLY_SAMPLES
      : Math.max(1, Math.floor(options.minSamples));
  const limit =
    options.limit === undefined ? 3 : Math.max(0, Math.floor(options.limit));
  const stationFilter = toStationFilterSet(stationIds);

  if (stationFilter && stationFilter.size === 0) {
    return { state: 'empty', hours: [], bestForBikes: [], bestForAnchors: [] };
  }

  type Accumulator = {
    samples: number;
    bikes: number;
    anchors: number;
    occupancy: number;
    emptyShare: number;
    fullShare: number;
    stationIds: Set<string>;
  };
  const byHour = new Map<number, Accumulator>();

  for (const row of profiles) {
    if (stationFilter && !stationFilter.has(row.stationId)) {
      continue;
    }
    if (!Number.isFinite(row.hour) || !Number.isFinite(row.sampleCount) || row.sampleCount <= 0) {
      continue;
    }

    const hour = ((Math.trunc(row.hour) % 24) + 24) % 24;
    const samples = row.sampleCount;
    const current = byHour.get(hour) ?? {
      samples: 0,
      bikes: 0,
      anchors: 0,
      occupancy: 0,
      emptyShare: 0,
      fullShare: 0,
      stationIds: new Set<string>(),
    };

    current.samples += samples;
    current.bikes += toNonNegativeNumber(row.avgBikes) * samples;
    current.anchors += toNonNegativeNumber(row.avgAnchors) * samples;
    current.occupancy += toNonNegativeNumber(row.avgOccupancy) * samples;
    current.emptyShare += toNonNegativeNumber(row.emptyShare) * samples;
    current.fullShare += toNonNegativeNumber(row.fullShare) * samples;
    current.stationIds.add(row.stationId);
    byHour.set(hour, current);
  }

  const hours = Array.from(byHour.entries())
    .filter(([, value]) => value.samples >= minSamples)
    .map(([hour, value]) => ({
      hour,
      avgBikes: value.bikes / value.samples,
      avgAnchors: value.anchors / value.samples,
      avgOccupancy: value.occupancy / value.samples,
      emptyShare: value.emptyShare / value.samples,
      fullShare: value.fullShare / value.samples,
      sampleCount: value.samples,
      stationCount: value.stationIds.size,
    }))
    .sort((left, right) => left.hour - right.hour);

  if (hours.length === 0) {
    return { state: 'empty', hours: [], bestForBikes: [], bestForAnchors: [] };
  }

  const bestForBikes = [...hours]
    .sort(
      (left, right) =>
        right.avgBikes - left.avgBikes ||
        right.sampleCount - left.sampleCount ||
        left.hour - right.hour,
    )
    .slice(0, limit);
  const bestForAnchors = [...hours]
    .sort(
      (left, right) =>
        right.avgAnchors - left.avgAnchors ||
        right.sampleCount - left.sampleCount ||
        left.hour - right.hour,
    )
    .slice(0, limit);

  return {
    state: 'ok',
    hours,
    bestForBikes,
    bestForAnchors,
  };
}

export type DestinationDailyDemandRow = {
  stationId: string;
  day: string;
  demandScore: number;
  avgOccupancy: number;
  sampleCount: number;
};

export type DestinationHistorySummary = {
  state: 'ok' | 'empty';
  days: number;
  firstDay: string | null;
  lastDay: string | null;
  stationCount: number;
  totalDemand: number;
  averageDailyDemand: number;
  averageOccupancy: number;
  sampleCount: number;
};

export function summarizeDestinationHistory(
  rows: readonly DestinationDailyDemandRow[],
  stationIds?: StationFilter,
): DestinationHistorySummary {
  const stationFilter = toStationFilterSet(stationIds);
  if (stationFilter && stationFilter.size === 0) {
    return {
      state: 'empty',
      days: 0,
      firstDay: null,
      lastDay: null,
      stationCount: 0,
      totalDemand: 0,
      averageDailyDemand: 0,
      averageOccupancy: 0,
      sampleCount: 0,
    };
  }

  const days = new Set<string>();
  const stations = new Set<string>();
  let totalDemand = 0;
  const demandByDay = new Map<string, number>();
  let occupancyWeighted = 0;
  let sampleCount = 0;

  for (const row of rows) {
    if (stationFilter && !stationFilter.has(row.stationId)) {
      continue;
    }
    if (!row.day || !Number.isFinite(row.sampleCount) || row.sampleCount <= 0) {
      continue;
    }

    days.add(row.day);
    stations.add(row.stationId);
    const demand = toNonNegativeNumber(row.demandScore);
    totalDemand += demand;
    demandByDay.set(row.day, (demandByDay.get(row.day) ?? 0) + demand);
    occupancyWeighted += toNonNegativeNumber(row.avgOccupancy) * row.sampleCount;
    sampleCount += row.sampleCount;
  }

  if (days.size === 0 || sampleCount <= 0) {
    return {
      state: 'empty',
      days: 0,
      firstDay: null,
      lastDay: null,
      stationCount: 0,
      totalDemand: 0,
      averageDailyDemand: 0,
      averageOccupancy: 0,
      sampleCount: 0,
    };
  }

  const sortedDays = Array.from(days).sort();
  const totalDailyDemand = Array.from(demandByDay.values()).reduce((sum, value) => sum + value, 0);

  return {
    state: 'ok',
    days: days.size,
    firstDay: sortedDays[0] ?? null,
    lastDay: sortedDays[sortedDays.length - 1] ?? null,
    stationCount: stations.size,
    totalDemand,
    averageDailyDemand: totalDailyDemand / demandByDay.size,
    averageOccupancy: occupancyWeighted / sampleCount,
    sampleCount,
  };
}

export type DestinationStationComparison = {
  state: 'ok' | 'empty';
  stationCount: number;
  nearestStationId: string | null;
  mostBikesStationId: string | null;
  mostBikes: number;
  mostAnchorsStationId: string | null;
  mostAnchors: number;
  averageDistanceMeters: number | null;
  averageBikes: number | null;
  averageAnchors: number | null;
};

export function compareDestinationStations(
  nearbyStations: readonly NearbyStation[],
): DestinationStationComparison {
  if (nearbyStations.length === 0) {
    return {
      state: 'empty',
      stationCount: 0,
      nearestStationId: null,
      mostBikesStationId: null,
      mostBikes: 0,
      mostAnchorsStationId: null,
      mostAnchors: 0,
      averageDistanceMeters: null,
      averageBikes: null,
      averageAnchors: null,
    };
  }

  let nearest = nearbyStations[0]!;
  let mostBikesStation: NearbyStation | null = null;
  let mostAnchorsStation: NearbyStation | null = null;
  let mostBikes = 0;
  let mostAnchors = 0;
  let distanceSum = 0;
  let bikesSum = 0;
  let anchorsSum = 0;
  let bikeValues = 0;
  let anchorValues = 0;

  for (const station of nearbyStations) {
    if (station.distanceMeters < nearest.distanceMeters) nearest = station;

    const bikes = toKnownNonNegativeNumber(station.bikesAvailable);
    if (bikes !== null) {
      bikeValues += 1;
      bikesSum += bikes;
      if (mostBikesStation === null || bikes > mostBikes) {
        mostBikesStation = station;
        mostBikes = bikes;
      }
    }

    const anchors = toKnownNonNegativeNumber(station.anchorsFree);
    if (anchors !== null) {
      anchorValues += 1;
      anchorsSum += anchors;
      if (mostAnchorsStation === null || anchors > mostAnchors) {
        mostAnchorsStation = station;
        mostAnchors = anchors;
      }
    }

    distanceSum += station.distanceMeters;
  }

  return {
    state: 'ok',
    stationCount: nearbyStations.length,
    nearestStationId: nearest.id,
    mostBikesStationId: mostBikesStation?.id ?? null,
    mostBikes,
    mostAnchorsStationId: mostAnchorsStation?.id ?? null,
    mostAnchors,
    averageDistanceMeters: distanceSum / nearbyStations.length,
    averageBikes: bikeValues > 0 ? bikesSum / bikeValues : null,
    averageAnchors: anchorValues > 0 ? anchorsSum / anchorValues : null,
  };
}

export function formatDestinationDistance(
  distanceMeters: number,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (!Number.isFinite(distanceMeters)) {
    return '—';
  }

  return `${formatInteger(Math.max(0, Math.round(distanceMeters)), locale)} m`;
}

export function getDestinationMapUrl(destination: Destination): string {
  return `https://www.openstreetmap.org/?mlat=${destination.lat}&mlon=${destination.lon}#map=16/${destination.lat}/${destination.lon}`;
}

export function getDestinationStationMapUrl(
  station: Pick<NearbyStation, 'lat' | 'lon'>,
): string {
  return `https://www.openstreetmap.org/?mlat=${station.lat}&mlon=${station.lon}#map=17/${station.lat}/${station.lon}`;
}

export type DestinationsIndexItem = {
  destination: Destination;
  availability: AvailabilitySummary;
  nearestStation: NearbyStation | null;
  /** Marca temporal más reciente de las estaciones cercanas del destino, si existe. */
  recordedAt: string | null;
  /** Estado efectivo de los datos de estaciones para este destino. */
  dataState: DataState;
};

export type DestinationCategoryOption = {
  category: DestinationCategory;
  label: string;
  count: number;
};

/** Categorías reales presentes en los datos cargados, sin catálogo paralelo. */
export function getDestinationCategoryOptions(
  items: readonly DestinationsIndexItem[],
): DestinationCategoryOption[] {
  const options = new Map<DestinationCategory, DestinationCategoryOption>();
  for (const item of items) {
    const { category, categoryLabel } = item.destination;
    const current = options.get(category);
    if (current) {
      current.count += 1;
    } else {
      options.set(category, { category, label: categoryLabel, count: 1 });
    }
  }
  return Array.from(options.values());
}

/**
 * Filtra los destinos ya cargados por búsqueda libre (nombre, alias, barrio,
 * descripción o categoría) y por una categoría real del catálogo.
 */
export function filterDestinationIndexItems(
  items: readonly DestinationsIndexItem[],
  filters: { query?: string; category?: DestinationCategory | 'all' } = {},
): DestinationsIndexItem[] {
  const tokens = normalizeDestinationText(filters.query ?? '')
    .split(' ')
    .filter(Boolean);
  const category = filters.category ?? 'all';

  return items.filter((item) => {
    if (category !== 'all' && item.destination.category !== category) {
      return false;
    }
    if (tokens.length === 0) {
      return true;
    }
    const haystack = normalizeDestinationText(
      [
        item.destination.name,
        item.destination.categoryLabel,
        item.destination.districtName ?? '',
        item.destination.description,
        item.destination.slug,
        ...item.destination.aliases,
      ].join(' '),
    );
    return tokens.every((token) => haystack.includes(token));
  });
}

export type DestinationsIndexData = {
  generatedAt: string;
  stationDataAvailable: boolean;
  /** Estado recibido de `fetchStations` y contrastado con `recordedAt`. */
  dataState: DataState;
  /** Marca temporal más reciente de la red cargada, si existe. */
  recordedAt: string | null;
  items: DestinationsIndexItem[];
};

export type DestinationPageData = {
  destination: Destination;
  generatedAt: string;
  /** `false` cuando no se pudo obtener la red de estaciones: no se muestran cifras. */
  stationDataAvailable: boolean;
  /** Estado recibido de `fetchStations` y contrastado con `recordedAt`. */
  dataState: DataState;
  /** Marca temporal más reciente de las estaciones cercanas, si existe. */
  recordedAt: string | null;
  nearbyStations: NearbyStation[];
  nearestStation: NearbyStation | null;
  alternatives: NearbyStation[];
  availability: AvailabilitySummary;
  bestTimes: DestinationBestTimes;
  /** Enlace al barrio declarado solo si está en el censo publicado; si no, `null`. */
  districtHref: string | null;
  /** Hora local (0–23) usada para el riesgo histórico por estación. */
  riskHour: number;
  /** Riesgo histórico por estación a `riskHour`; vacío si no hay perfiles. */
  stationRisks: DestinationStationRisk[];
  history: DestinationHistorySummary;
  comparison: DestinationStationComparison;
};

export type DestinationFaqItem = {
  question: string;
  answer: string;
};

export type DestinationFaqInput = {
  destination: Destination;
  nearbyStations: readonly NearbyStation[];
  nearestStation: NearbyStation | null;
  availability: AvailabilitySummary;
  bestTimes: DestinationBestTimes;
  /** `false` cuando falló la carga de estaciones: no se afirma que no haya estaciones. */
  stationDataAvailable?: boolean;
  /** Estado de los datos recibido del loader; `stale`/`error`/`empty` etc. */
  dataState?: DataState | null;
  /** Marca temporal del último dato de estaciones; si es antigua se trata como obsoleta. */
  recordedAt?: string | null;
  /** Fuerza el tratamiento de datos obsoletos cuando el llamador ya lo sabe. */
  isStale?: boolean;
  /** Inyectable en pruebas; por defecto Date.now(). */
  nowMs?: number;
  /** Idioma de la FAQ; español por defecto. */
  locale?: Locale;
};

function formatHourList(slots: readonly DestinationHourlySlot[]): string {
  return slots.map((slot) => formatHourRange(slot.hour)).join(', ');
}

/**
 * Preguntas frecuentes específicas del destino. Si no hay datos, las respuestas
 * lo dicen de forma explícita y nunca rellenan cifras inventadas.
 */
export function buildDestinationFaq(input: DestinationFaqInput): DestinationFaqItem[] {
  const {
    nearbyStations,
    nearestStation,
    availability,
    bestTimes,
    stationDataAvailable = true,
    dataState,
    recordedAt,
    isStale: forcedStale,
    nowMs,
    locale = DEFAULT_LOCALE,
  } = input;
  const destination = localizeDestination(input.destination, locale);
  const t = createDestinationTranslator(locale);
  const alternatives = nearbyStations.filter(
    (station) => station.id !== nearestStation?.id,
  );
  const unavailableByState =
    dataState !== null &&
    dataState !== undefined &&
    dataState !== 'ok' &&
    dataState !== 'partial' &&
    dataState !== 'stale';
  const unavailable = !stationDataAvailable || unavailableByState;
  const stale =
    !unavailable &&
    (forcedStale === true ||
      dataState === 'stale' ||
      (nearbyStations.length > 0 &&
        recordedAt !== undefined &&
        !isDestinationRecordedAtFresh(recordedAt, nowMs)));
  const staleDate =
    recordedAt && Number.isFinite(Date.parse(recordedAt))
      ? t('destination.faq.staleDate', {
          date: formatDestinationDateTimeLabel(recordedAt, locale),
        })
      : '';
  const availabilityHasData = hasAvailabilityData(nearbyStations);
  const nearest = nearestStation ?? nearbyStations[0] ?? null;

  const nearbyAnswer = unavailable
    ? t('destination.faq.nearby.unavailable', { name: destination.name })
    : stale
      ? t('destination.faq.nearby.stale', {
          name: destination.name,
          staleDate,
        })
      : nearbyStations.length === 0
        ? t('destination.faq.nearby.none', {
            name: destination.name,
            radius: destination.searchRadius,
          })
        : t(
            nearbyStations.length === 1
              ? 'destination.faq.nearby.one'
              : 'destination.faq.nearby.other',
            {
              name: destination.name,
              count: formatInteger(nearbyStations.length, locale),
              radius: destination.searchRadius,
              stationName: nearest!.name,
              distance: formatDestinationDistance(nearest!.distanceMeters, locale),
            },
          );

  const availabilityAnswer = unavailable
    ? t('destination.faq.availability.unavailable', { name: destination.name })
    : stale
      ? t('destination.faq.availability.stale', {
          name: destination.name,
          staleDate,
        })
      : nearbyStations.length === 0
        ? t('destination.faq.availability.none', { name: destination.name })
        : !availabilityHasData
          ? t('destination.faq.availability.noData', { name: destination.name })
          : t('destination.faq.availability.total', {
              bikes: formatInteger(availability.bikesAvailable, locale),
              anchors: formatInteger(availability.anchorsFree, locale),
            });

  const bestTimesAnswer =
    bestTimes.state === 'ok'
      ? t('destination.faq.bestTimes.ok', {
          bikesHours: formatHourList(bestTimes.bestForBikes),
          anchorHours: formatHourList(bestTimes.bestForAnchors),
        })
      : t('destination.faq.bestTimes.empty', { name: destination.name });

  const alternativeAnswer = unavailable
    ? t('destination.faq.alternative.unavailable', { name: destination.name })
    : stale
      ? t('destination.faq.alternative.stale', {
          name: destination.name,
          staleDate,
        })
      : alternatives.length > 0
        ? t('destination.faq.alternative.list', {
            alternatives: alternatives
              .slice(0, 3)
              .map((station) =>
                t('destination.faq.alternative.item', {
                  name: station.name,
                  distance: formatDestinationDistance(station.distanceMeters, locale),
                }),
              )
              .join(', '),
          })
        : t('destination.faq.alternative.none', {
            name: destination.name,
            radius: destination.searchRadius,
          });

  return [
    {
      question: t('destination.faq.nearby.question', { name: destination.name }),
      answer: nearbyAnswer,
    },
    {
      question: t('destination.faq.availability.question', {
        name: destination.name,
      }),
      answer: availabilityAnswer,
    },
    {
      question: t('destination.faq.bestTimes.question', { name: destination.name }),
      answer: bestTimesAnswer,
    },
    {
      question: t('destination.faq.alternative.question', {
        name: destination.name,
      }),
      answer: alternativeAnswer,
    },
  ];
}

export type StationDestinationMatch = {
  destination: Destination;
  distanceMeters: number;
};

/**
 * Destinos publicados cuyo radio de búsqueda incluye la estación indicada.
 * Ordena por distancia y permite limitar el número para enlazar desde la ficha
 * de estación sin consultas adicionales.
 */
export function findDestinationsForStation(
  station: Pick<StationSnapshot, 'lat' | 'lon'>,
  options: { limit?: number; locale?: Locale } = {},
): StationDestinationMatch[] {
  if (!Number.isFinite(station.lat) || !Number.isFinite(station.lon)) {
    return [];
  }

  const limit = options.limit === undefined ? 3 : Math.max(0, Math.floor(options.limit));
  if (limit === 0) {
    return [];
  }

  const locale = options.locale ?? DEFAULT_LOCALE;
  const collatorLocale = locale === 'en' ? 'en' : 'es';

  return listLocalizedDestinations(locale)
    .map((destination) => ({
      destination,
      distanceMeters: haversineDistanceMeters(destination, station),
    }))
    .filter((match) => match.distanceMeters <= match.destination.searchRadius)
    .sort(
      (left, right) =>
        left.distanceMeters - right.distanceMeters ||
        left.destination.name.localeCompare(right.destination.name, collatorLocale),
    )
    .slice(0, limit);
}

/**
 * Enlace a la ficha de barrio solo si el slug declarado pertenece al censo de
 * barrios publicados de la instancia. Si no hay correspondencia devuelve
 * `null`: la UI conserva el topónimo como texto, pero no emite un enlace 404.
 */
export function resolveDestinationDistrictHref(
  districtSlug: string | null | undefined,
  publishedDistrictSlugs: Iterable<string>,
): string | null {
  if (!districtSlug) {
    return null;
  }
  const normalized = normalizeDestinationSlug(districtSlug);
  if (!normalized) {
    return null;
  }
  const published = new Set<string>();
  for (const slug of publishedDistrictSlugs) {
    const normalizedPublished = normalizeDestinationSlug(slug);
    if (normalizedPublished) {
      published.add(normalizedPublished);
    }
  }
  return published.has(normalized) ? appRoutes.districtDetail(districtSlug) : null;
}

/** Destinos publicados cuyo barrio conocido coincide con el slug indicado. */
export function findDestinationsForDistrict(
  districtSlug: string,
  options: { locale?: Locale } = {},
): Destination[] {
  const normalized = normalizeDestinationSlug(districtSlug);
  if (!normalized) {
    return [];
  }
  return listLocalizedDestinations(options.locale ?? DEFAULT_LOCALE).filter(
    (destination) =>
      destination.districtSlug !== null &&
      normalizeDestinationSlug(destination.districtSlug) === normalized,
  );
}
