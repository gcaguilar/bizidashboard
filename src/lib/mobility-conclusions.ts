import { Prisma } from '@/generated/prisma/client';
import { avgDemand, coalesceSumDemand, sumDemand } from '@/analytics/queries/demand-sql';
import { localHour } from '@/analytics/queries/local-time-sql';
import { prisma } from '@/lib/db';
import { withCache } from '@/lib/cache/cache';
import { getRollupVersion, ROLLUP_SERIES_TTL_SECONDS } from '@/lib/cache/rollup-version';
import { buildStationDistrictMap, getDistrictsGeojsonUrl } from '@/lib/districts';
import { fetchDistrictCollection } from '@/lib/districts.server';
import { formatRatioDelta, roundTo, toNumber } from '@/lib/format';
import { formatMonthLabel, getMonthBounds, isValidMonthKey } from '@/lib/months';
import { captureWarningWithContext } from '@/lib/sentry-reporting';
import { getCoverageSummary } from '@/services/shared-data';
import { getInstanceTimezone } from '@/lib/instance-config';
import { isUncached, uncached } from '@/lib/cache/transient';

const madridDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: getInstanceTimezone(),
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const MONTHLY_CONCLUSIONS_CACHE_TTL_SECONDS = 900;
let hasReportedMissingMobilityBriefingCacheTable = false;

type CoverageRow = {
  firstDay: string | null;
  lastDay: string | null;
  totalDays: number | null;
};

type PeriodRow = {
  current: boolean;
  demand: bigint;
  occupancy: number;
};

type TopStationRow = {
  ranking: 'top' | 'least';
  stationId: string;
  stationName: string;
  avgDemand: number | null;
};

type PeakHourRow = {
  hour: number | null;
  demandScore: number | null;
};

type StationDemandRow = {
  stationId: string;
  demandScore: number | null;
};

type DayTypeProfileRow = {
  dayType: string;
  avgDemand: number | null;
  avgOccupancy: number | null;
  daysCount: number | null;
};

type CachedBriefingRecord = {
  payload: unknown;
  sourceLastDay: Date | null;
};

type CoverageSignature = {
  firstDay: string | null;
  lastDay: string | null;
  totalDays: number;
};

export type MobilityConclusionsPayload = {
  dateKey: string;
  generatedAt: string;
  selectedMonth: string | null;
  sourceFirstDay: string | null;
  sourceLastDay: string | null;
  totalHistoricalDays: number;
  stationsWithData: number;
  activeStations: number;
  metrics: {
    demandLast7Days: number;
    demandPrevious7Days: number;
    demandDeltaRatio: number | null;
    occupancyLast7Days: number;
    occupancyPrevious7Days: number;
    occupancyDeltaRatio: number | null;
  };
  summary: string;
  highlights: Array<{
    title: string;
    detail: string;
  }>;
  recommendations: string[];
  peakDemandHours: Array<{
    hour: number;
    demandScore: number;
  }>;
  topDistrictsByDemand: Array<{
    district: string;
    demandScore: number;
  }>;
  topStationsByDemand: Array<{
    stationId: string;
    stationName: string;
    avgDemand: number;
  }>;
  leastUsedStations: Array<{
    stationId: string;
    stationName: string;
    avgDemand: number;
  }>;
  weekdayWeekendProfile: {
    weekday: {
      avgDemand: number;
      avgOccupancy: number;
      daysCount: number;
    };
    weekend: {
      avgDemand: number;
      avgOccupancy: number;
      daysCount: number;
    };
    demandGapRatio: number | null;
    dominantPeriod: 'weekday' | 'weekend' | null;
  };
};

export function getMadridDateKey(value: Date = new Date()): string {
  const formatted = madridDateFormatter.format(value);

  if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
    return formatted;
  }

  const [month, day, year] = formatted.split('/');

  if (year && month && day) {
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  return value.toISOString().slice(0, 10);
}

function calculateDelta(current: number, previous: number): number | null {
  if (!Number.isFinite(previous) || previous <= 0) {
    return null;
  }

  return (current - previous) / previous;
}

