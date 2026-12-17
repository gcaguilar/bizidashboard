import { coalesceSumDemand } from '@/analytics/queries/demand-sql';
import { localHour } from '@/analytics/queries/local-time-sql';
import { withCache } from '@/lib/cache/cache';
import { prisma } from '@/lib/db';
import { getInstanceTimezone } from '@/lib/instance-config';

import { buildWrappedPayload } from './build';
import type { WrappedPayload } from './types';
import { WRAPPED_YEAR } from './types';

const CACHE_KEY = `wrapped:payload:v1:${WRAPPED_YEAR}`;
const CACHE_TTL_SECONDS = 60 * 60;

type RawDailyRow = {
  date: string;
  demand: bigint | number | string;
  avgOccupancy: number | string | null;
  balanceIndex: number | string | null;
  sampleCount: bigint | number | string;
};

type RawHourRow = {
  hour: number | string;
  demand: bigint | number | string;
  activeDays: number | string;
};

type RawStationRow = {
  id: string;
  name: string;
  demand: bigint | number | string;
  activeDays: number | string;
};

function toNumber(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

/**
 * Lectura única del año. Todas las agregaciones viven en la base de datos, que
 * ya tiene los rollups diarios (retención permanente) y horarios (365 días).
 * No se escanean los snapshots crudos, que solo conservan 40 días.
 */
async function readWrappedSource() {
  const yearStart = `${WRAPPED_YEAR}-01-01`;
  const yearEnd = `${WRAPPED_YEAR + 1}-01-01`;
  const generatedAt = new Date().toISOString();

  const [dailyRows, hourRows, stationRows, activeStations] = await Promise.all([
    prisma.$queryRaw<RawDailyRow[]>`
      SELECT
        TO_CHAR("bucketDate", 'YYYY-MM-DD') AS "date",
        ${coalesceSumDemand()}::bigint AS "demand",
        COALESCE(AVG("occupancyAvg"), 0)::float8 AS "avgOccupancy",
        COALESCE(AVG(CASE
          WHEN "occupancyAvg" IS NULL THEN 0.5
          WHEN ABS("occupancyAvg" - 0.5) >= 0.5 THEN 0
          ELSE 1 - (2 * ABS("occupancyAvg" - 0.5))
        END), 0)::float8 AS "balanceIndex",
        COALESCE(SUM("sampleCount"), 0)::bigint AS "sampleCount"
      FROM "DailyStationStat"
      WHERE "bucketDate" >= ${yearStart}::date AND "bucketDate" < ${yearEnd}::date
      GROUP BY "bucketDate"
      ORDER BY "bucketDate" ASC;
    `,
    prisma.$queryRaw<RawHourRow[]>`
      SELECT
        ${localHour()} AS "hour",
        ${coalesceSumDemand()}::bigint AS "demand",
        COUNT(DISTINCT ((("bucketStart" AT TIME ZONE 'UTC') AT TIME ZONE ${getInstanceTimezone()}::text)::date))::int AS "activeDays"
      FROM "HourlyStationStat"
      WHERE "bucketStart" >= ${`${yearStart}T00:00:00Z`}::timestamptz
        AND "bucketStart" < ${`${yearEnd}T00:00:00Z`}::timestamptz
      GROUP BY 1
      ORDER BY 1 ASC;
    `,
    prisma.$queryRaw<RawStationRow[]>`
      SELECT
        s."id" AS "id",
        s."name" AS "name",
        ${coalesceSumDemand('d')}::bigint AS "demand",
        COUNT(DISTINCT d."bucketDate")::int AS "activeDays"
      FROM "DailyStationStat" d
      JOIN "Station" s ON s."id" = d."stationId"
      WHERE d."bucketDate" >= ${yearStart}::date AND d."bucketDate" < ${yearEnd}::date
      GROUP BY s."id", s."name"
      ORDER BY "demand" DESC
      LIMIT 8;
    `,
    prisma.$queryRaw<Array<{ count: bigint | number }>>`
      SELECT COUNT(*)::int AS count FROM "Station" WHERE "isActive" = true;
    `,
  ]);

  const daily = dailyRows.map((row) => ({
    date: row.date,
    demand: toNumber(row.demand),
    avgOccupancy: toNumber(row.avgOccupancy),
    balanceIndex: toNumber(row.balanceIndex),
    sampleCount: toNumber(row.sampleCount),
  }));

  const hourly = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    demandPerDay: 0,
    activeDays: 0,
  }));
  for (const row of hourRows) {
    const hour = toNumber(row.hour);
    const activeDays = toNumber(row.activeDays);
    if (hour < 0 || hour > 23 || activeDays === 0) continue;
    hourly[hour] = {
      hour,
      demandPerDay: toNumber(row.demand) / activeDays,
      activeDays,
    };
  }

  const stations = stationRows.map((row) => ({
    id: row.id,
    name: row.name,
    demand: toNumber(row.demand),
    activeDays: toNumber(row.activeDays),
  }));

  return {
    year: WRAPPED_YEAR,
    coverage: {
      firstDate: daily[0]?.date ?? null,
      lastDate: daily.at(-1)?.date ?? null,
      daysWithData: daily.length,
      activeStations: toNumber(activeStations[0]?.count),
      generatedAt,
    },
    daily,
    hourly,
    stations,
  };
}

/** Payload real, cacheado una hora: el año cambia despacio y el día en curso no es crítico. */
export function getWrappedPayload(): Promise<WrappedPayload> {
  return withCache(CACHE_KEY, CACHE_TTL_SECONDS, async () =>
    buildWrappedPayload(await readWrappedSource(), {
      status: 'ready',
      isSample: false,
    })
  );
}

/** Devuelve el payload vacío cuando la fuente no está disponible (sin inventar cifras). */
export function buildUnavailableWrappedPayload(): WrappedPayload {
  return buildWrappedPayload(
    {
      year: WRAPPED_YEAR,
      coverage: {
        firstDate: null,
        lastDate: null,
        daysWithData: 0,
        activeStations: 0,
        generatedAt: new Date().toISOString(),
      },
      daily: [],
      hourly: Array.from({ length: 24 }, (_, hour) => ({
        hour,
        demandPerDay: 0,
        activeDays: 0,
      })),
      stations: [],
    },
    { status: 'unavailable', isSample: false }
  );
}
