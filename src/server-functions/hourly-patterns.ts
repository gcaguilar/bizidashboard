import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { Prisma } from '@/generated/prisma/client';
import { demandPerRow } from '@/analytics/queries/demand-sql';
import { localDow, localHour } from '@/analytics/queries/local-time-sql';
import { withCache } from '@/lib/cache/cache';
import { getRollupVersion } from '@/lib/cache/rollup-version';
import { prisma } from '@/lib/db';
import { getInstanceTimezone } from '@/lib/instance-config';
import { inputValidator } from '@/server-functions/input-validator';
import {
  buildHourlyPatternsModel,
  emptyHourlyRawData,
  type HourlyCoverageRaw,
  type HourlyDayType,
  type HourlyDayTypeRawRow,
  type HourlyHeatmapRawRow,
  type HourlyPatternsModel,
  type HourlyPeriodDays,
  type HourlyRawData,
  type HourlyRawRow,
  type HourlyStationRawRow,
} from '@/app/estadisticas/horarios/_components/hourly-model';

const HourlyParamsSchema = z
  .object({
    periodo: z.enum(['7', '14', '30']).optional(),
  })
  .default({});

const CACHE_TTL_SECONDS = 300;

function toNumber(value: unknown): number {
  const parsed = typeof value === 'bigint' ? Number(value) : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toIsoOrNull(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const date =
    value instanceof Date
      ? value
      : typeof value === 'string' || typeof value === 'number'
        ? new Date(value)
        : null;
  return !date || Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function toText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  return '';
}

function normalizeHourlyRows(rows: Array<Record<string, unknown>>): HourlyRawRow[] {
  return rows.map((row) => ({
    hour: toNumber(row.hour),
    occupancyAvg: toNumber(row.occupancyAvg),
    bikesAvg: toNumber(row.bikesAvg),
    anchorsAvg: toNumber(row.anchorsAvg),
    demandAvg: toNumber(row.demandAvg),
    sampleCount: toNumber(row.sampleCount),
  }));
}

async function loadRawHourlyPatterns(days: HourlyPeriodDays): Promise<HourlyRawData> {
  const timeZone = getInstanceTimezone();
  const localDate = Prisma.sql`(("bucketStart" AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone}::text)::date`;

  const [hourlyRows, dayTypeRows, heatmapRows, stationRows, coverageRows] = await Promise.all([
    prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT
        ${localHour()} AS hour,
        COALESCE(AVG("occupancyAvg"), 0) AS "occupancyAvg",
        COALESCE(AVG("bikesAvg"), 0) AS "bikesAvg",
        COALESCE(AVG("anchorsAvg"), 0) AS "anchorsAvg",
        COALESCE(AVG(${demandPerRow()}), 0) AS "demandAvg",
        COALESCE(SUM("sampleCount"), 0)::int AS "sampleCount"
      FROM "HourlyStationStat"
      WHERE "bucketStart" >= NOW() - INTERVAL '1 day' * ${days}
      GROUP BY 1
      ORDER BY 1 ASC
    `,
    prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT
        CASE WHEN ${localDow()} IN (0, 6) THEN 'weekend' ELSE 'weekday' END AS "dayType",
        ${localHour()} AS hour,
        COALESCE(AVG("occupancyAvg"), 0) AS "occupancyAvg",
        COALESCE(AVG("bikesAvg"), 0) AS "bikesAvg",
        COALESCE(AVG("anchorsAvg"), 0) AS "anchorsAvg",
        COALESCE(AVG(${demandPerRow()}), 0) AS "demandAvg",
        COALESCE(SUM("sampleCount"), 0)::int AS "sampleCount"
      FROM "HourlyStationStat"
      WHERE "bucketStart" >= NOW() - INTERVAL '1 day' * ${days}
      GROUP BY 1, 2
      ORDER BY 1 ASC, 2 ASC
    `,
    prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT
        ${localDow()} AS "dayOfWeek",
        ${localHour()} AS hour,
        COALESCE(AVG("occupancyAvg"), 0) AS "occupancyAvg",
        COALESCE(AVG("bikesAvg"), 0) AS "bikesAvg",
        COALESCE(AVG("anchorsAvg"), 0) AS "anchorsAvg",
        COALESCE(AVG(${demandPerRow()}), 0) AS "demandAvg",
        COALESCE(SUM("sampleCount"), 0)::int AS "sampleCount"
      FROM "HourlyStationStat"
      WHERE "bucketStart" >= NOW() - INTERVAL '1 day' * ${days}
      GROUP BY 1, 2
      ORDER BY 1 ASC, 2 ASC
    `,
    prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT
        h."stationId" AS "stationId",
        s.name AS "stationName",
        s.capacity AS "capacity",
        COALESCE(AVG(h."occupancyAvg"), 0) AS "occupancyAvg",
        COALESCE(AVG(h."bikesAvg"), 0) AS "bikesAvg",
        COALESCE(AVG(h."anchorsAvg"), 0) AS "anchorsAvg",
        COALESCE(AVG(${demandPerRow('h')}), 0) AS "demandAvg",
        COALESCE(AVG(CASE WHEN h."bikesMax" <= 0 THEN 1.0 ELSE 0.0 END), 0) AS "emptyShare",
        COALESCE(AVG(CASE WHEN h."anchorsMax" <= 0 THEN 1.0 ELSE 0.0 END), 0) AS "fullShare",
        COALESCE(SUM(h."sampleCount"), 0)::int AS "sampleCount"
      FROM "HourlyStationStat" h
      JOIN "Station" s ON s.id = h."stationId"
      WHERE h."bucketStart" >= NOW() - INTERVAL '1 day' * ${days}
      GROUP BY h."stationId", s.name, s.capacity
    `,
    prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT
        MIN("bucketStart") AS "firstAt",
        MAX("bucketStart") AS "lastAt",
        COUNT(DISTINCT ${localDate})::int AS "observedDays",
        COUNT(DISTINCT "stationId")::int AS "observedStations",
        COALESCE(SUM("sampleCount"), 0)::int AS "sampleCount",
        COUNT(*)::int AS "bucketCount"
      FROM "HourlyStationStat"
      WHERE "bucketStart" >= NOW() - INTERVAL '1 day' * ${days}
    `,
  ]);

  const coverageRow = coverageRows[0] ?? {};
  const coverage: HourlyCoverageRaw = {
    firstAt: toIsoOrNull(coverageRow.firstAt),
    lastAt: toIsoOrNull(coverageRow.lastAt),
    observedDays: toNumber(coverageRow.observedDays),
    observedStations: toNumber(coverageRow.observedStations),
    sampleCount: toNumber(coverageRow.sampleCount),
    bucketCount: toNumber(coverageRow.bucketCount),
  };

  const byDayType: HourlyDayTypeRawRow[] = dayTypeRows.map((row) => ({
    ...normalizeHourlyRows([row])[0],
    dayType: (row.dayType === 'weekend' ? 'weekend' : 'weekday') as HourlyDayType,
  }));

  const heatmap: HourlyHeatmapRawRow[] = heatmapRows.map((row) => ({
    ...normalizeHourlyRows([row])[0],
    dayOfWeek: toNumber(row.dayOfWeek),
  }));

  const stations: HourlyStationRawRow[] = stationRows.map((row) => ({
    stationId: toText(row.stationId),
    stationName: toText(row.stationName) || toText(row.stationId),
    capacity: toNumber(row.capacity),
    occupancyAvg: toNumber(row.occupancyAvg),
    bikesAvg: toNumber(row.bikesAvg),
    anchorsAvg: toNumber(row.anchorsAvg),
    demandAvg: toNumber(row.demandAvg),
    emptyShare: toNumber(row.emptyShare),
    fullShare: toNumber(row.fullShare),
    sampleCount: toNumber(row.sampleCount),
  }));

  return {
    coverage,
    hourly: normalizeHourlyRows(hourlyRows),
    byDayType,
    heatmap,
    stations,
  };
}

/**
 * Datos exclusivos de `/estadisticas/horarios`: perfiles de 24 h por tipo de
 * día (laborable / fin de semana), heatmap semanal día×hora y estaciones con
 * más actividad o riesgo de disponibilidad. Se apoya en `HourlyStationStat`
 * (rollup horario) y respeta la zona local de la instancia.
 */
export const getHourlyPatternsData = createServerFn({ method: 'GET' })
  .validator(inputValidator(HourlyParamsSchema))
  .handler(async ({ data }: { data: { periodo?: '7' | '14' | '30' } }): Promise<HourlyPatternsModel> => {
    const periodDays = Number(data?.periodo ?? '14') as HourlyPeriodDays;
    const safeDays: HourlyPeriodDays = periodDays === 7 || periodDays === 30 ? periodDays : 14;
    const generatedAt = new Date().toISOString();

    try {
      const version = await getRollupVersion();
      const raw = await withCache(
        `hourly-patterns:v1:days=${safeDays}:rollup=${version}`,
        CACHE_TTL_SECONDS,
        () => loadRawHourlyPatterns(safeDays)
      );
      return buildHourlyPatternsModel({ raw, periodDays: safeDays, generatedAt });
    } catch {
      return buildHourlyPatternsModel({
        raw: emptyHourlyRawData(),
        periodDays: safeDays,
        generatedAt,
      });
    }
  });
