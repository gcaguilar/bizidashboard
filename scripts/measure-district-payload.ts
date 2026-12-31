/**
 * Medición reproducible del payload serializado de barrios con un censo
 * sintético (15 barrios × 18 estaciones = 270 estaciones, tamaño comparable a
 * la red de Zaragoza). No usa base de datos ni build global.
 *
 * Uso: bunx tsx scripts/measure-district-payload.ts
 */
import {
  buildDistrictMapStationRows,
  compactDistrictRows,
} from '../src/lib/district-directory';
import type { DistrictSeoRow } from '../src/lib/seo-districts';

const districts: DistrictSeoRow[] = Array.from({ length: 15 }, (_, districtIndex) => {
  const stations = Array.from({ length: 18 }, (_, stationIndex) => ({
    stationId: `s-${districtIndex}-${stationIndex}`,
    stationName: `Estación ${districtIndex} ${stationIndex}`,
    bikesAvailable: 5 + ((districtIndex + stationIndex) % 10),
    anchorsFree: 6 + ((districtIndex + stationIndex) % 7),
    capacity: 20,
    turnoverScore: 10 + stationIndex,
    availabilityRisk: 1.5,
    lat: 41.6 + districtIndex * 0.001,
    lon: -0.9 + stationIndex * 0.001,
    recordedAt: '2026-12-30T11:58:00.000Z',
    turnoverAvailable: true,
    availabilityAvailable: true,
  }));
  return {
    slug: `distrito-${districtIndex + 1}`,
    name: `Distrito ${districtIndex + 1}`,
    stationCount: stations.length,
    bikesAvailable: 180,
    anchorsFree: 200,
    capacity: 360,
    avgTurnover: 80,
    avgAvailabilityRisk: 2.5,
    topStations: stations.slice(0, 6),
    stations,
  };
});

const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value));
const rawHub = { districts };
const compactHub = {
  districts: compactDistrictRows(districts),
  mapStations: buildDistrictMapStationRows(districts),
};
const rawDetail = { district: districts[0], districts };
const compactDetail = {
  district: districts[0],
  districts: compactDistrictRows(districts),
};

console.log(
  JSON.stringify(
    {
      syntheticFixture: '15 distritos × 18 estaciones (270 estaciones)',
      stations: districts.reduce((sum, row) => sum + (row.stations?.length ?? 0), 0),
      hub: {
        beforeBytes: bytes(rawHub),
        afterBytes: bytes(compactHub),
        savedBytes: bytes(rawHub) - bytes(compactHub),
      },
      detail: {
        beforeBytes: bytes(rawDetail),
        afterBytes: bytes(compactDetail),
        savedBytes: bytes(rawDetail) - bytes(compactDetail),
      },
    },
    null,
    2,
  ),
);
