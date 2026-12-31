import type { StationSnapshot } from '@/lib/api-types';
import type { DistrictSeoRow, DistrictSeoStation } from '@/lib/seo-districts';

export const DISTRICT_DIRECTORY_SORTS = [
  'activityPerStation',
  'activityTotal',
  'activityPer100Anchors',
  'stations',
  'bikes',
  'anchors',
  'problems',
  'name',
] as const;

export type DistrictDirectorySort = (typeof DISTRICT_DIRECTORY_SORTS)[number];
export type DistrictDirectoryDirection = 'asc' | 'desc';

export type DistrictDirectorySearch = {
  q?: string;
  sort?: DistrictDirectorySort;
  dir?: DistrictDirectoryDirection;
};

export type DistrictDirectoryRow = {
  row: DistrictSeoRow;
  occupancy: number | null;
  activityPerStation: number | null;
  activityTotal: number | null;
  activityPer100Anchors: number | null;
  availabilityRisk: number | null;
};

export type DistrictDifficultyReason = 'risk' | 'lowBikes' | 'lowAnchors';

export type DistrictDifficultyStation = {
  station: DistrictSeoStation;
  risk: number | null;
  reasons: DistrictDifficultyReason[];
};

export type DistrictMapStationRow = {
  station: StationSnapshot;
  districtSlug: string;
  districtName: string;
};

export const DEFAULT_DISTRICT_DIRECTORY_SORT: DistrictDirectorySort = 'activityPerStation';

const MAX_QUERY_LENGTH = 80;

function isSort(value: unknown): value is DistrictDirectorySort {
  return (
    typeof value === 'string' &&
    (DISTRICT_DIRECTORY_SORTS as readonly string[]).includes(value)
  );
}

function isDirection(value: unknown): value is DistrictDirectoryDirection {
  return value === 'asc' || value === 'desc';
}

export function defaultDistrictDirectoryDirection(
  sort: DistrictDirectorySort,
): DistrictDirectoryDirection {
  return sort === 'name' ? 'asc' : 'desc';
}

/**
 * Valida la búsqueda visual del directorio. Los parámetros inválidos se
 * descartan sin romper la página; `q` se limita a 80 caracteres para evitar
 * URLs arbitrariamente largas.
 */
export function parseDistrictDirectorySearch(
  input: Record<string, unknown> | undefined | null,
): DistrictDirectorySearch {
  const rawQuery = typeof input?.q === 'string' ? input.q : '';
  const q = rawQuery.trim().slice(0, MAX_QUERY_LENGTH);
  const sort = isSort(input?.sort) ? input.sort : DEFAULT_DISTRICT_DIRECTORY_SORT;
  const dir = isDirection(input?.dir)
    ? input.dir
    : defaultDistrictDirectoryDirection(sort);
  return {
    ...(q ? { q } : {}),
    ...(sort !== DEFAULT_DISTRICT_DIRECTORY_SORT ? { sort } : {}),
    ...(dir !== defaultDistrictDirectoryDirection(sort) ? { dir } : {}),
  };
}

