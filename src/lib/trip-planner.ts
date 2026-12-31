/**
 * Planificador origen -> destino: lógica pura (sin red ni DOM).
 */
import { distanceMeters } from '@/lib/nearest-station';
import type { PredictionHorizonMinutes } from '@/lib/predictions';

export { distanceMeters };

export type LatLon = { lat: number; lon: number };

export type PlannerStation = LatLon & {
  id: string;
  name: string;
  capacity: number;
  bikesAvailable: number;
  anchorsFree: number;
};

export type StationSuggestion<T extends PlannerStation = PlannerStation> = {
  station: T;
  /** Distancia en línea recta desde el punto de referencia, en metros. */
  straightMeters: number;
  /** Distancia a pie estimada (línea recta x factor de rodeo), en metros. */
  walkMeters: number;
  walkMinutes: number;
};

export type TripPlan<T extends PlannerStation = PlannerStation> = {
  pickup: StationSuggestion<T> | null;
  dropoff: StationSuggestion<T> | null;
  alternativePickups: StationSuggestion<T>[];
  alternativeDropoffs: StationSuggestion<T>[];
  rideMinutes: number | null;
  /** Minutos desde ahora hasta llegar a la estación de recogida. */
  pickupArrivalMinutes: number | null;
  /** Minutos desde ahora hasta llegar a la estación de devolución. */
  dropoffArrivalMinutes: number | null;
};

export type TripPlanOptions = {
  /**
   * Número de alternativas por extremo además de la sugerencia principal.
   * Por defecto se mantienen las 2 alternativas históricas (3 en total).
   */
  alternativesLimit?: number;
};

/** Las calles no van en línea recta: se infla la distancia un 25 %. */
export const WALK_DETOUR_FACTOR = 1.25;
export const WALK_SPEED_METERS_PER_MINUTE = 80; // ~4,8 km/h
export const RIDE_SPEED_METERS_PER_MINUTE = 230; // ~14 km/h urbano
export const RIDE_DETOUR_FACTOR = 1.3;

export function estimateWalkMinutes(straightMeters: number): number {
  return Math.max(1, Math.round((straightMeters * WALK_DETOUR_FACTOR) / WALK_SPEED_METERS_PER_MINUTE));
}

export function estimateRideMinutes(straightMeters: number): number {
  return Math.max(1, Math.round((straightMeters * RIDE_DETOUR_FACTOR) / RIDE_SPEED_METERS_PER_MINUTE));
}

function normalizeLimit(limit: number): number {
  return Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 0;
}

function hasPositiveAvailability(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function isValidPoint(point: LatLon): boolean {
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lon) &&
    point.lat >= -90 &&
    point.lat <= 90 &&
    point.lon >= -180 &&
    point.lon <= 180
  );
}

function rankStations<T extends PlannerStation>(
  stations: T[],
  point: LatLon,
  isEligible: (station: T) => boolean,
  limit: number,
): StationSuggestion<T>[] {
  const safeLimit = normalizeLimit(limit);
  if (safeLimit === 0 || !isValidPoint(point)) {
    return [];
  }

  return stations
    .filter(
      (station) =>
        Number.isFinite(station.lat) &&
        Number.isFinite(station.lon) &&
        station.lat >= -90 &&
        station.lat <= 90 &&
        station.lon >= -180 &&
        station.lon <= 180 &&
        isEligible(station),
    )
    .map((station) => {
      const straightMeters = distanceMeters(point, station);
      return {
        station,
        straightMeters,
        walkMeters: Math.round(straightMeters * WALK_DETOUR_FACTOR),
        walkMinutes: estimateWalkMinutes(straightMeters),
      };
    })
    .sort((a, b) => a.straightMeters - b.straightMeters)
    .slice(0, safeLimit);
}

/** Estaciones con al menos una bici, de más cerca a más lejos de `origin`. */
export function findPickupStations<T extends PlannerStation>(
  stations: T[],
  origin: LatLon,
  limit = 3,
): StationSuggestion<T>[] {
  return rankStations(
    stations,
    origin,
    (s) => hasPositiveAvailability(s.bikesAvailable),
    limit,
  );
}

/** Estaciones con al menos un hueco libre, de más cerca a más lejos de `destination`. */
export function findDropoffStations<T extends PlannerStation>(
  stations: T[],
  destination: LatLon,
  limit = 3,
): StationSuggestion<T>[] {
  return rankStations(
    stations,
    destination,
    (s) => hasPositiveAvailability(s.anchorsFree),
    limit,
  );
}

export function planTrip<T extends PlannerStation>(
  stations: T[],
  origin: LatLon,
  destination: LatLon,
  options: TripPlanOptions = {},
): TripPlan<T> {
  const requestedAlternatives = options.alternativesLimit ?? 2;
  const alternativesLimit = Number.isFinite(requestedAlternatives)
    ? Math.max(0, Math.floor(requestedAlternatives))
    : 2;
  const suggestionsPerSide = alternativesLimit + 1;
  const pickups = findPickupStations(stations, origin, suggestionsPerSide);
  const dropoffs = findDropoffStations(stations, destination, suggestionsPerSide);
  const pickup = pickups[0] ?? null;
  const dropoff = dropoffs[0] ?? null;

  const rideMinutes =
    pickup && dropoff ? estimateRideMinutes(distanceMeters(pickup.station, dropoff.station)) : null;
  const pickupArrivalMinutes = pickup ? pickup.walkMinutes : null;
  const dropoffArrivalMinutes =
    pickup && dropoff && rideMinutes !== null ? pickup.walkMinutes + rideMinutes : null;

  return {
    pickup,
    dropoff,
    alternativePickups: pickups.slice(1),
    alternativeDropoffs: dropoffs.slice(1),
    rideMinutes,
    pickupArrivalMinutes,
    dropoffArrivalMinutes,
  };
}

/**
 * Horizonte de predicción (30 o 60 min) más adecuado para una llegada a los
 * `minutes` desde ahora, o null si es demasiado pronto (vale el estado actual)
 * o queda fuera del alcance del modelo.
 */
export function pickPredictionHorizon(minutes: number | null): PredictionHorizonMinutes | null {
  if (minutes === null || !Number.isFinite(minutes)) return null;
  if (minutes < 15) return null;
  if (minutes > 90) return null;
  return minutes < 45 ? 30 : 60;
}
