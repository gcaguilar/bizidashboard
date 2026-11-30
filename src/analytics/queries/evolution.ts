import { Prisma } from '@/generated/prisma/client';
import type { EvolutionDailyRow, EvolutionStationMeta } from '@/lib/evolution-model';
import { prisma } from '@/lib/db';
import { fetchStations } from '@/lib/data-fetcher';

/**
 * Consultas del timelapse. Solo se usan desde server functions: `DailyStationStat`
 * guarda el agregado diario por estación de forma permanente, mientras que el
 * histórico crudo (`StationStatus`) se retiene 40 días. Si una instalación nueva
 * aún no tiene rollups diarios, se cae al agregado horario (365 días).
 */

export type EvolutionCoverage = {
  firstDay: string | null;
  lastDay: string | null;
  dayCount: number;
  stationCount: number;
  source: 'daily' | 'hourly' | 'none';
};

type RawRow = {
  stationId: string;
  day: string | Date;
  bikesAvg: number;
  anchorsAvg: number;
  bikesMin: number;
  bikesMax: number;
  anchorsMin: number;
  anchorsMax: number;
  occupancyAvg: number;
  sampleCount: number;
};

type RawCoverage = {
  firstDay: string | Date | null;
  lastDay: string | Date | null;
  dayCount: number;
  stationCount: number;
};

