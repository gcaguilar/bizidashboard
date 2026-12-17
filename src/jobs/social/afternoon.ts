/**
 * Slot de tarde (18:30 Europe/Madrid).
 *
 * Prioridad editorial: alerta activa de 3 h, racha critica, "donde dejar la
 * bici" (estaciones que suelen llenarse y estan sin huecos), pico horario con
 * causa y, si no hay nada, pulso de vuelta por distritos. La story solo se
 * salta cuando el snapshot no es fresco; si hay datos, siempre hay publicacion.
 * Salvo en alertas y rachas, anade como dato las estaciones que suelen vaciarse.
 */

import { getCriticalEpisodes } from '@/analytics/queries/rebalancing';
import { getActiveAlerts, getStationsWithLatestStatus } from '@/analytics/queries/read';
import {
  getHourlyNetworkActivityBaseline,
  getLatestCompletedHourMobility,
  getWeekdayEveningProfiles,
} from '@/analytics/queries/social';
import { formatHourMinute } from '@/lib/format';
import { logger } from '@/lib/logger';
import { buildNetworkHealth } from '@/lib/network-health';
import { getServiceCause } from '@/lib/service-calendar';
import {
  aggregateDistrictStats,
  evaluateHourlyActivityAnomaly,
  findNearbyAlternative,
  getSlotDateKey,
  selectEveningStations,
  selectMorningStations,
  topDistrictsByActivity,
} from '@/lib/social/data';
import { buildAfternoonStory } from '@/lib/social/story';
import type { SocialNearbyAlternative, SocialStory } from '@/lib/social/types';

import { loadStationDistrictMap } from './districts';
import {
  aggregateStationProfiles,
  filterCurrentEpisodes,
  getLatestBucketContext,
  getLatestMobilityBucketStart,
  getLatestRecordedAt,
  isLatestMobilityFresh,
  isStationSnapshotFresh,
  mapActiveAlerts,
  mapAfternoonAnomaly,
  mapCriticalEpisodes,
  mapHourlyActivitySamples,
  mapLatestHourDemandRows,
  mapNetworkHealth,
  mapServiceCause,
  mapStationsWithDistricts,
  sumLatestHourActivity,
} from './mappers';
import {
  getRecentStationIds,
  getSameDayStationIds,
  type SocialSlotDataDeps,
} from './shared';

export async function runAfternoonSlot(
  deps: SocialSlotDataDeps
): Promise<SocialStory | null> {
  const { now, config } = deps;
  const dateKey = getSlotDateKey('afternoon', now, config.timezone);
  const rawStations = await getStationsWithLatestStatus();
  const fresh = isStationSnapshotFresh(rawStations, now);

  if (rawStations.length === 0 || !fresh) {
    logger.info('social.afternoon_data_unavailable', {
      dateKey,
      stations: rawStations.length,
      fresh,
    });
    return null;
  }

  const districtByStation = await loadStationDistrictMap(rawStations);
  const stations = mapStationsWithDistricts(rawStations, districtByStation);

  const [
    alerts,
    episodes,
    baselineRows,
    mobility,
    eveningRows,
    recentStationIds,
    sameDayStationIds,
  ] = await Promise.all([
    getActiveAlerts(200),
    getCriticalEpisodes(1),
    getHourlyNetworkActivityBaseline(12, now),
    getLatestCompletedHourMobility(),
    getWeekdayEveningProfiles(),
    getRecentStationIds(deps),
    getSameDayStationIds(deps, dateKey),
  ]);

  if (!isLatestMobilityFresh(mobility, now)) {
    logger.info('social.afternoon_data_unavailable', {
      dateKey,
      reason: 'mobility_stale',
      rows: mobility.length,
    });
    return null;
  }

  const stationNameById = new Map(
    stations.map((station) => [station.id, station.name])
  );

  const bucketStart = getLatestMobilityBucketStart(mobility);
  const dataWindow = bucketStart
    ? `${formatHourMinute(bucketStart, config.timezone)}–${formatHourMinute(now, config.timezone)}`
    : undefined;

  const bucket = getLatestBucketContext(mobility, config.timezone);
  const anomaly = bucket
    ? mapAfternoonAnomaly({
        anomaly: evaluateHourlyActivityAnomaly(
          sumLatestHourActivity(mobility),
          mapHourlyActivitySamples(baselineRows),
          bucket.weekday,
          bucket.hour
        ),
        weekday: bucket.weekday,
        hour: bucket.hour,
      })
    : null;

  const districtStats = aggregateDistrictStats({
    current: mapLatestHourDemandRows(mobility, districtByStation),
    districtByStation,
  });

  const network = mapNetworkHealth(
    buildNetworkHealth({
      stations,
      pipelineHealthy: fresh,
      lastUpdatedAt: getLatestRecordedAt(stations),
      nowIso: now.toISOString(),
      locale: 'es',
    })
  );

  const cause = mapServiceCause(getServiceCause(dateKey));

  const eveningProfiles = aggregateStationProfiles(eveningRows);
  const fullStations = selectEveningStations({
    stations,
    profiles: eveningProfiles,
    limit: 3,
    cohortSize: 40,
    recentStationIds,
    sameDayStationIds,
  });

  // Lado contrario: estaciones que a esta hora suelen vaciarse y estan sin bicis.
  const emptyStations = selectMorningStations({
    stations,
    profiles: eveningProfiles,
    limit: 3,
    cohortSize: 40,
    recentStationIds,
    sameDayStationIds,
  });

  // Primera estacion destacada con un hueco a pie; si ninguna, no se sugiere nada.
  let alternative: SocialNearbyAlternative | null = null;
  for (const station of fullStations.stations) {
    alternative = findNearbyAlternative(station, stations, { kind: 'anchors' });
    if (alternative) {
      break;
    }
  }

  return buildAfternoonStory({
    dateKey,
    network,
    alerts: mapActiveAlerts(alerts, stationNameById, districtByStation),
    episodes: filterCurrentEpisodes(
      mapCriticalEpisodes(episodes, stationNameById, districtByStation),
      stations
    ),
    anomaly,
    fullStations,
    eveningProfiles,
    alternative,
    emptyStations,
    topDistricts: topDistrictsByActivity(districtStats, 3),
    cause,
    dataWindow,
  });
}
