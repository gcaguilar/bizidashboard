import { cache } from 'react';
import type { StationSnapshot } from '@/lib/api-types';
import { fetchRankings, fetchStations } from '@/lib/api';
import {
  buildStationDistrictMap,
  type DistrictCollection,
  getDistrictsGeojsonUrl,
  getDistrictNameProperty,
  isDistrictCollection,
} from '@/lib/districts';
import { fetchDistrictCollection } from '@/lib/districts.server';
import { combineDataStates, type DataState } from '@/lib/data-state';
import { formatDecimal, formatInteger } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { createDistrictTranslator } from '@/lib/i18n/districts';
import { parseJsonWithGuard } from '@/lib/json';
import { appRoutes } from '@/lib/routes';
import { getActivityIndexUnits } from '@/lib/product-copy';
export { buildDistrictStructuredData } from '@/lib/seo-districts-structured-data';

export type DistrictSeoStation = {
  stationId: string;
  stationName: string;
  bikesAvailable: number;
  anchorsFree: number;
  capacity: number;
  turnoverScore: number;
  availabilityRisk: number;
  /** Coordenadas reales para el mapa y la tabla accesible de la ficha. */
  lat?: number;
  lon?: number;
  recordedAt?: string;
  /** `false` cuando el ranking no trae la estación (no se muestra como 0). */
  turnoverAvailable?: boolean;
  availabilityAvailable?: boolean;
};

export type DistrictSeoRow = {
  slug: string;
  name: string;
  stationCount: number;
  bikesAvailable: number;
  anchorsFree: number;
  capacity: number;
  avgTurnover: number;
  avgAvailabilityRisk: number;
  incompleteTurnover?: boolean;
  incompleteAvailability?: boolean;
  topStations: DistrictSeoStation[];
  /** Censo completo de estaciones del barrio (no solo las 6 destacadas). */
  stations?: DistrictSeoStation[];
};

import { slugifyDistrictName } from './district-slug';
export { slugifyDistrictName };

/**
 * Mismo umbral de 10 minutos que la etiqueta de frescura de la interfaz
 * (`freshness.ts`) y las métricas de frescura. Un snapshot de barrio no puede
 * presentarse como disponibilidad actual si alguna estación está caducada.
 */
export const DISTRICT_DATA_STALE_AFTER_MS = 10 * 60_000;

export type DistrictSeoSnapshot = {
  rows: DistrictSeoRow[];
  generatedAt: string | null;
  recordedAt: string | null;
  dataState: DataState;
  districtCollectionAvailable: boolean;
  rankingPeriod?: { start: string | null; end: string | null } | null;
  totalStationCount?: number;
  assignedStationCount?: number;
};

export function isDistrictRecordedAtFresh(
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

  return recordedTime <= nowMs && nowMs - recordedTime <= DISTRICT_DATA_STALE_AFTER_MS;
}

export function isDistrictDataStateCurrent(
  dataState: DataState | null | undefined,
): boolean {
  return dataState === 'ok' || dataState === 'partial';
}

export function getLatestDistrictRecordedAt(
  stations: readonly Pick<StationSnapshot, 'recordedAt'>[],
): string | null {
  let latestTime = Number.NEGATIVE_INFINITY;
  let latestIso: string | null = null;

  for (const station of stations) {
    if (!station.recordedAt) continue;
    const time = Date.parse(station.recordedAt);
    if (Number.isFinite(time) && time > latestTime) {
      latestTime = time;
      latestIso = station.recordedAt;
    }
  }

  return latestIso;
}

export function resolveDistrictSnapshotDataState(input: {
  responseState?: DataState | null;
  stations?: readonly Pick<StationSnapshot, 'recordedAt'>[] | null;
  rankingStates?: readonly (DataState | null | undefined)[];
  hasDistrictCollection?: boolean;
  failed?: boolean;
  nowMs?: number;
}): DataState {
  const {
    responseState,
    stations,
    rankingStates = [],
    hasDistrictCollection = true,
    failed = false,
    nowMs = Date.now(),
  } = input;
  const stationList = stations ?? [];

  if (failed || responseState === 'error') {
    return 'error';
  }

  if (responseState === 'loading') {
    return 'loading';
  }

  if (responseState === 'no_coverage') {
    return 'no_coverage';
  }

  if (responseState === 'stale') {
    return 'stale';
  }

  if (responseState === 'empty' || stationList.length === 0) {
    return 'empty';
  }

  if (stationList.some((station) => !isDistrictRecordedAtFresh(station.recordedAt, nowMs))) {
    return 'stale';
  }

  if (responseState === 'partial') {
    return 'partial';
  }

  return combineDataStates([
    responseState ?? 'ok',
    hasDistrictCollection ? 'ok' : 'no_coverage',
    ...rankingStates,
  ]);
}

type MinimalRankingRow = {
  stationId: string;
  turnoverScore: number;
  emptyHours: number;
  fullHours: number;
};

