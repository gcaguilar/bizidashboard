import {
  getStationGlobalMetrics,
  getStationTimeBandMetrics,
  getCriticalEpisodes,
  getStationDistanceMatrix,
} from '@/analytics/queries/rebalancing';
import { getStationsWithLatestStatus, getStationPatternsBulk } from '@/analytics/queries/read';
import { buildStationDistrictMap } from '@/lib/districts';
import { fetchDistrictCollection } from '@/lib/districts.server';
import { withCache, withStaleCache } from '@/lib/cache/cache';
import { CacheTTL } from '@/lib/cache/config';

import { inferStationType } from '@/lib/station-typology';
import { getTargetBand, getCurrentTimeBand } from '@/lib/target-bands';
import { getLocalHour } from '@/analytics/time-buckets';
import { classifyStation, precomputeRotationPercentiles } from '@/lib/station-classifier';
import { assessStationRisk } from '@/lib/rebalancing-prediction';
import { buildNetworkContext } from '@/lib/rebalancing-network';
import { decideAction } from '@/lib/rebalancing-engine';
import { computeTransfers, DEFAULT_LOGISTICS_CONFIG } from '@/lib/rebalancing-matching';
import { computeReportImpact } from '@/lib/rebalancing-impact';

import type { RebalancingReport, StationDiagnostic } from '@/types/rebalancing';

const NEARBY_RADIUS_METERS = 500;

/**
 * Version ligera para la tabla del dashboard. Cada diagnostico arrastra todos
 * los vecinos a menos de 3 km (decenas por estacion) y las metricas por franja,
 * que la UI no lee: solo muestra cuantas estaciones hay en 500 m. Quitarlos
 * reduce el JSON varias veces, y con el el coste de leerlo de Redis,
 * serializarlo, descargarlo y parsearlo en el cliente.
 */
export function compactRebalancingReport(report: RebalancingReport): RebalancingReport {
  return {
    ...report,
    diagnostics: report.diagnostics.map((diagnostic) => ({
      ...diagnostic,
      timeBandMetrics: [],
      network: {
        ...diagnostic.network,
        nearbyStationCount: diagnostic.network.nearbyStations.filter(
          (neighbor) => neighbor.distanceMeters <= NEARBY_RADIUS_METERS
        ).length,
        nearbyStations: [],
      },
    })),
  };
}

