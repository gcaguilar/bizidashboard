import type { StationDirectoryRow } from '@/lib/seo-stations';
import { OCCUPANCY_THRESHOLDS } from '@/lib/network-health';
import { appRoutes } from '@/lib/routes';

export const DIRECTORY_FILTER_KEYS = [
  'todas',
  'con-bicis',
  'con-huecos',
  'casi-vacias',
  'casi-llenas',
  'favoritas',
] as const;

export type DirectoryFilterKey = (typeof DIRECTORY_FILTER_KEYS)[number];

export const DIRECTORY_SORT_KEYS = [
  'bicis',
  'huecos',
  'usadas',
  'problematicas',
  'ocupacion',
  'nombre',
] as const;

export type DirectorySortKey = (typeof DIRECTORY_SORT_KEYS)[number];

export const HISTORICAL_SORT_KEYS: readonly DirectorySortKey[] = [
  'usadas',
  'problematicas',
];

export const MAX_COMPARE_SELECTION = 2;

/** Fila pública del directorio con los datos extra que ya calcula el servidor. */
export type StationDirectoryEntry = StationDirectoryRow & {
  districtName: string | null;
  districtSlug: string | null;
  /** Calle o dirección si la fuente de datos la incluye; hoy suele faltar. */
  street: string | null;
};

/** Fila enriquecida en cliente con número público y nombre visible separados. */
export type DirectoryStation = StationDirectoryEntry & {
  publicNumber: string | null;
  displayName: string;
};

export type StationHistory = {
  activity: number;
  problemHours: number;
};

const STATION_NUMBER_PATTERN = /^\s*(\d+)\s*[-–—]\s*(.+)$/u;

/**
 * Separa el número público que algunas redes incluyen al principio del nombre
 * (`1-Palacio Congresos`) del nombre visible. El ID interno no se toca ni se
 * deriva nunca de este número.
 */
export function parseStationIdentity(name: string): {
  publicNumber: string | null;
  displayName: string;
} {
  const trimmed = name.trim();
  const match = STATION_NUMBER_PATTERN.exec(trimmed);
  const publicNumber = match?.[1] ?? null;
  const rest = match?.[2]?.trim() ?? '';

  if (publicNumber && rest.length > 0) {
    return { publicNumber, displayName: rest };
  }

  return { publicNumber: null, displayName: trimmed || name };
}

export function enrichDirectoryStations(
  rows: readonly StationDirectoryEntry[],
): DirectoryStation[] {
  return rows.map((row) => {
    const identity = parseStationIdentity(row.station.name);
    const street = row.street?.trim() || null;
    return {
      ...row,
      publicNumber: identity.publicNumber,
      displayName: identity.displayName,
      street,
    };
  });
}

export function normalizeDirectoryText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, ' ')
    .trim();
}

function tokenizeDirectoryQuery(value: string): string[] {
  const normalized = normalizeDirectoryText(value);
  return normalized ? normalized.split(/\s+/u) : [];
}

/**
 * Busca por nombre visible, nombre original, número público y calle si la
 * fila la trae. No usa el ID interno para evitar confundirlo con el número.
 */
export function matchesDirectoryQuery(
  station: Pick<DirectoryStation, 'station' | 'displayName' | 'publicNumber' | 'street'>,
  queryTokens: readonly string[],
): boolean {
  if (queryTokens.length === 0) {
    return true;
  }

  const searchable = normalizeDirectoryText(
    [
      station.station.name,
      station.displayName,
      station.publicNumber ?? '',
      station.street ?? '',
    ].join(' '),
  );

  return queryTokens.every((token) => searchable.includes(token));
}

export function matchesDirectoryDistrict(
  station: Pick<DirectoryStation, 'districtName'>,
  district: string,
): boolean {
  return district === 'all' || station.districtName === district;
}

export function getValidStationHistory(
  row: Pick<StationDirectoryRow, 'turnover'>,
): StationHistory | null {
  const turnover = row.turnover;
  if (!turnover) {
    return null;
  }

  const activity = Number(turnover.turnoverScore);
  const emptyHours = Number(turnover.emptyHours);
  const fullHours = Number(turnover.fullHours);

  if (
    !Number.isFinite(activity) ||
    !Number.isFinite(emptyHours) ||
    !Number.isFinite(fullHours) ||
    activity < 0 ||
    emptyHours < 0 ||
    fullHours < 0
  ) {
    return null;
  }

  return {
    activity,
    problemHours: emptyHours + fullHours,
  };
}

export function hasValidHistoryData(
  stations: readonly Pick<DirectoryStation, 'turnover'>[],
): boolean {
  return stations.some((station) => getValidStationHistory(station) !== null);
}

export function getAvailableSortKeys(hasHistory: boolean): DirectorySortKey[] {
  return DIRECTORY_SORT_KEYS.filter(
    (key) => hasHistory || !HISTORICAL_SORT_KEYS.includes(key),
  );
}

export function matchesDirectoryFilter(
  station: Pick<DirectoryStation, 'station' | 'currentOccupancy'>,
  filter: DirectoryFilterKey,
  favoriteIds: ReadonlySet<string>,
): boolean {
  switch (filter) {
    case 'con-bicis':
      return station.station.bikesAvailable > 0;
    case 'con-huecos':
      return station.station.anchorsFree > 0;
    case 'casi-vacias':
      return (
        station.station.capacity > 0 &&
        station.currentOccupancy < OCCUPANCY_THRESHOLDS.nearlyEmpty
      );
    case 'casi-llenas':
      return (
        station.station.capacity > 0 &&
        station.currentOccupancy > OCCUPANCY_THRESHOLDS.nearlyFull
      );
    case 'favoritas':
      return favoriteIds.has(station.station.id);
    case 'todas':
    default:
      return true;
  }
}

