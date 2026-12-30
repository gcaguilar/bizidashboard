import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { withCache } from '@/lib/cache/cache';
import {
  addDaysToCityEventDate,
  CITY_EVENT_CALENDAR,
  CITY_EVENT_TIME_ZONE,
  enumerateCityEventDateKeys,
  getArchiveEditionsForEvent,
  getArchivePeriodsForYear,
  getCityEventBySlug,
  getCityEventYearNotes,
  getCityEventYears,
  getCityEvents,
  getDateKeyInTimeZone,
  getRelatedCityEvents,
  isValidCityEventSlug,
  parseCityEventYear,
  type CityEvent,
} from '@/lib/city-events';
import { buildStationDistrictMap } from '@/lib/districts';
import { fetchDistrictCollection } from '@/lib/districts.server';
import {
  analyzeCityEvent,
  buildCityEventExclusionRanges,
  CITY_EVENT_BASELINE_MAX_WEEKS,
  getCityEventReportMonths,
  getCityEventWeekday,
  type CityEventAnalysis,
  type CityEventDailyRow,
  type CityEventHourlyRow,
  type CityEventStationRow,
} from '@/lib/city-event-analysis';
import { toNumber } from '@/lib/format';
import {
  localizeCityEvent,
  localizeCityEvents,
  localizeEventArchivePeriods,
} from '@/lib/i18n/events-editorial';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/i18n/locales';
import { isGrowthCity } from '@/lib/growth-city';
import { logger } from '@/lib/logger';
import type { Period } from '@/lib/press';
import { inputValidator } from '@/server-functions/input-validator';

const CITY_EVENT_AGGREGATE_TTL_SECONDS = 6 * 60 * 60;
const CITY_EVENT_AGGREGATE_CACHE_VERSION = 'v4';

export type CityEventsIndexYear = {
  year: number;
  note: string | null;
  events: CityEvent[];
  publicHolidayCount: number;
  pendingVerificationCount: number;
};

export type CityEventsIndexData = {
  generatedAt: string;
  hasCalendar: boolean;
  availableYears: number[];
  years: CityEventsIndexYear[];
};

export type CityEventYearData = {
  generatedAt: string;
  requestedYear: string;
  year: number | null;
  hasCalendar: boolean;
  note: string | null;
  events: CityEvent[];
  archivePeriods: Period[];
  availableYears: number[];
};

export type CityEventDetailData = {
  generatedAt: string;
  event: CityEvent;
  analysis: CityEventAnalysis;
  related: CityEvent[];
  archiveEditions: Period[];
  reportMonths: string[];
};

const CityEventsIndexInputSchema = z
  .object({ locale: z.enum(LOCALES).default(DEFAULT_LOCALE) })
  .prefault({});

const CityEventYearInputSchema = z
  .union([
    z.string().trim().max(8),
    z.number().int(),
    z.object({
      year: z.union([z.string().trim().max(8), z.number().int()]).optional(),
      locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
    }),
  ])
  .optional()
  .transform((input) => {
    if (typeof input === 'string' || typeof input === 'number') {
      return { year: input, locale: DEFAULT_LOCALE };
    }
    if (!input) {
      return { year: undefined, locale: DEFAULT_LOCALE };
    }
    return { year: input.year, locale: input.locale ?? DEFAULT_LOCALE };
  });