export async function buildRebalancingReport(options: {
  days?: number;
  district?: string | null;
} = {}): Promise<RebalancingReport> {
  const days = options.days ?? 15;
  const cacheKey = `rebalancing-report:v2:days=${days}:base`;

  // El informe base agrega 15 dias de snapshots (millones de filas). Se sirve
  // con stale-while-revalidate: entre 5 minutos y 6 horas se devuelve la
  // version anterior al instante y se recalcula en segundo plano, en lugar de
  // bloquear la peticion durante decenas de segundos. El hard TTL es amplio a
  // proposito: el job `rebalancing-prewarm` refresca la entrada cada 15
  // minutos, asi que un usuario nunca deberia pagar el computo en su request
  // (ni siquiera tras un despliegue o una noche sin trafico).
  const baseReport = await withStaleCache(cacheKey, { softTtlSeconds: 300, hardTtlSeconds: 21_600 }, async () => {
    // 1. Parallel fetch
    const [
      stations,
      globalMetricsMap,
      timeBandMetricsMap,
      episodesMap,
      districtsCollection,
    ] = await Promise.all([
      getStationsWithLatestStatus(),
      // Ambas leen `HourlyStationStat`, que solo cambia con el rollup horario:
      // se cachean aparte para que el prewarm de cada 15 minutos (que si
      // necesita refrescar el estado en vivo) no las recalcule cada vez.
      withCache(`rebalancing:global-metrics:days=${days}`, CacheTTL.HISTORICAL, () =>
        getStationGlobalMetrics(days)
      ),
      withCache(`rebalancing:time-band-metrics:v2:days=${days}`, CacheTTL.HISTORICAL, () =>
        getStationTimeBandMetrics(days)
      ),
      getCriticalEpisodes(days),
      fetchDistrictCollection().catch(() => null),
    ]);

    const stationIds = stations.map((s) => s.id);
    const patternsBulk = await getStationPatternsBulk(stationIds);

    // Group patterns by station for faster access
    const patternsByStation = new Map<string, typeof patternsBulk>();
    for (const p of patternsBulk) {
      if (!patternsByStation.has(p.stationId)) {
        patternsByStation.set(p.stationId, []);
      }
      patternsByStation.get(p.stationId)!.push(p);
    }

    const stationDistrictMap = districtsCollection
      ? buildStationDistrictMap(
          stations.map((s) => ({ id: s.id, lon: s.lon, lat: s.lat })),
          districtsCollection
        )
      : new Map<string, string>();

    // 2. Build distance matrix
    const stationCoords = stations.map(s => ({ id: s.id, lat: s.lat, lon: s.lon }));
    const distanceMatrix = getStationDistanceMatrix(stationCoords, DEFAULT_LOGISTICS_CONFIG.maxTransferDistanceMeters);

    const now = new Date();
    const currentHour = getLocalHour(now);
    const currentTimeBand = getCurrentTimeBand(currentHour);

    // Build fallback metrics from live snapshot when no hourly rollup data exists
    if (Object.keys(globalMetricsMap).length === 0) {
      for (const station of stations) {
        const occ = station.capacity > 0 ? station.bikesAvailable / station.capacity : 0;
        globalMetricsMap[station.id] = {
          occupancyAvg: occ,
          pctTimeEmpty: occ === 0 ? 1 : 0,
          pctTimeFull: occ >= 1 ? 1 : 0,
          rotation: 0,
          rotationPerBike: 0,
          persistenceProxy: 0,
          criticalEpisodeAvgMinutes: 0,
          netImbalance: 0,
          variability: 0,
          unsatisfiedDemandProxy: 0,
        };
      }
    }

    // Pre-compute rotation percentiles once (avoids sorting allRotations per station)
    const rotationPercentiles = precomputeRotationPercentiles(globalMetricsMap);
    const diagnostics: StationDiagnostic[] = [];

    // 3. Process each station
    for (const station of stations) {
      const globalMetrics = globalMetricsMap[station.id];
      if (!globalMetrics) continue; // Skip if no data

      const timeBandMetrics = timeBandMetricsMap[station.id] || [];
      const episodes = episodesMap[station.id];
      if (episodes) {
        globalMetrics.criticalEpisodeAvgMinutes = (episodes.avgEmptyEpisodeMinutes + episodes.avgFullEpisodeMinutes) / 2;
      }

      const patterns = patternsByStation.get(station.id) || [];
      const districtName = stationDistrictMap.get(station.id) ?? null;

      // Type & Band
      const { type: inferredType } = inferStationType(patterns);
      const targetBand = getTargetBand(inferredType, currentTimeBand);

      // Classification
      const { classification, reasons: classificationReasons } = classifyStation(
        station.capacity,
        station.bikesAvailable,
        station.anchorsFree,
        globalMetrics,
        timeBandMetrics,
        targetBand,
        globalMetricsMap,
        rotationPercentiles[station.id]
      );

      // Risk Assessment
      const risk = assessStationRisk(station, patterns, timeBandMetrics, targetBand, now);

      // Network Context
      const rawNeighbors = distanceMatrix.get(station.id) || [];
      const network = buildNetworkContext(station.id, station.capacity > 0 ? station.bikesAvailable / station.capacity : 0, rawNeighbors, globalMetricsMap);

      // Action Decision
      const partialDiag: Partial<StationDiagnostic> = {
        stationId: station.id,
        capacity: station.capacity,
        currentBikes: station.bikesAvailable,
        risk,
        classification,
        network,
        targetBand,
        currentTimeBand,
      };

      const { actionGroup, urgency, reasons: actionReasons, priorityScore } = decideAction(partialDiag);

      diagnostics.push({
        stationId: station.id,
        stationName: station.name,
        districtName,
        capacity: station.capacity,
        currentBikes: station.bikesAvailable,
        currentAnchors: station.anchorsFree,
        currentOccupancy: station.capacity > 0 ? station.bikesAvailable / station.capacity : 0,
        inferredType,
        classification,
        classificationReasons,
        globalMetrics,
        timeBandMetrics,
        targetBand,
        currentTimeBand,
        risk,
        network,
        actionGroup,
        actionReasons,
        urgency,
        priorityScore,
      });
    }

    // 4. Match Transfers
    const transfers = computeTransfers(diagnostics, stationCoords, DEFAULT_LOGISTICS_CONFIG);

    // 5. Compute Impact & KPIs
    const { kpis, baselineComparison } = computeReportImpact(diagnostics, transfers);

    diagnostics.sort((a, b) => b.priorityScore - a.priorityScore);
    const summary = {
      totalStations: diagnostics.length,
      byClassification: {
        overstock: diagnostics.filter((d) => d.classification === 'overstock').length,
        deficit: diagnostics.filter((d) => d.classification === 'deficit').length,
        peak_saturation: diagnostics.filter((d) => d.classification === 'peak_saturation').length,
        peak_emptying: diagnostics.filter((d) => d.classification === 'peak_emptying').length,
        balanced: diagnostics.filter((d) => d.classification === 'balanced').length,
        data_review: diagnostics.filter((d) => d.classification === 'data_review').length,
      },
      byAction: {
        donor: diagnostics.filter((d) => d.actionGroup === 'donor').length,
        receptor: diagnostics.filter((d) => d.actionGroup === 'receptor').length,
        peak_remove: diagnostics.filter((d) => d.actionGroup === 'peak_remove').length,
        peak_fill: diagnostics.filter((d) => d.actionGroup === 'peak_fill').length,
        stable: diagnostics.filter((d) => d.actionGroup === 'stable').length,
        review: diagnostics.filter((d) => d.actionGroup === 'review').length,
      },
      criticalUrgencyCount: diagnostics.filter((d) => d.urgency === 'critical').length,
      highUrgencyCount: diagnostics.filter((d) => d.urgency === 'high').length,
      stationsWithTransfer: new Set(transfers.flatMap((t) => [t.originStationId, t.destinationStationId])).size,
    };

    return {
      generatedAt: now.toISOString(),
      modelVersion: 'historical-baseline-v1-rebalancing',
      analysisWindowDays: days,
      districtFilter: options.district ?? null,
      summary,
      diagnostics,
      transfers,
      kpis,
      baselineComparison,
    };
  });

  if (!options.district || options.district === 'all') {
    return { ...baseReport, districtFilter: null };
  }

  const diagnostics = baseReport.diagnostics.filter((d) => d.districtName === options.district);
  const stationSet = new Set(diagnostics.map((d) => d.stationId));
  const transfers = baseReport.transfers.filter(
    (t) => stationSet.has(t.originStationId) || stationSet.has(t.destinationStationId)
  );

  const summary = {
    totalStations: diagnostics.length,
    byClassification: {
      overstock: diagnostics.filter((d) => d.classification === 'overstock').length,
      deficit: diagnostics.filter((d) => d.classification === 'deficit').length,
      peak_saturation: diagnostics.filter((d) => d.classification === 'peak_saturation').length,
      peak_emptying: diagnostics.filter((d) => d.classification === 'peak_emptying').length,
      balanced: diagnostics.filter((d) => d.classification === 'balanced').length,
      data_review: diagnostics.filter((d) => d.classification === 'data_review').length,
    },
    byAction: {
      donor: diagnostics.filter((d) => d.actionGroup === 'donor').length,
      receptor: diagnostics.filter((d) => d.actionGroup === 'receptor').length,
      peak_remove: diagnostics.filter((d) => d.actionGroup === 'peak_remove').length,
      peak_fill: diagnostics.filter((d) => d.actionGroup === 'peak_fill').length,
      stable: diagnostics.filter((d) => d.actionGroup === 'stable').length,
      review: diagnostics.filter((d) => d.actionGroup === 'review').length,
    },
    criticalUrgencyCount: diagnostics.filter((d) => d.urgency === 'critical').length,
    highUrgencyCount: diagnostics.filter((d) => d.urgency === 'high').length,
    stationsWithTransfer: diagnostics.filter((d) =>
      transfers.some(
        (t) => t.originStationId === d.stationId || t.destinationStationId === d.stationId
      )
    ).length,
  };

  return {
    ...baseReport,
    districtFilter: options.district,
    diagnostics,
    transfers,
    summary,
  };
}
