import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { inputValidator } from './input-validator';
import { withCache } from '@/lib/cache/cache';
import { logger } from '@/lib/logger';
import { buildStationDistrictMap } from '@/lib/districts';
import { fetchDistrictCollection } from '@/lib/districts.server';
import { getInstanceConfig } from '@/lib/instance-config';
import { rankings, type StationHistory, type Day } from '@/lib/press';
import { loadPressCalendar } from '@/lib/press-calendar.server';
import { getCityEventPath, matchCityEventForPeriod } from '@/lib/city-events';
import { isGrowthCity } from '@/lib/growth-city';

export const getPressYear = createServerFn({ method: 'GET' })
  .validator(
    inputValidator(
      z.union([
        z.number().int().min(1900).max(2100),
        z.object({
          year: z.number().int().min(1900).max(2100),
          date: z.string().max(10),
          full: z.boolean(),
          mode: z.enum(['archive', 'special', 'rankings']),
        }),
      ]),
    ),
  )
  .handler(async ({ data }) => {
    const year = typeof data === 'number' ? data : data.year;
    const config = getInstanceConfig();
    const calendarPromise =
      typeof data !== 'number' && data.mode === 'rankings'
        ? Promise.resolve({ events: [], unavailable: [] })
        : loadPressCalendar(year);
    // DailyStationStat groups recordedAt by UTC day.
    const today = new Date().toISOString().slice(0, 10);
    const stats = await withCache(
      `press:v3:${config.id}:${year}:${today}`,
      3600,
      async () => {
        const { prisma } = await import('@/lib/db');
        const start = `${year}-01-01`;
        const end = `${year + 1}-01-01`;
        type Station = StationHistory & { lat: number; lon: number };
        const [daily, stations, geo] = await Promise.all([
          prisma.$queryRaw<Day[]>`
          SELECT to_char("bucketDate",'YYYY-MM-DD') AS date,
            100.0::float8 * avg(("bikesMin"=0 OR "anchorsMin"=0)::int) AS rate
          FROM "DailyStationStat"
          WHERE "bucketDate" >= ${start}::date AND "bucketDate" < LEAST(${end}::date,${today}::date)
            AND "sampleCount">0
          GROUP BY "bucketDate" ORDER BY "bucketDate"`,
          prisma.$queryRaw<Station[]>`
          SELECT s.id,s.name,s.lat,s.lon,
            array_agg(EXTRACT(DOY FROM "bucketDate")::int) AS observed,
            COALESCE(array_agg(EXTRACT(DOY FROM "bucketDate")::int)
              FILTER (WHERE "bikesMin"=0 OR "anchorsMin"=0), ARRAY[]::int[]) AS affected
          FROM "DailyStationStat" d JOIN "Station" s ON d."stationId"=s.id
          WHERE "bucketDate" >= ${start}::date AND "bucketDate" < LEAST(${end}::date,${today}::date)
            AND "sampleCount">0
          GROUP BY s.id`,
          fetchDistrictCollection().catch(() => null),
        ]);
        const map = geo
          ? buildStationDistrictMap(stations, geo)
          : new Map<string, string>();
        return {
          daily,
          affected: stations
            .filter((s) => s.affected.length)
            .map((s) => ({
              name: s.name,
              district: map.get(s.id) ?? null,
              days: s.affected,
            })),
          ...rankings(stations, map),
          generated: new Date().toISOString(),
          unmapped: stations.length - map.size,
        };
      },
    ).catch((error: unknown) => {
      logger.warn('press.history_unavailable', { year, error: String(error) });
      return null;
    });
    const calendar = await calendarPromise;
    const growthCity = isGrowthCity();
    const requested = typeof data === 'number' ? null : data;
    const date = requested?.date || stats?.daily.at(-1)?.date || today;
    const ordinal = 1 + (Date.parse(date) - Date.UTC(year, 0, 1)) / 86400000;
    const affected =
      stats?.affected
        .filter((s) => s.days.includes(ordinal))
        .map(({ name, district }) => ({ name, district })) ?? [];
    const events = calendar.events
      .filter(
        (event) =>
          !requested ||
          requested.full ||
          !event.contextual ||
          (event.from <= date && date <= event.to),
      )
      .map((event) => {
        const cityEvent = growthCity ? matchCityEventForPeriod(event) : null;
        return {
          ...event,
          cityEventPath: cityEvent
            ? getCityEventPath(cityEvent.year, cityEvent.slug)
            : null,
        };
      });
    return {
      ...calendar,
      events,
      stats: stats
        ? {
            daily: stats.daily,
            stations: stats.stations,
            districts: stats.districts,
            unmapped: stats.unmapped,
            generated: stats.generated,
          }
        : null,
      affected,
    };
  });