export function normalizeDistrictSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function finiteOrNull(value: unknown): number | null {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

export function enrichDistrictDirectoryRow(row: DistrictSeoRow): DistrictDirectoryRow {
  const stationCount = Number.isFinite(row.stationCount) ? Math.max(0, row.stationCount) : 0;
  const capacity = finiteOrNull(row.capacity);
  const bikes = finiteOrNull(row.bikesAvailable);
  const occupancy =
    capacity !== null && capacity > 0 && bikes !== null ? Math.min(1, Math.max(0, bikes / capacity)) : null;
  const activityPerStation = row.incompleteTurnover
    ? null
    : finiteOrNull(row.avgTurnover);
  const activityTotal =
    activityPerStation !== null && stationCount > 0
      ? activityPerStation * stationCount
      : null;
  const averageCapacityPerStation =
    capacity !== null && capacity > 0 && stationCount > 0 ? capacity / stationCount : null;
  const activityPer100Anchors =
    activityPerStation !== null &&
    averageCapacityPerStation !== null &&
    averageCapacityPerStation > 0
      ? (activityPerStation / averageCapacityPerStation) * 100
      : null;
  const availabilityRisk = row.incompleteAvailability
    ? null
    : finiteOrNull(row.avgAvailabilityRisk);

  return {
    row,
    occupancy,
    activityPerStation,
    activityTotal,
    activityPer100Anchors,
    availabilityRisk,
  };
}

function compareNullableNumbers(
  left: number | null,
  right: number | null,
  direction: DistrictDirectoryDirection,
): number {
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return direction === 'asc' ? left - right : right - left;
}

function compareDirectoryRows(
  left: DistrictDirectoryRow,
  right: DistrictDirectoryRow,
  sort: DistrictDirectorySort,
  direction: DistrictDirectoryDirection,
): number {
  let comparison = 0;
  switch (sort) {
    case 'bikes':
      comparison = compareNullableNumbers(
        finiteOrNull(left.row.bikesAvailable),
        finiteOrNull(right.row.bikesAvailable),
        direction,
      );
      break;
    case 'anchors':
      comparison = compareNullableNumbers(
        finiteOrNull(left.row.anchorsFree),
        finiteOrNull(right.row.anchorsFree),
        direction,
      );
      break;
    case 'stations':
      comparison = compareNullableNumbers(
        finiteOrNull(left.row.stationCount),
        finiteOrNull(right.row.stationCount),
        direction,
      );
      break;
    case 'problems':
      comparison = compareNullableNumbers(
        left.availabilityRisk,
        right.availabilityRisk,
        direction,
      );
      break;
    case 'activityTotal':
      comparison = compareNullableNumbers(left.activityTotal, right.activityTotal, direction);
      break;
    case 'activityPer100Anchors':
      comparison = compareNullableNumbers(
        left.activityPer100Anchors,
        right.activityPer100Anchors,
        direction,
      );
      break;
    case 'name': {
      const nameComparison = left.row.name.localeCompare(right.row.name, 'es');
      comparison = direction === 'asc' ? nameComparison : -nameComparison;
      break;
    }
    case 'activityPerStation':
    default:
      comparison = compareNullableNumbers(
        left.activityPerStation,
        right.activityPerStation,
        direction,
      );
      break;
  }
  if (comparison !== 0) return comparison;
  return left.row.name.localeCompare(right.row.name, 'es');
}

export function filterAndSortDistrictDirectory(
  rows: readonly DistrictSeoRow[],
  search: DistrictDirectorySearch = {},
): DistrictDirectoryRow[] {
  const sort = search.sort ?? DEFAULT_DISTRICT_DIRECTORY_SORT;
  const direction = search.dir ?? defaultDistrictDirectoryDirection(sort);
  const query = normalizeDistrictSearchText(search.q ?? '');
  const enriched = rows
    .map(enrichDistrictDirectoryRow)
    .filter((entry) => {
      if (!query) return true;
      return (
        normalizeDistrictSearchText(entry.row.name).includes(query) ||
        normalizeDistrictSearchText(entry.row.slug).includes(query)
      );
    });

  return enriched.sort((left, right) =>
    compareDirectoryRows(left, right, sort, direction),
  );
}

export function buildDistrictDirectoryHref(
  basePath: string,
  search: DistrictDirectorySearch,
): string {
  const params = new URLSearchParams();
  if (search.q?.trim()) params.set('q', search.q.trim());
  if (search.sort) params.set('sort', search.sort);
  if (search.dir) params.set('dir', search.dir);
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

export function buildDistrictDirectorySortHref(
  basePath: string,
  search: DistrictDirectorySearch,
  sort: DistrictDirectorySort,
): { href: string; direction: DistrictDirectoryDirection; active: boolean; nextDirection: DistrictDirectoryDirection } {
  const currentSort = search.sort ?? DEFAULT_DISTRICT_DIRECTORY_SORT;
  const currentDirection = search.dir ?? defaultDistrictDirectoryDirection(currentSort);
  const active = currentSort === sort;
  const nextDirection = active
    ? currentDirection === 'asc'
      ? 'desc'
      : 'asc'
    : defaultDistrictDirectoryDirection(sort);
  return {
    href: buildDistrictDirectoryHref(basePath, {
      ...search,
      sort,
      dir: nextDirection,
    }),
    direction: currentDirection,
    active,
    nextDirection,
  };
}

function toStationSnapshot(station: DistrictSeoStation): StationSnapshot | null {
  if (
    typeof station.lat !== 'number' ||
    typeof station.lon !== 'number' ||
    !Number.isFinite(station.lat) ||
    !Number.isFinite(station.lon)
  ) {
    return null;
  }
  return {
    id: station.stationId,
    name: station.stationName,
    lat: station.lat,
    lon: station.lon,
    capacity: station.capacity,
    bikesAvailable: station.bikesAvailable,
    anchorsFree: station.anchorsFree,
    recordedAt: station.recordedAt ?? '',
  };
}

/**
 * Copia compacta para directorios y agregados: elimina el censo anidado de
 * estaciones y las destacadas duplicadas. El hub usa `mapStations` aparte para
 * el mapa/tabla y la ficha conserva solo el censo de su propio barrio.
 */
export function compactDistrictRows(rows: readonly DistrictSeoRow[]): DistrictSeoRow[] {
  return rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    stationCount: row.stationCount,
    bikesAvailable: row.bikesAvailable,
    anchorsFree: row.anchorsFree,
    capacity: row.capacity,
    avgTurnover: row.avgTurnover,
    avgAvailabilityRisk: row.avgAvailabilityRisk,
    ...(row.incompleteTurnover ? { incompleteTurnover: true } : {}),
    ...(row.incompleteAvailability ? { incompleteAvailability: true } : {}),
    topStations: [],
  }));
}