export function buildDistrictSeoRows({
  stations,
  districtCollection,
  turnoverRankings,
  availabilityRankings,
}: {
  stations: StationSnapshot[];
  districtCollection: DistrictCollection | null;
  turnoverRankings: MinimalRankingRow[];
  availabilityRankings: MinimalRankingRow[];
}): DistrictSeoRow[] {
  if (!districtCollection) {
    return [];
  }

  const stationDistrictMap = buildStationDistrictMap(stations, districtCollection);
  const stationTurnoverMap = new Map(
    turnoverRankings.map((row) => [row.stationId, Number(row.turnoverScore)])
  );
  const stationAvailabilityMap = new Map(
    availabilityRankings.map((row) => [row.stationId, Number(row.emptyHours) + Number(row.fullHours)])
  );
  const groupedDistricts = new Map<string, DistrictSeoRow>();

  for (const station of stations) {
    const districtName = stationDistrictMap.get(station.id);

    if (!districtName) {
      continue;
    }

    const districtSlug = slugifyDistrictName(districtName);
    const turnoverAvailable = Number.isFinite(stationTurnoverMap.get(station.id));
    const availabilityAvailable = Number.isFinite(stationAvailabilityMap.get(station.id));
    const turnoverScore = stationTurnoverMap.get(station.id) ?? 0;
    const availabilityRisk = stationAvailabilityMap.get(station.id) ?? 0;
    const current = groupedDistricts.get(districtSlug) ?? {
      slug: districtSlug,
      name: districtName,
      stationCount: 0,
      bikesAvailable: 0,
      anchorsFree: 0,
      capacity: 0,
      avgTurnover: 0,
      avgAvailabilityRisk: 0,
      topStations: [],
      stations: [],
    };

    current.stationCount += 1;
    if (!turnoverAvailable) current.incompleteTurnover = true;
    if (!availabilityAvailable) current.incompleteAvailability = true;
    current.bikesAvailable += station.bikesAvailable;
    current.anchorsFree += station.anchorsFree;
    current.capacity += station.capacity;
    current.avgTurnover += turnoverScore;
    current.avgAvailabilityRisk += availabilityRisk;
    const stationRow: DistrictSeoStation = {
      stationId: station.id,
      stationName: station.name,
      bikesAvailable: station.bikesAvailable,
      anchorsFree: station.anchorsFree,
      capacity: station.capacity,
      turnoverScore,
      availabilityRisk,
      lat: station.lat,
      lon: station.lon,
      recordedAt: station.recordedAt,
      turnoverAvailable,
      availabilityAvailable,
    };
    current.topStations.push(stationRow);
    current.stations?.push(stationRow);

    groupedDistricts.set(districtSlug, current);
  }

  return Array.from(groupedDistricts.values())
    .map((district) => {
      const sortedStations = [...(district.stations ?? district.topStations)].sort(
        (left, right) =>
          right.turnoverScore - left.turnoverScore || right.bikesAvailable - left.bikesAvailable,
      );
      return {
        ...district,
        avgTurnover:
          district.stationCount > 0 ? Number((district.avgTurnover / district.stationCount).toFixed(1)) : 0,
        avgAvailabilityRisk:
          district.stationCount > 0
            ? Number((district.avgAvailabilityRisk / district.stationCount).toFixed(1))
            : 0,
        topStations: sortedStations.slice(0, 6),
        stations: sortedStations,
      };
    })
    .sort(
      (left, right) =>
        right.avgTurnover - left.avgTurnover ||
        right.stationCount - left.stationCount ||
        left.name.localeCompare(right.name, 'es')
    );
}

async function loadDistrictSeoSnapshot(): Promise<DistrictSeoSnapshot> {
  let stationsFailed = false;
  const stationsResponse = await fetchStations().catch(() => {
    stationsFailed = true;
    return null;
  });
  const stations = stationsResponse?.stations ?? [];
  const stationCount = Math.max(stations.length, 1);
  let turnoverFailed = false;
  let availabilityFailed = false;
  const [districtCollection, turnoverResponse, availabilityResponse] = await Promise.all([
    fetchDistrictCollection().catch(() => null),
    fetchRankings('turnover', stationCount).catch(() => {
      turnoverFailed = true;
      return null;
    }),
    fetchRankings('availability', stationCount).catch(() => {
      availabilityFailed = true;
      return null;
    }),
  ]);

  const rows = buildDistrictSeoRows({
    stations,
    districtCollection,
    turnoverRankings: turnoverResponse?.rankings ?? [],
    availabilityRankings: availabilityResponse?.rankings ?? [],
  });
  const recordedAt = getLatestDistrictRecordedAt(stations);
  const dataState = resolveDistrictSnapshotDataState({
    failed: stationsFailed,
    responseState: stationsResponse?.dataState ?? null,
    stations,
    rankingStates: [
      turnoverFailed || !turnoverResponse ? 'no_coverage' : turnoverResponse.dataState,
      availabilityFailed || !availabilityResponse ? 'no_coverage' : availabilityResponse.dataState,
    ],
    hasDistrictCollection: districtCollection !== null,
    nowMs: Date.now(),
  });

  const rankingRow = turnoverResponse?.rankings[0];
  const rankingPeriod = rankingRow
    ? {
        start: rankingRow.windowStart ?? null,
        end: rankingRow.windowEnd ?? null,
      }
    : null;
  const assignedStationCount = rows.reduce((sum, row) => sum + row.stationCount, 0);

  return {
    rows,
    generatedAt: stationsResponse?.generatedAt ?? null,
    recordedAt,
    dataState,
    districtCollectionAvailable: districtCollection !== null,
    rankingPeriod,
    totalStationCount: stations.length,
    assignedStationCount,
  };
}

