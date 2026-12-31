import type { StationSnapshot } from '@/lib/api-types';
import type { HomeDistribution } from '@/lib/home-distribution';
import { buildHomeDistribution } from '@/lib/home-distribution';
import type { NetworkBriefing } from '@/lib/network-briefing';
import { buildNetworkBriefing } from '@/lib/network-briefing';
import type { NetworkHealth } from '@/lib/network-health';
import { buildNetworkHealth, hasNoAvailability } from '@/lib/network-health';
import type { Locale } from '@/lib/i18n/locales';
import type { CriticalDistrictCount } from '@/server-functions/home';

export type HomeLiveSummary = {
  /** Instante real de la observación (máximo `recordedAt` válido), no el de generación. */
  sampleAt: string;
  stations: StationSnapshot[];
  bikesAvailable: number;
  anchorsFreeTotal: number;
  activeStationsCount: number;
  criticalStationsCount: number;
  health: NetworkHealth;
  briefing: NetworkBriefing;
  distribution: HomeDistribution;
  topCriticalDistricts: CriticalDistrictCount[];
};

/** Devuelve el `recordedAt` válido más reciente o null si no hay observación real. */
export function resolveRealSampleAt(stations: readonly StationSnapshot[]): string | null {
  let latest: { value: string; time: number } | null = null;

  for (const station of stations) {
    if (typeof station.recordedAt !== 'string' || station.recordedAt.trim().length === 0) {
      continue;
    }

    const time = new Date(station.recordedAt).getTime();
    if (!Number.isFinite(time)) {
      continue;
    }

    if (!latest || time > latest.time) {
      latest = { value: station.recordedAt, time };
    }
  }

  return latest?.value ?? null;
}

function sumFinite(values: number[]): number {
  return values.reduce((sum, value) => (Number.isFinite(value) ? sum + value : sum), 0);
}

function buildLiveCriticalDistricts(
  stations: StationSnapshot[],
  districtNamesByStationId: ReadonlyMap<string, string> | undefined,
  fallback: CriticalDistrictCount[],
): CriticalDistrictCount[] {
  if (!districtNamesByStationId || districtNamesByStationId.size === 0) {
    return fallback;
  }

  const counts = new Map<string, number>();
  for (const station of stations) {
    if (!hasNoAvailability(station)) {
      continue;
    }

    const districtName = districtNamesByStationId.get(station.id);
    if (!districtName) {
      continue;
    }

    counts.set(districtName, (counts.get(districtName) ?? 0) + 1);
  }

  if (counts.size === 0) {
    return [];
  }

  return [...counts.entries()]
    .map(([name, criticalCount]) => ({
      name,
      slug: fallback.find((district) => district.name === name)?.slug ?? null,
      criticalCount,
    }))
    .sort((a, b) => b.criticalCount - a.criticalCount || a.name.localeCompare(b.name, 'es'))
    .slice(0, 3);
}

/**
 * Construye el resumen vivo solo con datos suficientes y un instante real de
 * muestra. Si faltan estaciones o `recordedAt`, devuelve null para conservar el
 * resumen SSR.
 */
export function buildHomeLiveSummary({
  stations,
  locale,
  fallbackBriefing,
  districtNamesByStationId,
  fallbackCriticalDistricts = [],
}: {
  stations: readonly StationSnapshot[];
  locale: Locale;
  fallbackBriefing: NetworkBriefing;
  districtNamesByStationId?: ReadonlyMap<string, string>;
  fallbackCriticalDistricts?: CriticalDistrictCount[];
}): HomeLiveSummary | null {
  const sampleAt = resolveRealSampleAt(stations);
  if (stations.length === 0 || !sampleAt) {
    return null;
  }

  const hasUsableStation = stations.some(
    (station) =>
      Number.isFinite(station.bikesAvailable) && Number.isFinite(station.anchorsFree),
  );
  if (!hasUsableStation) {
    return null;
  }

  const normalizedStations = [...stations];
  const health = buildNetworkHealth({
    stations: normalizedStations,
    pipelineHealthy: true,
    lastUpdatedAt: sampleAt,
    locale,
  });
  const liveBriefing = buildNetworkBriefing(
    {
      stations: normalizedStations,
      activeAlertsCount: 0,
      coverageDays: 1,
      lastUpdatedAt: sampleAt,
      pipelineHealthy: true,
      baseline: null,
    },
    locale,
  );
  const briefing: NetworkBriefing = {
    ...liveBriefing,
    comparison: fallbackBriefing.comparison,
    alerts: fallbackBriefing.alerts,
    dataQuality: fallbackBriefing.dataQuality,
  };

  return {
    sampleAt,
    stations: normalizedStations,
    bikesAvailable: sumFinite(normalizedStations.map((station) => station.bikesAvailable)),
    anchorsFreeTotal: sumFinite(normalizedStations.map((station) => station.anchorsFree)),
    activeStationsCount: normalizedStations.length,
    criticalStationsCount: normalizedStations.filter(hasNoAvailability).length,
    health,
    briefing,
    distribution: buildHomeDistribution(normalizedStations),
    topCriticalDistricts: buildLiveCriticalDistricts(
      normalizedStations,
      districtNamesByStationId,
      fallbackCriticalDistricts,
    ),
  };
}