const CityEventDetailInputSchema = z
  .object({
    year: z.union([z.string().trim().max(8), z.number().int()]).optional(),
    slug: z.string().trim().max(160).optional(),
    locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
  })
  .prefault({});

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const numeric = toNumber(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function toRowNumber(value: unknown): number {
  const numeric = toNumber(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

type RawDailyAggregate = {
  day: unknown;
  demandScore: unknown;
  avgOccupancy: unknown;
  avgBikesAvailable: unknown;
  avgAnchorsAvailable: unknown;
  sampleCount: unknown;
  coveredHours: unknown;
  minHourCoveredStations: unknown;
  coveredStations: unknown;
  expectedStations: unknown;
};

type RawHourlyAggregate = {
  day: unknown;
  hour: unknown;
  bucketStart: unknown;
  demandScore: unknown;
  avgBikesAvailable: unknown;
  avgAnchorsAvailable: unknown;
  avgOccupancy: unknown;
  sampleCount: unknown;
  coveredStations: unknown;
  expectedStations: unknown;
};

type RawStationAggregate = {
  stationId: unknown;
  stationName: unknown;
  lat: unknown;
  lon: unknown;
  day: unknown;
  demandScore: unknown;
  avgBikesAvailable: unknown;
  avgAnchorsAvailable: unknown;
  avgOccupancy: unknown;
  sampleCount: unknown;
  coveredHours: unknown;
};

type CityEventAggregates = {
  dailyRows: CityEventDailyRow[];
  hourlyRows: CityEventHourlyRow[];
  stationRows: CityEventStationRow[];
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function parseAggregatePayload(value: unknown): Record<string, unknown> {
  if (typeof value === 'string') {
    try {
      return asRecord(JSON.parse(value));
    } catch {
      return {};
    }
  }
  return asRecord(value);
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

async function loadCityEventAggregates(
  minDay: string,
  maxDayExclusive: string,
  weekdays: readonly number[],
): Promise<CityEventAggregates> {
  if (weekdays.length === 0) {
    return { dailyRows: [], hourlyRows: [], stationRows: [] };
  }
  const weekdayKey = weekdays.join(',');
  const key = `city-events:${CITY_EVENT_AGGREGATE_CACHE_VERSION}:aggregates:${CITY_EVENT_TIME_ZONE}:${minDay}:${maxDayExclusive}:dow=${weekdayKey}`;
  try {
    return await withCache(
      key,
      CITY_EVENT_AGGREGATE_TTL_SECONDS,
      async () => {
        const [{ prisma }, { coalesceSumDemand }, { Prisma }] = await Promise.all([
          import('@/lib/db'),
          import('@/analytics/queries/demand-sql'),
          import('@/generated/prisma/client'),
        ]);
        const weekdayFilter = Prisma.sql`EXTRACT(DOW FROM ((sc."bucketStart" AT TIME ZONE 'UTC') AT TIME ZONE ${CITY_EVENT_TIME_ZONE}::text))::int IN (${Prisma.join(weekdays)})`;
        const result = await prisma.$queryRaw<Array<{ payload: unknown }>>`
          WITH scoped AS MATERIALIZED (
            SELECT
              "bucketStart",
              "stationId",
              "bikesMin",
              "bikesMax",
              "anchorsMin",
              "anchorsMax",
              "bikesAvg",
              "anchorsAvg",
              "occupancyAvg",
              "sampleCount"
            FROM "HourlyStationStat"
            WHERE "bucketStart" >= ((${minDay}::date::timestamp AT TIME ZONE ${CITY_EVENT_TIME_ZONE}::text) AT TIME ZONE 'UTC')
              AND "bucketStart" < ((${maxDayExclusive}::date::timestamp AT TIME ZONE ${CITY_EVENT_TIME_ZONE}::text) AT TIME ZONE 'UTC')
              AND "sampleCount" > 0
          ),
          hourly AS (
            SELECT
              TO_CHAR((("bucketStart" AT TIME ZONE 'UTC') AT TIME ZONE ${CITY_EVENT_TIME_ZONE}::text)::date, 'YYYY-MM-DD') AS day,
              EXTRACT(HOUR FROM (("bucketStart" AT TIME ZONE 'UTC') AT TIME ZONE ${CITY_EVENT_TIME_ZONE}::text))::int AS hour,
              "bucketStart" AS "bucketStart",
              ${coalesceSumDemand()} AS "demandScore",
              SUM("occupancyAvg" * "sampleCount") AS "occupancyWeighted",
              SUM("bikesAvg" * "sampleCount") AS "bikesWeighted",
              SUM("anchorsAvg" * "sampleCount") AS "anchorsWeighted",
              COALESCE(SUM("sampleCount"), 0)::bigint AS "sampleCount",
              COUNT(DISTINCT "stationId")::int AS "hourCoveredStations"
            FROM scoped
            GROUP BY 1, 2, 3
          ),
          daily AS (
            SELECT
              day,
              COALESCE(SUM("demandScore"), 0) AS "demandScore",
              SUM("occupancyWeighted") / NULLIF(SUM("sampleCount"), 0) AS "avgOccupancy",
              SUM("bikesWeighted") / NULLIF(SUM("sampleCount"), 0) AS "avgBikesAvailable",
              SUM("anchorsWeighted") / NULLIF(SUM("sampleCount"), 0) AS "avgAnchorsAvailable",
              COALESCE(SUM("sampleCount"), 0)::bigint AS "sampleCount",
              COUNT(*)::int AS "coveredHours",
              MIN("hourCoveredStations")::int AS "minHourCoveredStations"
            FROM hourly
            GROUP BY 1
          ),
          day_stations AS (
            SELECT
              TO_CHAR((("bucketStart" AT TIME ZONE 'UTC') AT TIME ZONE ${CITY_EVENT_TIME_ZONE}::text)::date, 'YYYY-MM-DD') AS day,
              COUNT(DISTINCT "stationId")::int AS "coveredStations"
            FROM scoped
            GROUP BY 1
          ),
          network AS (
            SELECT COUNT(*) FILTER (WHERE "isActive")::int AS expected
            FROM "Station"
          ),
          daily_payload AS (
            SELECT
              daily.day,
              daily."demandScore",
              daily."avgOccupancy",
              daily."avgBikesAvailable",
              daily."avgAnchorsAvailable",
              daily."sampleCount",
              daily."coveredHours",
              daily."minHourCoveredStations",
              day_stations."coveredStations",
              network.expected AS "expectedStations"
            FROM daily
            JOIN day_stations ON day_stations.day = daily.day
            CROSS JOIN network
          ),
          hourly_payload AS (
            SELECT
              day,
              hour,
              "bucketStart",
              "demandScore",
              "bikesWeighted" / NULLIF("sampleCount", 0) AS "avgBikesAvailable",
              "anchorsWeighted" / NULLIF("sampleCount", 0) AS "avgAnchorsAvailable",
              "occupancyWeighted" / NULLIF("sampleCount", 0) AS "avgOccupancy",
              "sampleCount",
              "hourCoveredStations" AS "coveredStations",
              network.expected AS "expectedStations"
            FROM hourly
            CROSS JOIN network
          ),
          station_daily AS (
            SELECT
              sc."stationId" AS "stationId",
              s.name AS "stationName",
              s.lat AS lat,
              s.lon AS lon,
              TO_CHAR((("sc"."bucketStart" AT TIME ZONE 'UTC') AT TIME ZONE ${CITY_EVENT_TIME_ZONE}::text)::date, 'YYYY-MM-DD') AS day,
              ${coalesceSumDemand('sc')} AS "demandScore",
              SUM(sc."bikesAvg" * sc."sampleCount") / NULLIF(SUM(sc."sampleCount"), 0) AS "avgBikesAvailable",
              SUM(sc."anchorsAvg" * sc."sampleCount") / NULLIF(SUM(sc."sampleCount"), 0) AS "avgAnchorsAvailable",
              SUM(sc."occupancyAvg" * sc."sampleCount") / NULLIF(SUM(sc."sampleCount"), 0) AS "avgOccupancy",
              COALESCE(SUM(sc."sampleCount"), 0)::bigint AS "sampleCount",
              COUNT(DISTINCT sc."bucketStart")::int AS "coveredHours"
            FROM scoped sc
            JOIN "Station" s ON s.id = sc."stationId"
            WHERE ${weekdayFilter}
            GROUP BY 1, 2, 3, 4, 5
          )
          SELECT json_build_object(
            'daily', COALESCE(
              (SELECT json_agg(d ORDER BY d.day) FROM daily_payload d),
              '[]'::json
            ),
            'hourly', COALESCE(
              (SELECT json_agg(h ORDER BY h.day, h.hour, h."bucketStart") FROM hourly_payload h),
              '[]'::json
            ),
            'stations', COALESCE(
              (SELECT json_agg(st ORDER BY st.day, st."stationId") FROM station_daily st),
              '[]'::json
            )
          ) AS payload
        `;

        const payload = parseAggregatePayload(result[0]?.payload);
        const dailyRows: CityEventDailyRow[] = asArray(payload.daily).map((entry) => {
          const row = asRecord(entry) as RawDailyAggregate;
          return {
            day: String(row.day),
            demandScore: toRowNumber(row.demandScore),
            avgOccupancy: toNullableNumber(row.avgOccupancy),
            avgBikesAvailable: toNullableNumber(row.avgBikesAvailable),
            avgAnchorsAvailable: toNullableNumber(row.avgAnchorsAvailable),
            sampleCount: toRowNumber(row.sampleCount),
            coveredHours: toRowNumber(row.coveredHours),
            minHourCoveredStations: toRowNumber(row.minHourCoveredStations),
            coveredStations: toRowNumber(row.coveredStations),
            expectedStations: toRowNumber(row.expectedStations),
          };
        });
        const hourlyRows: CityEventHourlyRow[] = asArray(payload.hourly).map((entry) => {
          const row = asRecord(entry) as RawHourlyAggregate;
          return {
            day: String(row.day),
            hour: toRowNumber(row.hour),
            ...(typeof row.bucketStart === 'string' ? { bucketStart: row.bucketStart } : {}),
            demandScore: toRowNumber(row.demandScore),
            avgBikesAvailable: toNullableNumber(row.avgBikesAvailable),
            avgAnchorsAvailable: toNullableNumber(row.avgAnchorsAvailable),
            avgOccupancy: toNullableNumber(row.avgOccupancy),
            sampleCount: toRowNumber(row.sampleCount),
            coveredStations: toRowNumber(row.coveredStations),
            expectedStations: toRowNumber(row.expectedStations),
          };
        });
        const rawStations = asArray(payload.stations).map((entry) => {
          const row = asRecord(entry) as RawStationAggregate;
          return {
            stationId: String(row.stationId),
            stationName: typeof row.stationName === 'string' ? row.stationName : null,
            lat: typeof row.lat === 'number' ? row.lat : Number(row.lat),
            lon: typeof row.lon === 'number' ? row.lon : Number(row.lon),
            day: String(row.day),
            demandScore: toRowNumber(row.demandScore),
            avgBikesAvailable: toNullableNumber(row.avgBikesAvailable),
            avgAnchorsAvailable: toNullableNumber(row.avgAnchorsAvailable),
            avgOccupancy: toNullableNumber(row.avgOccupancy),
            sampleCount: toRowNumber(row.sampleCount),
            coveredHours: toRowNumber(row.coveredHours),
          };
        });

        let stationDistrictMap = new Map<string, string>();
        try {
          const districtCollection = await fetchDistrictCollection();
          if (districtCollection) {
            stationDistrictMap = buildStationDistrictMap(
              rawStations.map((row) => ({
                id: row.stationId,
                lat: row.lat,
                lon: row.lon,
              })),
              districtCollection,
            );
          }
        } catch (error) {
          logger.warn('city_events.district_map_unavailable', { error: String(error) });
        }

        const stationRows: CityEventStationRow[] = rawStations.map((row) => ({
          stationId: row.stationId,
          stationName: row.stationName,
          districtName: stationDistrictMap.get(row.stationId) ?? null,
          day: row.day,
          demandScore: row.demandScore,
          avgBikesAvailable: row.avgBikesAvailable,
          avgAnchorsAvailable: row.avgAnchorsAvailable,
          avgOccupancy: row.avgOccupancy,
          sampleCount: row.sampleCount,
          coveredHours: row.coveredHours,
        }));
        return { dailyRows, hourlyRows, stationRows };
      },
      (aggregates) =>
        Array.isArray(aggregates?.dailyRows) &&
        Array.isArray(aggregates?.hourlyRows) &&
        Array.isArray(aggregates?.stationRows),
    );
  } catch (error) {
    logger.warn('city_events.aggregates_unavailable', {
      minDay,
      maxDayExclusive,
      weekdays,
      error: String(error),
    });
    return { dailyRows: [], hourlyRows: [], stationRows: [] };
  }
}

async function buildCityEventAnalysis(
  event: CityEvent,
  nowIso: string,
  locale: Locale = DEFAULT_LOCALE,
): Promise<CityEventAnalysis> {
  const exclusionRanges = buildCityEventExclusionRanges(
    CITY_EVENT_CALENDAR.map((item) => ({ id: item.id, from: item.from, to: item.to })),
    event.id,
  );
  const today = getDateKeyInTimeZone(nowIso, CITY_EVENT_TIME_ZONE) ?? nowIso.slice(0, 10);
  const historical =
    event.status !== 'cancelled' && event.to < today && event.from <= event.to;

  if (!historical) {
    return analyzeCityEvent({
      event,
      dailyRows: [],
      hourlyRows: [],
      stationRows: [],
      exclusionRanges,
      now: nowIso,
      locale,
    });
  }

  const searchDays = CITY_EVENT_BASELINE_MAX_WEEKS * 7;
  const minDay = addDaysToCityEventDate(event.from, -searchDays);
  const maxCandidateDay = addDaysToCityEventDate(event.to, searchDays);
  const maxDay = maxCandidateDay < today ? maxCandidateDay : today;

  if (!minDay || !maxDay || minDay > maxDay) {
    return analyzeCityEvent({
      event,
      dailyRows: [],
      hourlyRows: [],
      stationRows: [],
      exclusionRanges,
      now: nowIso,
      locale,
    });
  }

  const maxDayExclusive = addDaysToCityEventDate(maxDay, 1);
  const eventDays = enumerateCityEventDateKeys(event.from, event.to);
  const weekdays = [
    ...new Set(
      eventDays
        .map((day) => getCityEventWeekday(day))
        .filter((weekday): weekday is number => weekday !== null),
    ),
  ].sort((left, right) => left - right);

  const { dailyRows, hourlyRows, stationRows } = await loadCityEventAggregates(
    minDay,
    maxDayExclusive,
    weekdays,
  );

  return analyzeCityEvent({
    event,
    dailyRows,
    hourlyRows,
    stationRows,
    exclusionRanges,
    now: nowIso,
    locale,
  });
}

export const getCityEventsIndexData = createServerFn({ method: 'GET' })
  .validator(inputValidator(CityEventsIndexInputSchema))
  .handler(
  ({ data }: { data: { locale: Locale } }): CityEventsIndexData => {
    if (!isGrowthCity()) {
      throw notFound();
    }

    const generatedAt = new Date().toISOString();
    const locale = data.locale;
    const availableYears = getCityEventYears();
    const events = localizeCityEvents(getCityEvents({ now: generatedAt }), locale);

    return {
      generatedAt,
      hasCalendar: events.length > 0,
      availableYears,
      years: availableYears.map((year) => {
        const yearEvents = events.filter((event) => event.year === year);
        return {
          year,
          note: getCityEventYearNotes(year, locale),
          events: yearEvents,
          publicHolidayCount: yearEvents.filter((event) => event.isPublicHoliday).length,
          pendingVerificationCount: yearEvents.filter(
            (event) => event.verification === 'pending',
          ).length,
        };
      }),
    };
  },
);

export const getCityEventYearData = createServerFn({ method: 'GET' })
  .validator(inputValidator(CityEventYearInputSchema))
  .handler(
  ({
    data,
  }: {
    data: { year?: string | number; locale: Locale };
  }): CityEventYearData => {
    if (!isGrowthCity()) {
      throw notFound();
    }

    const generatedAt = new Date().toISOString();
    const locale = data.locale;
    const parsedYear = parseCityEventYear(data.year);
    if (parsedYear === null) {
      throw notFound();
    }
    const requestedYear = String(parsedYear);
    const availableYears = getCityEventYears();
    const hasCalendar = availableYears.includes(parsedYear);

    if (!hasCalendar) {
      return {
        generatedAt,
        requestedYear,
        year: parsedYear,
        hasCalendar: false,
        note: null,
        events: [],
        archivePeriods: [],
        availableYears,
      };
    }

    const events = localizeCityEvents(
      getCityEvents({ year: parsedYear, now: generatedAt }),
      locale,
    );
    return {
      generatedAt,
      requestedYear,
      year: parsedYear,
      hasCalendar: true,
      note: getCityEventYearNotes(parsedYear, locale),
      events,
      archivePeriods: localizeEventArchivePeriods(
        getArchivePeriodsForYear(parsedYear),
        locale,
      ),
      availableYears,
    };
  });

export const getCityEventDetailData = createServerFn({ method: 'GET' })
  .validator(inputValidator(CityEventDetailInputSchema))
  .handler(
    async ({
      data,
    }: {
      data: { year?: string | number; slug?: string; locale: Locale };
    }): Promise<CityEventDetailData> => {
      if (!isGrowthCity()) {
        throw notFound();
      }

      const generatedAt = new Date().toISOString();
      const locale = data.locale;
      const year = parseCityEventYear(data.year);
      const slug = data.slug?.trim();
      if (year === null || !isValidCityEventSlug(slug)) {
        throw notFound();
      }

      const event = getCityEventBySlug(year, slug, generatedAt);
      if (!event) {
        throw notFound();
      }

      const calendar = getCityEvents({ now: generatedAt });
      const related = getRelatedCityEvents(event, calendar, 6);
      const archiveEditions = getArchiveEditionsForEvent(event);
      const reportMonths = getCityEventReportMonths(event.from, event.to);
      const analysis = await buildCityEventAnalysis(event, generatedAt, locale);

      return {
        generatedAt,
        event: localizeCityEvent(event, locale),
        analysis,
        related: localizeCityEvents(related, locale),
        archiveEditions: localizeEventArchivePeriods(archiveEditions, locale),
        reportMonths,
      };
    },
  );