function toDateOrNull(value: string | null): Date | null {
  if (!value) {
    return null;
  }

  const withTime = value.length <= 10 ? `${value}T00:00:00.000Z` : value;
  const parsed = new Date(withTime);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isOptionalFiniteNumber(value: unknown): value is number | null {
  return value === null || isFiniteNumber(value);
}

function isOptionalString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function getErrorMessages(error: unknown): string[] {
  if (!error || typeof error !== 'object') {
    return [];
  }

  const typedError = error as { message?: unknown; cause?: unknown };
  const messages: string[] = [];

  if (typeof typedError.message === 'string' && typedError.message.length > 0) {
    messages.push(typedError.message);
  }

  if (typedError.cause && typedError.cause !== error) {
    messages.push(...getErrorMessages(typedError.cause));
  }

  return messages;
}

function isMissingMobilityBriefingCacheTableError(error: unknown): boolean {
  return getErrorMessages(error).some((message) => {
    const normalized = message.toLowerCase();

    if (!normalized.includes('mobilitybriefingcache')) {
      return false;
    }

    return (
      normalized.includes('no such table') ||
      normalized.includes('does not exist') ||
      normalized.includes('p2021')
    );
  });
}

function hasCacheShape(payload: unknown): payload is MobilityConclusionsPayload {
  if (!payload || typeof payload !== 'object') {
    return false;
  }

  const typed = payload as Partial<MobilityConclusionsPayload>;

  if (
    typeof typed.dateKey !== 'string' ||
    typeof typed.generatedAt !== 'string' ||
    !isOptionalString(typed.selectedMonth) ||
    typeof typed.summary !== 'string' ||
    !isFiniteNumber(typed.totalHistoricalDays) ||
    !isFiniteNumber(typed.stationsWithData) ||
    !isFiniteNumber(typed.activeStations)
  ) {
    return false;
  }

  if (!typed.metrics || typeof typed.metrics !== 'object') {
    return false;
  }

  const metrics = typed.metrics as Partial<MobilityConclusionsPayload['metrics']>;

  if (
    !isFiniteNumber(metrics.demandLast7Days) ||
    !isFiniteNumber(metrics.demandPrevious7Days) ||
    !isOptionalFiniteNumber(metrics.demandDeltaRatio) ||
    !isFiniteNumber(metrics.occupancyLast7Days) ||
    !isFiniteNumber(metrics.occupancyPrevious7Days) ||
    !isOptionalFiniteNumber(metrics.occupancyDeltaRatio)
  ) {
    return false;
  }

  if (
    !Array.isArray(typed.highlights) ||
    !Array.isArray(typed.recommendations) ||
    !Array.isArray(typed.topStationsByDemand) ||
    !Array.isArray(typed.leastUsedStations)
  ) {
    return false;
  }

  if (
    !Array.isArray(typed.peakDemandHours) ||
    !Array.isArray(typed.topDistrictsByDemand) ||
    !typed.weekdayWeekendProfile ||
    typeof typed.weekdayWeekendProfile !== 'object'
  ) {
    return false;
  }

  return true;
}

function buildConclusionsRange(monthKey?: string): {
  currentDaily: Prisma.Sql;
  previousDaily: Prisma.Sql;
  currentHourly: Prisma.Sql;
  topStationsDaily: Prisma.Sql;
  summaryScope: string;
  comparisonScope: string;
} {
  if (monthKey && isValidMonthKey(monthKey)) {
    const { start, endExclusive } = getMonthBounds(monthKey);
    const [year, month] = monthKey.split('-').map(Number);
    const previousStart = new Date(Date.UTC((year ?? 1970), (month ?? 1) - 2, 1)).toISOString();

    return {
      currentDaily: Prisma.sql`"bucketDate" >= ${start}::timestamp AND "bucketDate" < ${endExclusive}::timestamp`,
      previousDaily: Prisma.sql`"bucketDate" >= ${previousStart}::timestamp AND "bucketDate" < ${start}::timestamp`,
      currentHourly: Prisma.sql`"bucketStart" >= ${start}::timestamp AND "bucketStart" < ${endExclusive}::timestamp`,
      topStationsDaily: Prisma.sql`"DailyStationStat"."bucketDate" >= ${start}::timestamp AND "DailyStationStat"."bucketDate" < ${endExclusive}::timestamp`,
      summaryScope: `en ${formatMonthLabel(monthKey)}`,
      comparisonScope: 'vs mes previo',
    };
  }

  return {
    currentDaily: Prisma.sql`"bucketDate" >= CURRENT_DATE - INTERVAL '6 days'`,
    previousDaily: Prisma.sql`"bucketDate" >= CURRENT_DATE - INTERVAL '13 days' AND "bucketDate" < CURRENT_DATE - INTERVAL '6 days'`,
    currentHourly: Prisma.sql`"bucketStart" >= CURRENT_DATE - INTERVAL '6 days'`,
    topStationsDaily: Prisma.sql`"DailyStationStat"."bucketDate" >= CURRENT_DATE - INTERVAL '29 days'`,
    summaryScope: 'en la última semana',
    comparisonScope: 'vs semana previa',
  };
}

function getDominantPeriod(weekdayDemand: number, weekendDemand: number): 'weekday' | 'weekend' | null {
  if (weekdayDemand <= 0 && weekendDemand <= 0) {
    return null;
  }

  return weekdayDemand >= weekendDemand ? 'weekday' : 'weekend';
}

async function buildMobilityConclusionsPayload(dateKey: string, monthKey?: string | null): Promise<MobilityConclusionsPayload> {
  let partial = false;
  function failed(operation: string, error: unknown): never[] {
    partial = true;
    captureWarningWithContext('Mobility source failed; skipping cache write.', {
      area: 'mobility.conclusions', operation, extra: { reason: String(error) },
    });
    return [];
  }
  const selectedMonth = monthKey && isValidMonthKey(monthKey) ? monthKey : null;
  const range = buildConclusionsRange(selectedMonth ?? undefined);

  const [
    sharedCoverage,
    periods,
    activeStationRows,
    rankings,
    dayTypeProfileRows,
    peakHourRows,
    stationDemandRows,
    districts,
  ] = await Promise.all([
      getCoverageSummary().catch(error => {
        failed('coverage', error);
        return {
          firstRecordedAt: null,
          lastRecordedAt: null,
          totalSamples: 0,
          totalStations: 0,
          totalDays: 0,
          generatedAt: new Date().toISOString(),
        };
      }),
      prisma.$queryRaw<PeriodRow[]>`
        SELECT (${range.currentDaily}) AS "current",
          ${coalesceSumDemand()} AS demand,
          AVG("occupancyAvg") AS occupancy
        FROM "DailyStationStat"
        WHERE (${range.currentDaily}) OR (${range.previousDaily})
        GROUP BY 1;
      `.catch(error => failed('periods', error)),
      prisma.station.findMany({
        where: { isActive: true },
        select: {
          id: true,
          lat: true,
          lon: true,
        },
      }).catch(error => failed('stations', error)),
      prisma.$queryRaw<TopStationRow[]>`
        WITH averages AS (
          SELECT "stationId", ${avgDemand()} AS "avgDemand"
          FROM "DailyStationStat"
          WHERE ${range.topStationsDaily}
          GROUP BY "stationId"
        ), named AS (
          SELECT a.*, s.name AS "stationName"
          FROM averages a JOIN "Station" s ON s.id = a."stationId"
        ), ranked AS (
          (SELECT 'top' AS ranking, * FROM named
            ORDER BY "avgDemand" DESC, "stationName", "stationId" LIMIT 5)
          UNION ALL
          (SELECT 'least' AS ranking, * FROM named
            ORDER BY "avgDemand", "stationName", "stationId" LIMIT 5)
        )
        SELECT * FROM ranked
        ORDER BY ranking, CASE WHEN ranking = 'top' THEN -"avgDemand" ELSE "avgDemand" END,
          "stationName", "stationId";
      `.catch(error => failed('rankings', error)),
      prisma.$queryRaw<DayTypeProfileRow[]>`
        WITH daily_totals AS (
          SELECT
            "bucketDate"::date AS "bucketDay",
            ${sumDemand()} AS "demandScore",
            AVG("occupancyAvg") AS "occupancyAvg"
          FROM "DailyStationStat"
          WHERE ${range.currentDaily}
          GROUP BY "bucketDate"::date
        )
        SELECT
          CASE
            WHEN EXTRACT(DOW FROM "bucketDay")::int IN (0, 6) THEN 'weekend'
            ELSE 'weekday'
          END AS "dayType",
          AVG("demandScore") AS "avgDemand",
          AVG("occupancyAvg") AS "avgOccupancy",
          COUNT(*) AS "daysCount"
        FROM daily_totals
        GROUP BY "dayType";
      `.catch(error => failed('dayType', error)),
      prisma.$queryRaw<PeakHourRow[]>`
        SELECT
          ${localHour()} AS hour,
          ${coalesceSumDemand()} AS "demandScore"
        FROM "HourlyStationStat"
        WHERE ${range.currentHourly}
        GROUP BY 1
        ORDER BY "demandScore" DESC, hour ASC
        LIMIT 3;
      `.catch(error => failed('peakHour', error)),
      prisma.$queryRaw<StationDemandRow[]>`
        SELECT
          "stationId",
          ${coalesceSumDemand()} AS "demandScore"
        FROM "DailyStationStat"
        WHERE ${range.currentDaily}
        GROUP BY "stationId"
        ORDER BY "demandScore" DESC;
      `.catch(error => failed('stationDemand', error)),
      fetchDistrictCollection().catch(error => {
        failed('districts', error);
        return null;
      }),
    ]);

  const current = periods.find((row) => row.current);
  const previous = periods.find((row) => !row.current);
  const demandLast7Days = toNumber(current?.demand);
  const demandPrevious7Days = toNumber(previous?.demand);
  const occupancyLast7Days = toNumber(current?.occupancy);
  const occupancyPrevious7Days = toNumber(previous?.occupancy);

  const demandDeltaRatio = calculateDelta(demandLast7Days, demandPrevious7Days);
  const occupancyDeltaRatio = calculateDelta(occupancyLast7Days, occupancyPrevious7Days);

  const toStation = (row: TopStationRow) => ({
    stationId: row.stationId,
    stationName: row.stationName,
    avgDemand: roundTo(toNumber(row.avgDemand), 1),
  });
  const topStationsByDemand = rankings.filter((row) => row.ranking === 'top').map(toStation);
  const leastUsedStations = rankings.filter((row) => row.ranking === 'least').map(toStation);

  const weekdayProfile = dayTypeProfileRows.find((row) => row.dayType === 'weekday');
  const weekendProfile = dayTypeProfileRows.find((row) => row.dayType === 'weekend');

  const weekdayWeekendProfile = {
    weekday: {
      avgDemand: roundTo(toNumber(weekdayProfile?.avgDemand), 1),
      avgOccupancy: roundTo(toNumber(weekdayProfile?.avgOccupancy), 4),
      daysCount: Math.round(toNumber(weekdayProfile?.daysCount)),
    },
    weekend: {
      avgDemand: roundTo(toNumber(weekendProfile?.avgDemand), 1),
      avgOccupancy: roundTo(toNumber(weekendProfile?.avgOccupancy), 4),
      daysCount: Math.round(toNumber(weekendProfile?.daysCount)),
    },
    demandGapRatio: calculateDelta(
      toNumber(weekendProfile?.avgDemand),
      toNumber(weekdayProfile?.avgDemand)
    ),
    dominantPeriod: getDominantPeriod(
      toNumber(weekdayProfile?.avgDemand),
      toNumber(weekendProfile?.avgDemand)
    ),
  };

  const peakDemandHours = peakHourRows
    .map((row) => ({
      hour: Math.max(0, Math.min(23, toNumber(row.hour))),
      demandScore: Math.round(toNumber(row.demandScore)),
    }))
    .filter((row) => row.demandScore > 0);

  const topDistrictsByDemand = (() => {
    if (!districts || activeStationRows.length === 0 || stationDemandRows.length === 0) {
      return [] as MobilityConclusionsPayload['topDistrictsByDemand'];
    }

    const stationDistrictMap = buildStationDistrictMap(activeStationRows, districts);
    const districtTotals = new Map<string, number>();

    for (const row of stationDemandRows) {
      const district = stationDistrictMap.get(row.stationId);

      if (!district) {
        continue;
      }

      districtTotals.set(district, (districtTotals.get(district) ?? 0) + toNumber(row.demandScore));
    }

    return Array.from(districtTotals.entries())
      .map(([district, demandScore]) => ({ district, demandScore: Math.round(demandScore) }))
      .sort((left, right) => right.demandScore - left.demandScore || left.district.localeCompare(right.district, 'es'))
      .slice(0, 3);
  })();

  const summary =
    demandDeltaRatio === null
      ? `La ciudad acumula ${Math.round(demandLast7Days)} puntos de demanda agregada ${range.summaryScope}, con ocupacion media del ${Math.round(
          occupancyLast7Days * 100
        )}% sobre ${sharedCoverage.totalDays} dias historicos disponibles.`
      : `La demanda ${selectedMonth ? 'mensual' : 'semanal'} se mueve ${formatRatioDelta(demandDeltaRatio, 'sin referencia previa')} ${range.comparisonScope} y la ocupacion media se situa en ${Math.round(
          occupancyLast7Days * 100
        )}% (${formatRatioDelta(occupancyDeltaRatio, 'sin referencia previa')}).`;

  const highlights = [
    {
      title: selectedMonth ? 'Demanda del mes' : 'Demanda semanal',
      detail: `${Math.round(demandLast7Days)} puntos ${selectedMonth ? `en ${formatMonthLabel(selectedMonth)}` : 'en 7 días'} (${formatRatioDelta(
        demandDeltaRatio,
        'sin referencia previa'
      )} ${range.comparisonScope}).`,
    },
    {
      title: selectedMonth ? 'Ocupación media del mes' : 'Ocupación media',
      detail: `${Math.round(occupancyLast7Days * 100)}% ${range.summaryScope} (${formatRatioDelta(occupancyDeltaRatio, 'sin referencia previa')}).`,
    },
    {
      title: 'Cobertura histórica',
      detail: `${sharedCoverage.totalDays} días con datos y ${sharedCoverage.totalStations} estaciones activas cubiertas.`,
    },
  ];

  if (topStationsByDemand[0]) {
    highlights.push({
      title: 'Estación con mayor presion',
      detail: `${topStationsByDemand[0].stationName} lidera el promedio diario de demanda (índice ${topStationsByDemand[0].avgDemand}).`,
    });
  }

  if (weekdayWeekendProfile.dominantPeriod) {
    highlights.push({
      title: 'Patrón semanal',
      detail:
        weekdayWeekendProfile.dominantPeriod === 'weekday'
          ? `La red rinde más entre semana, con ${weekdayWeekendProfile.weekday.avgDemand.toFixed(1)} puntos medios al día frente a ${weekdayWeekendProfile.weekend.avgDemand.toFixed(1)} en fin de semana.`
          : `La red rinde más en fin de semana, con ${weekdayWeekendProfile.weekend.avgDemand.toFixed(1)} puntos medios al día frente a ${weekdayWeekendProfile.weekday.avgDemand.toFixed(1)} entre semana.`,
    });
  }

  const recommendations: string[] = [];

  if (demandDeltaRatio !== null && demandDeltaRatio > 0.08) {
    recommendations.push(
       `Refuerza la redistribución preventiva para absorber el incremento de demanda ${selectedMonth ? 'del mes' : 'semanal'}.`
     );
  } else if (demandDeltaRatio !== null && demandDeltaRatio < -0.08) {
    recommendations.push(
      `Ajusta el despliegue operativo a una demanda más contenida ${selectedMonth ? 'en el mes seleccionado' : 'esta semana'} y prioriza zonas con mayor variabilidad.`
    );
  } else {
    recommendations.push(
      `Mantener el plan operativo actual con seguimiento diario, ya que la demanda ${selectedMonth ? 'del periodo' : 'semanal'} evoluciona dentro de un rango estable.`
    );
  }

  if (occupancyLast7Days < 0.32) {
    recommendations.push(
      'Hay margen para reforzar disponibilidad de bicicletas en nodos de salida temprana para reducir riesgo de estaciones vacías.'
    );
  } else if (occupancyLast7Days > 0.68) {
    recommendations.push(
      'La ocupación media alta sugiere reforzar retirada en estaciones de alta recepcion para evitar saturacion de anclajes.'
    );
  } else {
    recommendations.push(
      'La ocupación media se mantiene equilibrada; conviene centrar recursos en estaciones con picos abruptos de demanda.'
    );
  }

  if (topStationsByDemand.length > 0) {
    recommendations.push(
      `Monitoriza diariamente ${topStationsByDemand[0].stationName} y ${
        topStationsByDemand[1]?.stationName ?? topStationsByDemand[0].stationName
      } como puntos de mayor friccion potencial.`
    );
  }

  if (peakDemandHours[0]) {
    recommendations.push(
      `Refuerza seguimiento y redistribución en torno a las ${String(peakDemandHours[0].hour).padStart(2, '0')}:00, la franja con mayor intensidad reciente.`
    );
  }

  if (weekdayWeekendProfile.dominantPeriod === 'weekday') {
    recommendations.push(
      'Dimensiona el operativo principal para días laborables y reserva ajustes más ligeros para sabados y domingos.'
    );
  } else if (weekdayWeekendProfile.dominantPeriod === 'weekend') {
    recommendations.push(
      'Refuerza capacidad y seguimiento en fines de semana, donde la red concentra mayor intensidad media de uso.'
    );
  }

  const payload: MobilityConclusionsPayload = {
    dateKey,
    generatedAt: sharedCoverage.generatedAt ?? new Date().toISOString(),
    selectedMonth,
    sourceFirstDay: sharedCoverage.firstRecordedAt,
    sourceLastDay: sharedCoverage.lastRecordedAt,
    totalHistoricalDays: sharedCoverage.totalDays,
    stationsWithData: sharedCoverage.totalStations,
    activeStations: sharedCoverage.totalStations,
    metrics: {
      demandLast7Days: Math.round(demandLast7Days),
      demandPrevious7Days: Math.round(demandPrevious7Days),
      demandDeltaRatio: demandDeltaRatio === null ? null : roundTo(demandDeltaRatio, 4),
      occupancyLast7Days: roundTo(occupancyLast7Days, 4),
      occupancyPrevious7Days: roundTo(occupancyPrevious7Days, 4),
      occupancyDeltaRatio: occupancyDeltaRatio === null ? null : roundTo(occupancyDeltaRatio, 4),
    },
    summary,
    highlights,
    recommendations,
    peakDemandHours,
    topDistrictsByDemand,
    topStationsByDemand,
    leastUsedStations,
    weekdayWeekendProfile,
  };
  return partial || (!districts && getDistrictsGeojsonUrl()) ? uncached(payload) : payload;
}

function parseCachedPayload(rawPayload: unknown): MobilityConclusionsPayload | null {
  try {
    const parsed = typeof rawPayload === 'string' ? JSON.parse(rawPayload) : rawPayload;
    return hasCacheShape(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function hasSameSourceLastDay(cachedSourceLastDay: Date | null, sourceLastDay: Date | null): boolean {
  if (!cachedSourceLastDay && !sourceLastDay) {
    return true;
  }

  if (!cachedSourceLastDay || !sourceLastDay) {
    return false;
  }

  return cachedSourceLastDay.getTime() === sourceLastDay.getTime();
}

async function getCoverageSignature(): Promise<CoverageSignature> {
  const [coverage] = await prisma.$queryRaw<CoverageRow[]>`
    SELECT
      TO_CHAR(MIN("bucketDate"), 'YYYY-MM-DD') AS "firstDay",
      TO_CHAR(MAX("bucketDate"), 'YYYY-MM-DD') AS "lastDay",
      COUNT(DISTINCT "bucketDate"::date) AS "totalDays"
    FROM "DailyStationStat";
  `;

  return {
    firstDay: coverage?.firstDay ?? null,
    lastDay: coverage?.lastDay ?? null,
    totalDays: toNumber(coverage?.totalDays),
  };
}

function hasSameCoverageSignature(
  payload: MobilityConclusionsPayload,
  coverage: CoverageSignature,
  sourceLastDay: Date | null
): boolean {
  if (!hasSameSourceLastDay(toDateOrNull(payload.sourceLastDay), sourceLastDay)) {
    return false;
  }

  return (
    payload.sourceFirstDay === coverage.firstDay &&
    payload.sourceLastDay === coverage.lastDay &&
    payload.totalHistoricalDays === coverage.totalDays
  );
}

export async function getDailyMobilityConclusions(monthKey?: string | null): Promise<{
  payload: MobilityConclusionsPayload;
  fromCache: boolean;
}> {
  const dateKey = getMadridDateKey();

  if (monthKey && isValidMonthKey(monthKey)) {
    const cacheKey = `mobility:conclusions:month=${monthKey}`;
    const payload = await withCache(
      cacheKey,
      MONTHLY_CONCLUSIONS_CACHE_TTL_SECONDS,
      async () => buildMobilityConclusionsPayload(dateKey, monthKey)
    );
    return { payload, fromCache: false };
  }

  // Sin cache en Redis cada visita leia `MobilityBriefingCache` y escaneaba
  // `DailyStationStat` entero para validar la firma de cobertura. El resultado
  // solo cambia con el dia o con un rollup nuevo, que van en la clave.
  return withCache(
    `mobility:conclusions:day=${dateKey}:rollup=${await getRollupVersion()}`,
    ROLLUP_SERIES_TTL_SECONDS,
    () => loadDailyMobilityConclusions(dateKey)
  );
}

async function loadDailyMobilityConclusions(dateKey: string): Promise<{
  payload: MobilityConclusionsPayload;
  fromCache: boolean;
}> {
  let cached: CachedBriefingRecord | null = null;
  let cacheTableAvailable = true;

  try {
    cached = await prisma.mobilityBriefingCache.findUnique({
      where: { dateKey },
      select: {
        payload: true,
        sourceLastDay: true,
      },
    });
  } catch (error) {
    if (!isMissingMobilityBriefingCacheTableError(error)) {
      throw error;
    }

    cacheTableAvailable = false;
    if (!hasReportedMissingMobilityBriefingCacheTable) {
      captureWarningWithContext('MobilityBriefingCache table is missing; using uncached mobility conclusions.', {
        area: 'mobility.conclusions',
        operation: 'readMobilityBriefingCache',
        tags: {
          handled: true,
        },
        dedupeKey: 'mobility-conclusions.missing-cache-table',
      });
      hasReportedMissingMobilityBriefingCacheTable = true;
    }
    console.warn('[MobilityConclusions] MobilityBriefingCache table is missing; computing payload without cache.');
  }

  if (cached) {
    const parsed = parseCachedPayload(cached.payload);
    if (parsed) {
      const coverage = await getCoverageSignature().catch((error) => {
        captureWarningWithContext('Mobility conclusions cache validation degraded: coverage signature unavailable.', {
          area: 'mobility.conclusions',
          operation: 'getDailyMobilityConclusions',
          dedupeKey: 'mobility-conclusions.coverage-signature-fallback',
          extra: { reason: String(error) },
        });
        return null;
      });
      if (!coverage) {
        return {
          payload: parsed,
          fromCache: true,
        };
      }
      const sourceLastDay = toDateOrNull(coverage.lastDay);

      if (hasSameCoverageSignature(parsed, coverage, sourceLastDay)) {
        return {
          payload: parsed,
          fromCache: true,
        };
      }
    }
  }

  const payload = await buildMobilityConclusionsPayload(dateKey);
  if (isUncached(payload)) return uncached({ payload, fromCache: false });
  const sourceLastDay = toDateOrNull(payload.sourceLastDay);

  if (cacheTableAvailable) {
    try {
      await prisma.mobilityBriefingCache.upsert({
        where: { dateKey },
        create: {
          dateKey,
          payload,
          sourceLastDay,
        },
        update: {
          payload,
          sourceLastDay,
        },
      });
    } catch (error) {
      if (!isMissingMobilityBriefingCacheTableError(error)) {
        throw error;
      }

      if (!hasReportedMissingMobilityBriefingCacheTable) {
        captureWarningWithContext('MobilityBriefingCache table is missing; skipping cache persistence.', {
          area: 'mobility.conclusions',
          operation: 'writeMobilityBriefingCache',
          tags: {
            handled: true,
          },
          dedupeKey: 'mobility-conclusions.missing-cache-table',
        });
        hasReportedMissingMobilityBriefingCacheTable = true;
      }
      console.warn('[MobilityConclusions] MobilityBriefingCache table is missing; skipping cache persistence.');
    }
  }

  return {
    payload,
    fromCache: false,
  };
}