export type DirectoryFilterCounts = Record<DirectoryFilterKey, number>;

export type DirectoryQueryInput = {
  query: string;
  district: string;
  favoriteIds: readonly string[];
};

/** Cuenta cada chip sobre las estaciones que pasan búsqueda y barrio. */
export function buildDirectoryFilterCounts(
  stations: readonly DirectoryStation[],
  input: DirectoryQueryInput,
): DirectoryFilterCounts {
  const counts: DirectoryFilterCounts = {
    todas: 0,
    'con-bicis': 0,
    'con-huecos': 0,
    'casi-vacias': 0,
    'casi-llenas': 0,
    favoritas: 0,
  };
  const tokens = tokenizeDirectoryQuery(input.query);
  const favoriteIds = new Set(input.favoriteIds);

  for (const station of stations) {
    if (
      !matchesDirectoryQuery(station, tokens) ||
      !matchesDirectoryDistrict(station, input.district)
    ) {
      continue;
    }

    counts.todas += 1;
    if (station.station.bikesAvailable > 0) counts['con-bicis'] += 1;
    if (station.station.anchorsFree > 0) counts['con-huecos'] += 1;
    if (
      station.station.capacity > 0 &&
      station.currentOccupancy < OCCUPANCY_THRESHOLDS.nearlyEmpty
    ) {
      counts['casi-vacias'] += 1;
    }
    if (
      station.station.capacity > 0 &&
      station.currentOccupancy > OCCUPANCY_THRESHOLDS.nearlyFull
    ) {
      counts['casi-llenas'] += 1;
    }
    if (favoriteIds.has(station.station.id)) counts.favoritas += 1;
  }

  return counts;
}

export function filterDirectoryStations(
  stations: readonly DirectoryStation[],
  input: DirectoryQueryInput & { filter: DirectoryFilterKey },
): DirectoryStation[] {
  const tokens = tokenizeDirectoryQuery(input.query);
  const favoriteIds = new Set(input.favoriteIds);

  return stations.filter(
    (station) =>
      matchesDirectoryQuery(station, tokens) &&
      matchesDirectoryDistrict(station, input.district) &&
      matchesDirectoryFilter(station, input.filter, favoriteIds),
  );
}

function toFiniteValue(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}

function getSortValue(station: DirectoryStation, sort: DirectorySortKey): number | null {
  switch (sort) {
    case 'bicis':
      return toFiniteValue(station.station.bikesAvailable);
    case 'huecos':
      return toFiniteValue(station.station.anchorsFree);
    case 'ocupacion':
      return toFiniteValue(station.currentOccupancy);
    case 'usadas':
      return getValidStationHistory(station)?.activity ?? null;
    case 'problematicas':
      return getValidStationHistory(station)?.problemHours ?? null;
    case 'nombre':
      return null;
  }
}

function compareStationNames(a: DirectoryStation, b: DirectoryStation, collator: Intl.Collator): number {
  const nameDelta = collator.compare(a.displayName, b.displayName);
  if (nameDelta !== 0) {
    return nameDelta;
  }

  const numberDelta = (a.publicNumber ?? '').localeCompare(b.publicNumber ?? '', undefined, {
    numeric: true,
  });
  if (numberDelta !== 0) {
    return numberDelta;
  }

  return collator.compare(a.station.id, b.station.id);
}

/**
 * Ordena sin convertir la ausencia de histórico en cero: las filas sin un
 * histórico válido van al final y se desempata siempre por nombre.
 */
export function sortDirectoryStations(
  stations: readonly DirectoryStation[],
  sort: DirectorySortKey,
  locale: string,
): DirectoryStation[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });

  return [...stations].sort((a, b) => {
    if (sort === 'nombre') {
      return compareStationNames(a, b, collator);
    }

    const left = getSortValue(a, sort);
    const right = getSortValue(b, sort);

    if (left === null && right === null) {
      return compareStationNames(a, b, collator);
    }
    if (left === null) {
      return 1;
    }
    if (right === null) {
      return -1;
    }
    if (left !== right) {
      return right - left;
    }

    return compareStationNames(a, b, collator);
  });
}

export function getDirectoryDistrictOptions(
  stations: readonly DirectoryStation[],
  locale: string,
): Array<{ name: string; slug: string | null }> {
  const byName = new Map<string, string | null>();
  for (const station of stations) {
    const name = station.districtName;
    if (!name) continue;
    if (!byName.has(name)) {
      byName.set(name, station.districtSlug);
    }
  }

  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  return [...byName.entries()]
    .map(([name, slug]) => ({ name, slug }))
    .sort((a, b) => collator.compare(a.name, b.name));
}

export function toggleCompareSelection(
  selectedIds: readonly string[],
  stationId: string,
  maxSelection = MAX_COMPARE_SELECTION,
): string[] {
  const id = stationId.trim();
  if (!id) {
    return [...selectedIds];
  }

  if (selectedIds.includes(id)) {
    return selectedIds.filter((value) => value !== id);
  }

  if (selectedIds.length >= maxSelection) {
    return [...selectedIds];
  }

  return [...selectedIds, id];
}

/** Enlace SSR al comparador con las dos estaciones seleccionadas. */
export function buildCompareSelectionHref(selectedIds: readonly string[]): string | null {
  const ids = selectedIds.map((id) => id.trim()).filter(Boolean);
  if (ids.length < 2) {
    return null;
  }

  return appRoutes.compare({
    dimension: 'stations',
    left: ids[0],
    right: ids[1],
  });
}