export const getDistrictSeoSnapshot = cache(loadDistrictSeoSnapshot);

export const getDistrictSeoRows = cache(async (): Promise<DistrictSeoRow[]> => {
  const snapshot = await getDistrictSeoSnapshot();
  return snapshot.rows;
});

export const getDistrictSeoRowBySlug = cache(async (slug: string): Promise<DistrictSeoRow | null> => {
  const rows = await getDistrictSeoRows();
  return rows.find((row) => row.slug === slug) ?? null;
});

export const getDistrictSlugsFromGeoJson = cache(async (): Promise<string[]> => {
  if (typeof window !== 'undefined') {
    return [];
  }

  const [{ readFile }, path] = await Promise.all([
    import('node:fs/promises'),
    import('node:path'),
  ]);

  const districtsUrl = getDistrictsGeojsonUrl();
  if (!districtsUrl) {
    return [];
  }

  const geoJsonPath = path.join(
    process.cwd(),
    'public',
    districtsUrl.replace(/^\/+/, '')
  );

  try {
    const payload = parseJsonWithGuard(await readFile(geoJsonPath, 'utf8'), isDistrictCollection);

    if (!payload) {
      return [];
    }

    const nameProperty = getDistrictNameProperty();
    return payload.features
      .map((feature) => feature.properties?.[nameProperty] ?? feature.properties?.distrito)
      .filter((name): name is string => typeof name === 'string' && name.length > 0)
      .map((name) => slugifyDistrictName(name));
  } catch {
    return [];
  }
});


export type DistrictHubContent = {
  generatedAt: string;
  summary: string;
  stats: Array<{ label: string; value: string; detail: string }>;
  sectionTitle: string;
  sectionItems: Array<{
    title: string;
    detail: string;
    href?: string;
    badge?: string;
  }>;
  emptyReason?: string;
};

/**
 * Hub content in the requested locale. The existing Spanish hub keeps using the
 * generic SEO landing loader; this builder feeds the English version with the
 * same district rows and equivalent wording.
 */
export function buildDistrictHubLocalizedContent(input: {
  rows: readonly DistrictSeoRow[];
  generatedAt: string;
  locale?: Locale;
}): DistrictHubContent {
  const locale = input.locale ?? DEFAULT_LOCALE;
  const t = createDistrictTranslator(locale);
  const units = getActivityIndexUnits(locale);
  const rows = input.rows;

  if (rows.length === 0) {
    return {
      generatedAt: input.generatedAt,
      summary: t('district.hub.seo.description'),
      stats: [
        {
          label: t('district.hub.fallback.stats.coverage.label'),
          value: t('district.hub.fallback.stats.coverage.value'),
          detail: t('district.hub.fallback.stats.coverage.detail'),
        },
        {
          label: t('district.hub.fallback.stats.status.label'),
          value: t('district.hub.fallback.stats.status.value'),
          detail: t('district.hub.fallback.stats.status.detail'),
        },
        {
          label: t('district.hub.fallback.stats.while.label'),
          value: t('district.hub.fallback.stats.while.value'),
          detail: t('district.hub.fallback.stats.while.detail'),
        },
      ],
      sectionTitle: t('district.hub.fallback.sectionTitle'),
      sectionItems: [],
      emptyReason: t('district.hub.empty.reason'),
    };
  }

  return {
    generatedAt: input.generatedAt,
    summary: t('district.hub.hero.summary'),
    stats: [
      {
        label: t('district.hub.stats.districts.label'),
        value: formatInteger(rows.length, locale),
        detail: t('district.hub.stats.districts.detail'),
      },
      {
        label: t('district.hub.stats.stations.label'),
        value: formatInteger(
          rows.reduce((sum, district) => sum + district.stationCount, 0),
          locale,
        ),
        detail: t('district.hub.stats.stations.detail'),
      },
      {
        label: t('district.hub.stats.bikes.label'),
        value: formatInteger(
          rows.reduce((sum, district) => sum + district.bikesAvailable, 0),
          locale,
        ),
        detail: t('district.hub.stats.bikes.detail'),
      },
    ],
    sectionTitle: t('district.hub.section.title'),
    sectionItems: rows.slice(0, 8).map((district, index) => ({
      title: `${index + 1}. ${district.name}`,
      detail: t('district.hub.item.detail', {
        stations: formatInteger(district.stationCount, locale),
        activity: formatDecimal(district.avgTurnover, locale),
        unit: units.perDay,
        bikes: formatInteger(district.bikesAvailable, locale),
      }),
      href: appRoutes.districtDetail(district.slug),
      badge: `${formatInteger(district.stationCount, locale)} ${t(
        'district.compare.option.secondaryLabel',
      ).toLowerCase()}`,
    })),
  };
}