/** Estaciones reales con coordenadas para el mapa y su tabla accesible. */
export function buildDistrictMapStationRows(
  rows: readonly Pick<DistrictSeoRow, 'slug' | 'name' | 'stations' | 'topStations'>[],
): DistrictMapStationRow[] {
  const result: DistrictMapStationRow[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const stations = row.stations ?? row.topStations;
    for (const station of stations) {
      const snapshot = toStationSnapshot(station);
      if (!snapshot || seen.has(snapshot.id)) continue;
      seen.add(snapshot.id);
      result.push({
        station: snapshot,
        districtSlug: row.slug,
        districtName: row.name,
      });
    }
  }
  return result.sort(
    (left, right) =>
      right.station.bikesAvailable - left.station.bikesAvailable ||
      left.station.name.localeCompare(right.station.name, 'es'),
  );
}

export function buildDistrictDifficultyStations(
  row: Pick<DistrictSeoRow, 'stations' | 'topStations'>,
  limit = 8,
): DistrictDifficultyStation[] {
  const stations = row.stations ?? row.topStations;
  const result: DistrictDifficultyStation[] = [];
  for (const station of stations) {
    const risk =
      station.availabilityAvailable === false ? null : finiteOrNull(station.availabilityRisk);
    const lowBikes = station.bikesAvailable <= 2;
    const lowAnchors = station.anchorsFree <= 2;
    const reasons: DistrictDifficultyReason[] = [];
    if (risk !== null && risk > 0) reasons.push('risk');
    if (lowBikes) reasons.push('lowBikes');
    if (lowAnchors) reasons.push('lowAnchors');
    if (reasons.length === 0) continue;
    result.push({ station, risk, reasons });
  }
  return result
    .sort((left, right) => {
      const riskComparison = (right.risk ?? -1) - (left.risk ?? -1);
      if (riskComparison !== 0) return riskComparison;
      const availabilityComparison =
        left.station.bikesAvailable + left.station.anchorsFree -
        (right.station.bikesAvailable + right.station.anchorsFree);
      if (availabilityComparison !== 0) return availabilityComparison;
      return left.station.stationName.localeCompare(right.station.stationName, 'es');
    })
    .slice(0, limit);
}

export function resolveSelectedDistrictMonth(
  points: readonly { monthKey: string }[],
  month: string | null | undefined,
): string | null {
  if (!month) return null;
  return points.some((point) => point.monthKey === month) ? month : null;
}