function toNumber(value: unknown): number {
  const parsed = typeof value === 'bigint' ? Number(value) : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function dayKey(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function normalizeRow(row: RawRow): EvolutionDailyRow {
  return {
    stationId: String(row.stationId),
    day: dayKey(row.day) ?? '',
    bikesAvg: toNumber(row.bikesAvg),
    anchorsAvg: toNumber(row.anchorsAvg),
    bikesMin: toNumber(row.bikesMin),
    bikesMax: toNumber(row.bikesMax),
    anchorsMin: toNumber(row.anchorsMin),
    anchorsMax: toNumber(row.anchorsMax),
    occupancyAvg: toNumber(row.occupancyAvg),
    sampleCount: toNumber(row.sampleCount),
  };
}

function normalizeCoverage(row: RawCoverage | undefined, source: 'daily' | 'hourly'): EvolutionCoverage {
  return {
    firstDay: dayKey(row?.firstDay),
    lastDay: dayKey(row?.lastDay),
    dayCount: toNumber(row?.dayCount),
    stationCount: toNumber(row?.stationCount),
    source,
  };
}

export async function getEvolutionStations(): Promise<EvolutionStationMeta[]> {
  const stations = await prisma.station.findMany({
    select: { id: true, name: true, lat: true, lon: true, capacity: true, isActive: true },
    orderBy: { name: 'asc' },
  });

  return stations.map((station) => ({
    id: station.id,
    name: station.name,
    lat: station.lat,
    lon: station.lon,
    capacity: station.capacity,
    isActive: station.isActive,
  }));
}

async function readDailyCoverage(): Promise<EvolutionCoverage> {
  const rows = await prisma.$queryRaw<RawCoverage[]>(Prisma.sql`
    SELECT
      MIN("bucketDate") AS "firstDay",
      MAX("bucketDate") AS "lastDay",
      COUNT(DISTINCT "bucketDate")::int AS "dayCount",
      COUNT(DISTINCT "stationId")::int AS "stationCount"
    FROM "DailyStationStat"
  `);
  return normalizeCoverage(rows[0], 'daily');
}

async function readHourlyCoverage(): Promise<EvolutionCoverage> {
  const rows = await prisma.$queryRaw<RawCoverage[]>(Prisma.sql`
    SELECT
      MIN(DATE_TRUNC('day', "bucketStart")) AS "firstDay",
      MAX(DATE_TRUNC('day', "bucketStart")) AS "lastDay",
      COUNT(DISTINCT DATE_TRUNC('day', "bucketStart"))::int AS "dayCount",
      COUNT(DISTINCT "stationId")::int AS "stationCount"
    FROM "HourlyStationStat"
  `);
  return normalizeCoverage(rows[0], 'hourly');
}

export async function getEvolutionCoverage(): Promise<EvolutionCoverage> {
  try {
    const daily = await readDailyCoverage();
    if (daily.dayCount > 0) return daily;
  } catch {
    // Tabla aún no creada o motor SQL no soportado: se prueba con horarios.
  }

  try {
    const hourly = await readHourlyCoverage();
    if (hourly.dayCount > 0) return hourly;
  } catch {
    // Sin rollups: el estado en vivo cerrará la serie con un único fotograma.
  }

  return { firstDay: null, lastDay: null, dayCount: 0, stationCount: 0, source: 'none' };
}

async function readDailyRows(start: Date, endExclusive: Date): Promise<EvolutionDailyRow[]> {
  const rows = await prisma.$queryRaw<RawRow[]>(Prisma.sql`
    SELECT
      "stationId",
      TO_CHAR("bucketDate", 'YYYY-MM-DD') AS day,
      "bikesMin", "bikesMax", "bikesAvg",
      "anchorsMin", "anchorsMax", "anchorsAvg",
      "occupancyAvg", "sampleCount"
    FROM "DailyStationStat"
    WHERE "bucketDate" >= ${start}::timestamp
      AND "bucketDate" < ${endExclusive}::timestamp
    ORDER BY day ASC, "stationId" ASC
  `);
  return rows.map(normalizeRow);
}

async function readHourlyRows(start: Date, endExclusive: Date): Promise<EvolutionDailyRow[]> {
  const rows = await prisma.$queryRaw<RawRow[]>(Prisma.sql`
    SELECT
      "stationId",
      TO_CHAR(DATE_TRUNC('day', "bucketStart"), 'YYYY-MM-DD') AS day,
      MIN("bikesMin") AS "bikesMin",
      MAX("bikesMax") AS "bikesMax",
      SUM("bikesAvg" * "sampleCount") / NULLIF(SUM("sampleCount"), 0) AS "bikesAvg",
      MIN("anchorsMin") AS "anchorsMin",
      MAX("anchorsMax") AS "anchorsMax",
      SUM("anchorsAvg" * "sampleCount") / NULLIF(SUM("sampleCount"), 0) AS "anchorsAvg",
      AVG("occupancyAvg") AS "occupancyAvg",
      SUM("sampleCount") AS "sampleCount"
    FROM "HourlyStationStat"
    WHERE "bucketStart" >= ${start}::timestamp
      AND "bucketStart" < ${endExclusive}::timestamp
    GROUP BY 1, 2
    ORDER BY 2 ASC, 1 ASC
  `);
  return rows.map(normalizeRow);
}

export async function getEvolutionDailyRows(
  start: Date,
  endExclusive: Date
): Promise<EvolutionDailyRow[]> {
  try {
    const rows = await readDailyRows(start, endExclusive);
    if (rows.length > 0) return rows;
  } catch {
    // Sin tabla diaria: usa el agregado horario cuando esté disponible.
  }

  try {
    return await readHourlyRows(start, endExclusive);
  } catch {
    return [];
  }
}

/** Estado actual por estación, para cerrar el último fotograma con datos reales. */
export async function getEvolutionLiveStationRows(): Promise<EvolutionDailyRow[]> {
  try {
    const { stations } = await fetchStations();
    const day = new Date().toISOString().slice(0, 10);

    return stations
      .filter((station) => Number.isFinite(station.lat) && Number.isFinite(station.lon))
      .map((station) => ({
        stationId: station.id,
        day,
        bikesAvg: station.bikesAvailable,
        anchorsAvg: station.anchorsFree,
        bikesMin: station.bikesAvailable,
        bikesMax: station.bikesAvailable,
        anchorsMin: station.anchorsFree,
        anchorsMax: station.anchorsFree,
        occupancyAvg: station.capacity > 0 ? station.bikesAvailable / station.capacity : 0,
        sampleCount: 1,
      }));
  } catch {
    return [];
  }
}
