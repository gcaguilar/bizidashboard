import type { StationSnapshot } from '@/lib/api-types';
import { normalizeStationIdValue } from '@/lib/dashboard-url-state';
import { localizePathname, type Locale } from '@/lib/i18n/locales';
import { appRoutes } from '@/lib/routes';
import { getSiteUrl } from '@/lib/site';

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export type RankedStationResult = {
  station: StationSnapshot;
  score: number;
  district: string | null;
};

function scoreText(query: string, target: string, base: number): number {
  const normalized = normalizeSearchText(target);

  if (!normalized) {
    return Number.NEGATIVE_INFINITY;
  }

  if (normalized === query) {
    return base + 120;
  }

  if (normalized.startsWith(query)) {
    return base + 80 - Math.max(0, normalized.length - query.length) * 0.1;
  }

  const index = normalized.indexOf(query);
  if (index >= 0) {
    return base + 45 - index * 0.5;
  }

  return Number.NEGATIVE_INFINITY;
}

/**
 * Ordena las estaciones para el panel de resultados: con consulta puntúa
 * nombre, ID y barrio (sin acentos ni mayúsculas); sin consulta deja primero
 * las favoritas y luego por nombre.
 */
export function rankDashboardStations(
  stations: StationSnapshot[],
  rawQuery: string,
  favoriteStationIds: Iterable<string>,
  districtByStationId: Readonly<Record<string, string>> = {},
  limit = 50
): RankedStationResult[] {
  const favorites = new Set(favoriteStationIds);
  const query = normalizeSearchText(rawQuery);

  if (!query) {
    return [...stations]
      .sort((left, right) => {
        const favoriteDiff =
          (favorites.has(right.id) ? 1 : 0) - (favorites.has(left.id) ? 1 : 0);
        if (favoriteDiff !== 0) {
          return favoriteDiff;
        }
        return left.name.localeCompare(right.name, 'es');
      })
      .slice(0, limit)
      .map((station) => ({
        station,
        score: favorites.has(station.id) ? 1 : 0,
        district: districtByStationId[station.id] ?? null,
      }));
  }

  const isNumeric = /^\d+$/.test(query);

  return stations
    .map((station): RankedStationResult | null => {
      const district: string | null = districtByStationId[station.id] ?? null;
      const nameScore = scoreText(query, station.name, 300);
      const idScore = scoreText(query, station.id, 280) + (isNumeric ? 30 : 0);
      const districtScore = district ? scoreText(query, district, 180) : Number.NEGATIVE_INFINITY;
      const best = Math.max(nameScore, idScore, districtScore);

      if (!Number.isFinite(best)) {
        return null;
      }

      return {
        station,
        score: best + (favorites.has(station.id) ? 8 : 0),
        district,
      };
    })
    .filter((entry): entry is RankedStationResult => entry !== null)
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }
      return left.station.name.localeCompare(right.station.name, 'es');
    })
    .slice(0, limit);
}

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 32 || code === 127) {
      return true;
    }
  }
  return false;
}

/**
 * Construye una URL absoluta y segura de la ficha pública de una estación.
 * Rechaza IDs vacíos, de control o demasiado largos, y garantiza que el
 * resultado permanezca en el origen configurado (nunca `javascript:` ni otro
 * dominio). Es la única fuente para compartir desde el dashboard.
 */
export function buildSafeStationShareUrl(
  stationId: string | null | undefined,
  locale: Locale = 'es',
  baseUrl: string = getSiteUrl()
): string | null {
  if (typeof stationId === 'string' && hasControlCharacter(stationId)) {
    return null;
  }

  const safeId = normalizeStationIdValue(stationId);

  if (!safeId || safeId.length > 120 || hasControlCharacter(safeId)) {
    return null;
  }

  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    return null;
  }

  if (base.protocol !== 'http:' && base.protocol !== 'https:') {
    return null;
  }

  try {
    const localizedPath = localizePathname(appRoutes.stationDetail(safeId), locale);
    const target = new URL(localizedPath, base.origin);

    if (target.origin !== base.origin) {
      return null;
    }

    return target.toString();
  } catch {
    return null;
  }
}
