import type { StationPredictionsResponse } from '@/lib/predictions';
import { appRoutes } from '@/lib/routes';
import type { Locale } from '@/lib/i18n/locales';
import {
  PlannerRequestError,
  isValidPlannerCoordinate,
  type PlannerEndpoint,
} from './planner-model';

/**
 * Geocodificación puntual bajo demanda (solo al enviar el formulario o al pedir
 * ubicación). No se consulta mientras se escribe ni se reenvía a analítica.
 */
export const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';

type NominatimRow = {
  lat?: string;
  lon?: string;
  display_name?: string;
  name?: string;
};

export async function geocodePlannerAddress(
  query: string,
  locale: Locale = 'es',
): Promise<PlannerEndpoint | null> {
  const url = new URL(NOMINATIM_SEARCH_URL);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '1');
  url.searchParams.set('countrycodes', 'es');
  url.searchParams.set('accept-language', locale);

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      headers: {
        Accept: 'application/json',
        'Accept-Language': locale,
      },
    });
  } catch {
    throw new PlannerRequestError('geocode_network');
  }

  if (!response.ok) {
    throw new PlannerRequestError('geocode_network');
  }

  let rows: unknown;
  try {
    rows = await response.json();
  } catch {
    throw new PlannerRequestError('geocode_network');
  }
  if (!Array.isArray(rows)) {
    return null;
  }
  const first = rows[0] as NominatimRow | undefined;
  if (!first) {
    return null;
  }
  const lat = Number(first.lat);
  const lon = Number(first.lon);
  if (!isValidPlannerCoordinate(lat, lon)) {
    return null;
  }
  const displayName = typeof first.display_name === 'string' ? first.display_name : '';
  const shortLabel =
    displayName
      .split(',')
      .slice(0, 2)
      .join(',')
      .trim() ||
    (typeof first.name === 'string' ? first.name.trim() : '') ||
    query;

  return {
    kind: 'address',
    label: shortLabel,
    lat,
    lon,
  };
}

export function getCurrentPlannerLocation(label: string): Promise<PlannerEndpoint> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new PlannerRequestError('geolocation_unsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        if (!isValidPlannerCoordinate(latitude, longitude)) {
          reject(new PlannerRequestError('geolocation_unavailable'));
          return;
        }
        resolve({
          kind: 'location',
          label,
          lat: latitude,
          lon: longitude,
        });
      },
      (error) => {
        reject(
          new PlannerRequestError(
            error?.code === 1 ? 'geolocation_denied' : 'geolocation_unavailable',
          ),
        );
      },
      { timeout: 8000, maximumAge: 60_000 },
    );
  });
}

export async function fetchPlannerPrediction(
  stationId: string,
): Promise<StationPredictionsResponse | null> {
  try {
    const response = await fetch(appRoutes.api.predictions(stationId));
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as StationPredictionsResponse;
  } catch {
    return null;
  }
}
