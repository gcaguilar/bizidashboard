import { formatDecimal, formatInteger, formatPercent, roundTo } from '@/lib/format';
import { monthDayCount } from '@/lib/months';
import { getActivityIndexUnits } from '@/lib/product-copy';
import { median } from '@/lib/stats';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  createDistrictTranslator,
  translateDistrict,
  type DistrictTranslator,
} from '@/lib/i18n/districts';
import {
  DISTRICT_COMPARISON_DAILY_DAYS,
  DISTRICT_COMPARISON_HOURLY_DAYS,
  DISTRICT_COMPARISON_PEAK_HOURS,
  type DistrictComparisonIndicators,
  type DistrictComparisonRankingPeriod,
  type DistrictDailyDemandInput,
  type DistrictHourlyProfileInput,
  type DistrictStationAssignment,
} from '@/lib/district-comparison';
import type { DataState } from '@/lib/data-state';
import type { DistrictSeoRow } from '@/lib/seo-districts';

/**
 * Modelo puro de la ficha ampliada de barrio.
 *
 * Reutiliza las mismas entradas agregadas que `district-comparison`
 * (perfiles horarios de 30 días, demanda diaria de 90 días y rankings) para no
 * añadir consultas por estación. Las ausencias se mantienen como `null`: nunca
 * se rellenan con cero ni se inventan periodos.
 */

export const DISTRICT_RELIABILITY_METHODOLOGY_VERSION = 'district-reliability-v2';
/**
 * Pesos explícitos de la puntuación 0–100. La disponibilidad conserva el
 * reparto histórico (85%) y el 15% restante de episodios críticos se divide
 * entre episodios sin bicis (`empty`) y sin anclajes (`full`), sin mezclar
 * ambos tipos en una media común.
 */
export const DISTRICT_RELIABILITY_WEIGHTS = {
  bikes: 0.35,
  anchors: 0.25,
  peakHour: 0.25,
  episodesEmpty: 0.075,
  episodesFull: 0.075,
} as const;
/** Dentro de cada tipo de episodio, la duración media pesa 70% y la máxima 30%. */
export const DISTRICT_RELIABILITY_EPISODE_DURATION_WEIGHTS = {
  average: 0.7,
  maximum: 0.3,
} as const;
export const DISTRICT_RELIABILITY_EPISODE_CAP_MINUTES = 120;
export const DISTRICT_RELIABILITY_MIN_HOURLY_STATION_SHARE = 0.6;
export const DISTRICT_RELIABILITY_MIN_SAMPLES_PER_STATION = 24;
/** Ventana mensual máxima solicitable sobre `DailyStationStat`. */
export const DISTRICT_MONTHLY_EVOLUTION_MONTHS = 12;
export const DISTRICT_MONTHLY_MIN_COVERAGE_RATIO = 0.5;
export const DISTRICT_MONTHLY_MIN_MONTHS = 2;
export const DISTRICT_MONTHLY_MIN_DISTRICTS_FOR_MEDIAN = 1;

export const DISTRICT_RELIABILITY_FORMULA_LABEL =
  '100 × (0,35 × bicis + 0,25 × huecos + 0,25 × hora punta + 0,075 × episodios sin bicis + 0,075 × episodios sin anclajes)';

export const DISTRICT_RELIABILITY_EPISODE_FORMULA_LABEL =
  'cada tipo de episodio = 1 − (0,7 × duración media + 0,3 × duración máxima) / 120, acotado entre 0 y 1';

export type DistrictIndicatorKey =
  | 'occupancy'
  | 'activityPerStation'
  | 'activityPer100Anchors'
  | 'availabilityRiskHoursPerStation'
  | 'problemShare'
  | 'peakHourServiceShare'
  | 'dailyActivityPerStation';

export type DistrictIndicatorSnapshot = DistrictComparisonIndicators & {
  /** Proporción ponderada de horas-estación con servicio de bicis (1 − emptyShare). */
  bikeServiceShare: number | null;
  /** Proporción ponderada de horas-estación con huecos (1 − fullShare). */
  anchorServiceShare: number | null;
  /** Muestras agregadas en franjas de hora punta. */
  peakHourSampleCount: number;
};

export type DistrictIndicatorComparisonRow = {
  key: DistrictIndicatorKey;
  label: string;
  hint: string;
  value: number | null;
  cityMedian: number | null;
  valueDisplay: string;
  cityMedianDisplay: string;
  differenceDisplay: string;
  /** Número de barrios con dato usados en la mediana. */
  sampleCount: number;
  higherIsBetter: boolean | null;
};

export type DistrictCriticalEpisodeInput = {
  stationId: string;
  avgEmptyEpisodeMinutes: number;
  avgFullEpisodeMinutes: number;
  maxEmptyEpisodeMinutes?: number;
  maxFullEpisodeMinutes?: number;
  /** Total de episodios de la estación (ambos tipos), por compatibilidad. */
  episodeCount: number;
  /** Recuento por tipo cuando la fuente los separa; si faltan se usa `episodeCount`. */
  emptyEpisodeCount?: number;
  fullEpisodeCount?: number;
};

/** Agregado mensual por estación leído en una única consulta de `DailyStationStat`. */
export type DistrictMonthlyDemandInput = {
  stationId: string;
  monthKey: string;
  demandScore: number;
  avgOccupancy?: number;
  sampleCount: number;
  observedDays: number;
};

export type DistrictMonthlyEvolutionStatus =
  | 'ok'
  | 'partial'
  | 'insufficient'
  | 'unavailable';

export type DistrictMonthlyEvolutionSource = 'monthly-station-stats' | 'daily-demand';

export type DistrictReliabilityComponent = {
  key: 'bikes' | 'anchors' | 'peakHour' | 'episodesEmpty' | 'episodesFull';
  label: string;
  weight: number;
  value: number | null;
  weightedPoints: number | null;
  hint: string;
};

export type DistrictReliabilityModel = {
  score: number | null;
  hasSufficientEvidence: boolean;
  components: DistrictReliabilityComponent[];
  coverage: {
    stationCount: number;
    hourlyStationCount: number;
    hourlySampleCount: number;
    peakHourSampleCount: number;
    hourlyCoverageShare: number | null;
    episodeStationCount: number;
    episodeCount: number;
    /** Media combinada histórica (ambos tipos), solo por compatibilidad. */
    episodeAverageMinutes: number | null;
    emptyEpisodeCount: number;
    fullEpisodeCount: number;
    episodeAverageEmptyMinutes: number | null;
    episodeAverageFullMinutes: number | null;
    episodeMaxEmptyMinutes: number | null;
    episodeMaxFullMinutes: number | null;
  };
  periods: {
    hourlyDays: number;
    episodeDays: number;
    label: string;
  };
  formulaLabel: string;
  episodeFormulaLabel: string;
  episodeCapMinutes: number;
  methodologyVersion: string;
  reasons: string[];
  /** Frescura del snapshot de disponibilidad que acompaña al cálculo. */
  dataState: DataState;
  recordedAt: string | null;
  generatedAt: string | null;
};

export type DistrictMonthlyCoverage = {
  observedStations: number;
  totalStations: number;
  stationDays: number;
  distinctDays: number;
  expectedDays: number;
  coverageRatio: number | null;
  sufficient: boolean;
};

export type DistrictMonthlyTargetPoint = {
  activityPerStationDay: number;
  occupancy: number | null;
  stationDays: number;
  observedStations: number;
  coverageRatio: number | null;
};

export type DistrictMonthlyEvolutionPoint = {
  monthKey: string;
  isProvisional: boolean;
  target: DistrictMonthlyTargetPoint | null;
  targetCoverage: DistrictMonthlyCoverage;
  cityMedian: {
    activityPerStationDay: number | null;
    occupancy: number | null;
    districtsCount: number;
  };
};

export type DistrictMonthlyEvolutionCoverage = {
  windowMonths: number;
  observedMonths: number;
  sufficientMonths: number;
  requiredMonths: number;
  observedStations: number;
  totalStations: number;
  stationDays: number;
  expectedStationDays: number;
  coverageRatio: number | null;
};

export type DistrictMonthlyEvolutionModel = {
  hasSufficientEvidence: boolean;
  status: DistrictMonthlyEvolutionStatus;
  source: DistrictMonthlyEvolutionSource;
  fallbackUsed: boolean;
  periodDays: number;
  /** `null` en la ruta legacy que solo dispone de demanda diaria (90 días). */
  windowMonths: number | null;
  availableMonths: number;
  coverage: DistrictMonthlyEvolutionCoverage;
  points: DistrictMonthlyEvolutionPoint[];
  reasons: string[];
};

export type DistrictHourlyPoint = {
  hour: number;
  sampleCount: number;
  stationCount: number;
  emptyShare: number | null;
  fullShare: number | null;
  problemShare: number | null;
  avgBikes: number | null;
  avgAnchors: number | null;
  avgOccupancy: number | null;
  isPeak: boolean;
};

export type DistrictHourlyProfileModel = {
  points: DistrictHourlyPoint[];
  coverage: {
    stationCount: number;
    totalStations: number;
    sampleCount: number;
    periodDays: number;
    hoursWithData: number;
  };
};

export type DistrictProfileModel = {
  slug: string;
  name: string;
  indicators: DistrictIndicatorSnapshot;
  indicatorRows: DistrictIndicatorComparisonRow[];
  hourlyProfile: DistrictHourlyProfileModel;
  monthly: DistrictMonthlyEvolutionModel;
  reliability: DistrictReliabilityModel;
  periods: {
    snapshotAt: string | null;
    ranking: DistrictComparisonRankingPeriod | null;
    hourlyDays: number;
    dailyDays: number;
  };
  generatedAt: string | null;
  recordedAt: string | null;
  dataState: DataState;
};

export type BuildDistrictProfileInput = {
  districtSlug: string;
  rows: readonly DistrictSeoRow[];
  stationDistricts: readonly DistrictStationAssignment[];
  hourlyProfiles: readonly DistrictHourlyProfileInput[];
  dailyDemand: readonly DistrictDailyDemandInput[];
  criticalEpisodes: Readonly<Record<string, DistrictCriticalEpisodeInput>>;
  criticalEpisodesAvailable: boolean;
  /** Serie mensual extendida (12 meses). Si falta, se conserva la ruta de 90 días. */
  monthlyDemand?: readonly DistrictMonthlyDemandInput[];
  monthlyDemandAvailable?: boolean;
  monthlyWindowMonths?: number;
  monthlyDays?: number;
  rankingPeriod?: DistrictComparisonRankingPeriod | null;
  rankingDataAvailable?: boolean;
  generatedAt?: string | null;
  recordedAt?: string | null;
  dataState?: DataState;
  nowIso?: string;
  hourlyDays?: number;
  dailyDays?: number;
  locale?: Locale;
};

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function toNonNegativeNumber(value: unknown): number {
  const numeric = toFiniteNumber(value);
  return numeric !== null && numeric > 0 ? numeric : 0;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function medianOrNull(values: readonly number[]): number | null {
  const finite = values.filter((value) => Number.isFinite(value));
  return finite.length > 0 ? median(finite) : null;
}

function isPeakHour(hour: number): boolean {
  const normalized = ((Math.trunc(hour) % 24) + 24) % 24;
  return (DISTRICT_COMPARISON_PEAK_HOURS as readonly number[]).includes(normalized);
}

function normalizeSlug(value: string): string {
  return value.trim().toLowerCase();
}

function aggregateHourlyProfiles(
  profiles: readonly DistrictHourlyProfileInput[],
  stationIds: ReadonlySet<string>,
) {
  let totalSamples = 0;
  let emptyWeighted = 0;
  let fullWeighted = 0;
  let problemWeighted = 0;
  let peakSamples = 0;
  let peakProblemWeighted = 0;
  const stations = new Set<string>();

  for (const row of profiles) {
    if (!stationIds.has(row.stationId)) continue;
    const samples = toFiniteNumber(row.sampleCount);
    if (samples === null || samples <= 0) continue;
    const emptyShare = toFiniteNumber(row.emptyShare);
    const fullShare = toFiniteNumber(row.fullShare);
    if (emptyShare === null && fullShare === null) continue;
    const hour = toFiniteNumber(row.hour);
    if (hour === null) continue;

    const empty = clamp01(Math.max(0, emptyShare ?? 0));
    const full = clamp01(Math.max(0, fullShare ?? 0));
    const unavailable = clamp01(empty + full);

    totalSamples += samples;
    emptyWeighted += empty * samples;
    fullWeighted += full * samples;
    problemWeighted += unavailable * samples;
    stations.add(row.stationId);

    if (isPeakHour(hour)) {
      peakSamples += samples;
      peakProblemWeighted += unavailable * samples;
    }
  }

  const problemShare = totalSamples > 0 ? clamp01(problemWeighted / totalSamples) : null;
  const bikeServiceShare = totalSamples > 0 ? clamp01(1 - emptyWeighted / totalSamples) : null;
  const anchorServiceShare = totalSamples > 0 ? clamp01(1 - fullWeighted / totalSamples) : null;
  const peakHourProblemShare = peakSamples > 0 ? clamp01(peakProblemWeighted / peakSamples) : null;

  return {
    problemShare,
    bikeServiceShare,
    anchorServiceShare,
    peakHourServiceShare:
      peakHourProblemShare !== null ? clamp01(1 - peakHourProblemShare) : null,
    hourlyStationCount: stations.size,
    hourlySampleCount: totalSamples,
    peakHourSampleCount: peakSamples,
  };
}

export function buildDistrictHourlyProfile(input: {
  profiles: readonly DistrictHourlyProfileInput[];
  stationIds: ReadonlySet<string>;
  periodDays: number;
}): DistrictHourlyProfileModel {
  const buckets = new Map<
    number,
    {
      sampleCount: number;
      stations: Set<string>;
      emptyWeighted: number;
      fullWeighted: number;
      problemWeighted: number;
      bikesWeighted: number;
      anchorsWeighted: number;
      occupancyWeighted: number;
      detailSamples: number;
      occupancySamples: number;
    }
  >();
  const coveredStations = new Set<string>();
  let totalSamples = 0;

  for (const row of input.profiles) {
    if (!input.stationIds.has(row.stationId)) continue;
    const samples = toFiniteNumber(row.sampleCount);
    if (samples === null || samples <= 0) continue;
    const hourValue = toFiniteNumber(row.hour);
    if (hourValue === null) continue;
    const hour = ((Math.trunc(hourValue) % 24) + 24) % 24;
    const emptyShare = toFiniteNumber(row.emptyShare);
    const fullShare = toFiniteNumber(row.fullShare);
    if (emptyShare === null && fullShare === null) continue;
    const empty = clamp01(Math.max(0, emptyShare ?? 0));
    const full = clamp01(Math.max(0, fullShare ?? 0));
    const problem = clamp01(empty + full);
    const bucket =
      buckets.get(hour) ??
      {
        sampleCount: 0,
        stations: new Set<string>(),
        emptyWeighted: 0,
        fullWeighted: 0,
        problemWeighted: 0,
        bikesWeighted: 0,
        anchorsWeighted: 0,
        occupancyWeighted: 0,
        detailSamples: 0,
        occupancySamples: 0,
      };
    bucket.sampleCount += samples;
    bucket.stations.add(row.stationId);
    bucket.emptyWeighted += empty * samples;
    bucket.fullWeighted += full * samples;
    bucket.problemWeighted += problem * samples;
    const avgBikes = toFiniteNumber(row.avgBikes);
    const avgAnchors = toFiniteNumber(row.avgAnchors);
    const avgOccupancy = toFiniteNumber(row.avgOccupancy);
    if (avgBikes !== null || avgAnchors !== null) {
      bucket.detailSamples += samples;
      bucket.bikesWeighted += (avgBikes ?? 0) * samples;
      bucket.anchorsWeighted += (avgAnchors ?? 0) * samples;
    }
    if (avgOccupancy !== null) {
      bucket.occupancySamples += samples;
      bucket.occupancyWeighted += clamp01(avgOccupancy) * samples;
    }
    buckets.set(hour, bucket);
    coveredStations.add(row.stationId);
    totalSamples += samples;
  }

  const points: DistrictHourlyPoint[] = Array.from(buckets.entries())
    .sort(([left], [right]) => left - right)
    .map(([hour, bucket]) => ({
      hour,
      sampleCount: bucket.sampleCount,
      stationCount: bucket.stations.size,
      emptyShare: bucket.sampleCount > 0 ? bucket.emptyWeighted / bucket.sampleCount : null,
      fullShare: bucket.sampleCount > 0 ? bucket.fullWeighted / bucket.sampleCount : null,
      problemShare: bucket.sampleCount > 0 ? bucket.problemWeighted / bucket.sampleCount : null,
      avgBikes:
        bucket.detailSamples > 0 ? bucket.bikesWeighted / bucket.detailSamples : null,
      avgAnchors:
        bucket.detailSamples > 0 ? bucket.anchorsWeighted / bucket.detailSamples : null,
      avgOccupancy:
        bucket.occupancySamples > 0
          ? bucket.occupancyWeighted / bucket.occupancySamples
          : null,
      isPeak: isPeakHour(hour),
    }));

  return {
    points,
    coverage: {
      stationCount: coveredStations.size,
      totalStations: input.stationIds.size,
      sampleCount: totalSamples,
      periodDays: Math.max(0, Math.trunc(input.periodDays)),
      hoursWithData: points.length,
    },
  };
}

function aggregateDailyDemand(
  rows: readonly DistrictDailyDemandInput[],
  stationIds: ReadonlySet<string>,
) {
  const demandByStationDay = new Map<string, number>();
  const days = new Set<string>();
  const stations = new Set<string>();
  let sampleCount = 0;

  for (const row of rows) {
    if (!stationIds.has(row.stationId)) continue;
    const samples = toFiniteNumber(row.sampleCount);
    if (samples === null || samples <= 0 || !row.day) continue;
    const demand = toFiniteNumber(row.demandScore);
    if (demand === null || demand < 0) continue;

    const key = `${row.stationId}|${row.day}`;
    demandByStationDay.set(key, (demandByStationDay.get(key) ?? 0) + demand);
    days.add(row.day);
    stations.add(row.stationId);
    sampleCount += samples;
  }

  const stationDays = demandByStationDay.size;
  const totalDemand = Array.from(demandByStationDay.values()).reduce(
    (sum, value) => sum + value,
    0,
  );

  return {
    dailyActivityPerStation: stationDays > 0 ? totalDemand / stationDays : null,
    dailyStationCount: stations.size,
    dailyDays: days.size,
    dailyStationDays: stationDays,
    dailySampleCount: sampleCount,
  };
}

export function buildDistrictIndicatorSnapshot(input: {
  row: DistrictSeoRow;
  stationIds: ReadonlySet<string>;
  hourlyProfiles: readonly DistrictHourlyProfileInput[];
  dailyDemand: readonly DistrictDailyDemandInput[];
  rankingDataAvailable: boolean;
}): DistrictIndicatorSnapshot {
  const { row, stationIds, hourlyProfiles, dailyDemand, rankingDataAvailable } = input;
  const stationCount = Number.isFinite(row.stationCount)
    ? Math.max(0, Math.trunc(row.stationCount))
    : 0;
  const capacity = toNonNegativeNumber(row.capacity);
  const bikesAvailable = toNonNegativeNumber(row.bikesAvailable);
  const anchorsFree = toNonNegativeNumber(row.anchorsFree);
  const occupancy = capacity > 0 ? clamp01(bikesAvailable / capacity) : null;
  const averageCapacityPerStation =
    stationCount > 0 && capacity > 0 ? capacity / stationCount : null;
  const activityPerStation =
    rankingDataAvailable && !row.incompleteTurnover ? row.avgTurnover : null;
  const activityPer100Anchors =
    activityPerStation !== null &&
    averageCapacityPerStation !== null &&
    averageCapacityPerStation > 0
      ? (activityPerStation / averageCapacityPerStation) * 100
      : null;
  const availabilityRiskHoursPerStation =
    rankingDataAvailable && !row.incompleteAvailability
      ? row.avgAvailabilityRisk
      : null;
  const hourly = aggregateHourlyProfiles(hourlyProfiles, stationIds);
  const daily = aggregateDailyDemand(dailyDemand, stationIds);

  return {
    stationCount,
    capacity,
    bikesAvailable,
    anchorsFree,
    occupancy,
    activityPerStation,
    activityPer100Anchors,
    availabilityRiskHoursPerStation,
    problemShare: hourly.problemShare,
    peakHourServiceShare: hourly.peakHourServiceShare,
    dailyActivityPerStation: daily.dailyActivityPerStation,
    bikeServiceShare: hourly.bikeServiceShare,
    anchorServiceShare: hourly.anchorServiceShare,
    hourlyStationCount: hourly.hourlyStationCount,
    hourlySampleCount: hourly.hourlySampleCount,
    peakHourSampleCount: hourly.peakHourSampleCount,
    dailyStationCount: daily.dailyStationCount,
    dailyDays: daily.dailyDays,
    dailyStationDays: daily.dailyStationDays,
    dailySampleCount: daily.dailySampleCount,
  };
}

type IndicatorDefinition = {
  key: DistrictIndicatorKey;
  label: string;
  hint: string;
  pick: (indicators: DistrictIndicatorSnapshot) => number | null;
  format: (value: number | null) => string;
  difference?: { percentPoints?: boolean; suffix?: string };
  higherIsBetter: boolean | null;
};

function formatPercentValue(
  value: number | null,
  locale: Locale = DEFAULT_LOCALE,
  t: DistrictTranslator = createDistrictTranslator(locale),
): string {
  if (value === null) return t('district.format.noData');
  return t('district.format.percent', {
    value: formatDecimal(value * 100, locale),
  });
}

function formatNumberValue(
  value: number | null,
  suffix = '',
  locale: Locale = DEFAULT_LOCALE,
  t: DistrictTranslator = createDistrictTranslator(locale),
): string {
  if (value === null) return t('district.format.noData');
  return suffix
    ? `${formatDecimal(value, locale)} ${suffix}`
    : formatDecimal(value, locale);
}

function formatSignedDifference(
  value: number | null,
  reference: number | null,
  options: { percentPoints?: boolean; suffix?: string } = {},
  locale: Locale = DEFAULT_LOCALE,
  t: DistrictTranslator = createDistrictTranslator(locale),
): string {
  if (value === null || reference === null) {
    return t('district.format.noComparableData');
  }
  const difference = options.percentPoints
    ? (value - reference) * 100
    : value - reference;
  const sign = difference > 0 ? '+' : '';
  const suffix = options.percentPoints
    ? ' pp'
    : options.suffix
      ? ` ${options.suffix}`
      : '';
  return `${sign}${formatDecimal(difference, locale)}${suffix}`;
}

function buildIndicatorDefinitions(
  locale: Locale = DEFAULT_LOCALE,
  t: DistrictTranslator = createDistrictTranslator(locale),
): readonly IndicatorDefinition[] {
  const units = getActivityIndexUnits(locale);
  const peakHours = t('district.compare.peakHoursLabel');
  const tensionSuffix = `${units.total} / 100 ${t('district.compare.unit.docks')}`;

  return [
    {
      key: 'occupancy',
      label: t('district.indicator.occupancy.label'),
      hint: t('district.indicator.occupancy.hint'),
      pick: (indicators) => indicators.occupancy,
      format: (value) => formatPercentValue(value, locale, t),
      difference: { percentPoints: true },
      higherIsBetter: true,
    },
    {
      key: 'activityPerStation',
      label: t('district.indicator.activityPerStation.label'),
      hint: t('district.indicator.activityPerStation.hint', { unit: units.total }),
      pick: (indicators) => indicators.activityPerStation,
      format: (value) => formatNumberValue(value, units.total, locale, t),
      difference: { suffix: units.total },
      higherIsBetter: true,
    },
    {
      key: 'activityPer100Anchors',
      label: t('district.indicator.activityPer100Anchors.label'),
      hint: t('district.indicator.activityPer100Anchors.hint', { unit: units.total }),
      pick: (indicators) => indicators.activityPer100Anchors,
      format: (value) =>
        value === null
          ? t('district.format.noData')
          : t('district.indicator.activityPer100Anchors.value', {
              value: formatDecimal(value, locale),
              unit: units.total,
            }),
      difference: { suffix: tensionSuffix },
      higherIsBetter: true,
    },
    {
      key: 'availabilityRiskHoursPerStation',
      label: t('district.indicator.availabilityRiskHoursPerStation.label'),
      hint: t('district.indicator.availabilityRiskHoursPerStation.hint'),
      pick: (indicators) => indicators.availabilityRiskHoursPerStation,
      format: (value) => formatNumberValue(value, 'h', locale, t),
      difference: { suffix: 'h' },
      higherIsBetter: false,
    },
    {
      key: 'problemShare',
      label: t('district.indicator.problemShare.label'),
      hint: t('district.indicator.problemShare.hint', {
        days: DISTRICT_COMPARISON_HOURLY_DAYS,
      }),
      pick: (indicators) => indicators.problemShare,
      format: (value) => formatPercentValue(value, locale, t),
      difference: { percentPoints: true },
      higherIsBetter: false,
    },
    {
      key: 'peakHourServiceShare',
      label: t('district.indicator.peakHourServiceShare.label'),
      hint: t('district.indicator.peakHourServiceShare.hint', {
        peakHours,
        days: DISTRICT_COMPARISON_HOURLY_DAYS,
      }),
      pick: (indicators) => indicators.peakHourServiceShare,
      format: (value) => formatPercentValue(value, locale, t),
      difference: { percentPoints: true },
      higherIsBetter: true,
    },
    {
      key: 'dailyActivityPerStation',
      label: t('district.indicator.dailyActivityPerStation.label'),
      hint: t('district.indicator.dailyActivityPerStation.hint', {
        unit: units.perDay,
        days: DISTRICT_COMPARISON_DAILY_DAYS,
      }),
      pick: (indicators) => indicators.dailyActivityPerStation,
      format: (value) => formatNumberValue(value, units.perDay, locale, t),
      difference: { suffix: units.perDay },
      higherIsBetter: true,
    },
  ];
}

function buildStationIdsByDistrict(
  rows: readonly DistrictSeoRow[],
  stationDistricts: readonly DistrictStationAssignment[],
): Map<string, Set<string>> {
  const known = new Set(rows.map((row) => row.slug));
  const map = new Map<string, Set<string>>();
  for (const assignment of stationDistricts) {
    if (!known.has(assignment.districtSlug)) continue;
    const current = map.get(assignment.districtSlug) ?? new Set<string>();
    current.add(assignment.stationId);
    map.set(assignment.districtSlug, current);
  }
  return map;
}

function buildIndicatorRows(
  target: DistrictIndicatorSnapshot,
  snapshots: readonly DistrictIndicatorSnapshot[],
  locale: Locale = DEFAULT_LOCALE,
  t: DistrictTranslator = createDistrictTranslator(locale),
): DistrictIndicatorComparisonRow[] {
  return buildIndicatorDefinitions(locale, t).map((definition) => {
    const value = definition.pick(target);
    const values = snapshots
      .map((snapshot) => definition.pick(snapshot))
      .filter((candidate): candidate is number => candidate !== null && Number.isFinite(candidate));
    const cityMedian = medianOrNull(values);

    return {
      key: definition.key,
      label: definition.label,
      hint: definition.hint,
      value,
      cityMedian,
      valueDisplay: definition.format(value),
      cityMedianDisplay: definition.format(cityMedian),
      differenceDisplay: formatSignedDifference(
        value,
        cityMedian,
        definition.difference,
        locale,
        t,
      ),
      sampleCount: values.length,
      higherIsBetter: definition.higherIsBetter,
    };
  });
}

function parseMonthKeyFromDay(day: string): string | null {
  return /^\d{4}-(?:0[1-9]|1[0-2])/.test(day) ? day.slice(0, 7) : null;
}

function normalizeMonthKey(value: string): string | null {
  const trimmed = value.trim();
  return /^\d{4}-(?:0[1-9]|1[0-2])$/.test(trimmed) ? trimmed : null;
}

function currentMonthDayCount(monthKey: string, nowIso: string): number {
  const totalDays = monthDayCount(monthKey);
  if (totalDays <= 0) return 0;
  const currentMonth = /^\d{4}-\d{2}/.test(nowIso) ? nowIso.slice(0, 7) : null;
  if (monthKey < (currentMonth ?? '')) return totalDays;
  if (monthKey > (currentMonth ?? '')) return 0;
  const day = Number(nowIso.slice(8, 10));
  return Number.isFinite(day) && day > 0 ? Math.min(totalDays, day) : totalDays;
}

function monthlyWindowDays(nowIso: string, months: number): number {
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(nowMs)) return 365;
  const now = new Date(nowMs);
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1),
  );
  const elapsed = Math.ceil((now.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  return Math.max(1, elapsed);
}

function buildDistrictMonthAggregate(input: {
  monthKey: string;
  expectedDays: number;
  stationIds: ReadonlySet<string>;
  dailyDemand: readonly DistrictDailyDemandInput[];
}) {
  const stationDayMap = new Map<
    string,
    { stationId: string; day: string; demand: number; samples: number; occupancyWeighted: number; occupancySamples: number }
  >();

  for (const row of input.dailyDemand) {
    if (!input.stationIds.has(row.stationId)) continue;
    if (!row.day.startsWith(`${input.monthKey}-`)) continue;
    const samples = toFiniteNumber(row.sampleCount);
    const demand = toFiniteNumber(row.demandScore);
    if (samples === null || samples <= 0 || demand === null || demand < 0) continue;

    const key = `${row.stationId}|${row.day}`;
    const current =
      stationDayMap.get(key) ?? {
        stationId: row.stationId,
        day: row.day,
        demand: 0,
        samples: 0,
        occupancyWeighted: 0,
        occupancySamples: 0,
      };
    current.demand += demand;
    current.samples += samples;
    const occupancy = toFiniteNumber(row.avgOccupancy);
    if (occupancy !== null) {
      current.occupancyWeighted += clamp01(occupancy) * samples;
      current.occupancySamples += samples;
    }
    stationDayMap.set(key, current);
  }

  const entries = Array.from(stationDayMap.values());
  const stations = new Set(entries.map((entry) => entry.stationId));
  const days = new Set(entries.map((entry) => entry.day));
  const stationDays = entries.length;
  const totalDemand = entries.reduce((sum, entry) => sum + entry.demand, 0);
  const occupancySamples = entries.reduce((sum, entry) => sum + entry.occupancySamples, 0);
  const occupancyWeighted = entries.reduce((sum, entry) => sum + entry.occupancyWeighted, 0);
  const totalStations = input.stationIds.size;
  const expectedStationDays = totalStations * input.expectedDays;
  const coverageRatio =
    expectedStationDays > 0 && stationDays > 0
      ? clamp01(stationDays / expectedStationDays)
      : null;
  const sufficient =
    stationDays > 0 &&
    coverageRatio !== null &&
    coverageRatio >= DISTRICT_MONTHLY_MIN_COVERAGE_RATIO;

  return {
    coverage: {
      observedStations: stations.size,
      totalStations,
      stationDays,
      distinctDays: days.size,
      expectedDays: input.expectedDays,
      coverageRatio,
      sufficient,
    } satisfies DistrictMonthlyCoverage,
    target: sufficient
      ? ({
          activityPerStationDay: totalDemand / stationDays,
          occupancy: occupancySamples > 0 ? occupancyWeighted / occupancySamples : null,
          stationDays,
          observedStations: stations.size,
          coverageRatio,
        } satisfies DistrictMonthlyTargetPoint)
      : null,
    stationIds: stations,
  };
}

function buildDistrictMonthAggregateFromMonthly(input: {
  monthKey: string;
  expectedDays: number;
  stationIds: ReadonlySet<string>;
  monthlyDemand: readonly DistrictMonthlyDemandInput[];
}) {
  const stationMap = new Map<
    string,
    {
      stationId: string;
      demand: number;
      samples: number;
      occupancyWeighted: number;
      occupancySamples: number;
      observedDays: number;
    }
  >();

  for (const row of input.monthlyDemand) {
    if (!input.stationIds.has(row.stationId)) continue;
    const monthKey = normalizeMonthKey(row.monthKey);
    if (monthKey !== input.monthKey) continue;
    const samples = toFiniteNumber(row.sampleCount);
    const demand = toFiniteNumber(row.demandScore);
    const observedDaysRaw = toFiniteNumber(row.observedDays);
    if (samples === null || samples <= 0 || demand === null || demand < 0) continue;
    if (observedDaysRaw === null || observedDaysRaw <= 0) continue;
    const maxDays = input.expectedDays > 0 ? input.expectedDays : Math.trunc(observedDaysRaw);
    const observedDays = Math.max(1, Math.min(maxDays, Math.trunc(observedDaysRaw)));

    const current =
      stationMap.get(row.stationId) ?? {
        stationId: row.stationId,
        demand: 0,
        samples: 0,
        occupancyWeighted: 0,
        occupancySamples: 0,
        observedDays: 0,
      };
    current.demand += demand;
    current.samples += samples;
    current.observedDays = Math.max(current.observedDays, observedDays);
    const occupancy = toFiniteNumber(row.avgOccupancy);
    if (occupancy !== null) {
      current.occupancyWeighted += clamp01(occupancy) * samples;
      current.occupancySamples += samples;
    }
    stationMap.set(row.stationId, current);
  }

  const entries = Array.from(stationMap.values());
  const stations = new Set(entries.map((entry) => entry.stationId));
  const stationDays = entries.reduce((sum, entry) => sum + entry.observedDays, 0);
  const distinctDays = entries.reduce((max, entry) => Math.max(max, entry.observedDays), 0);
  const totalDemand = entries.reduce((sum, entry) => sum + entry.demand, 0);
  const occupancySamples = entries.reduce((sum, entry) => sum + entry.occupancySamples, 0);
  const occupancyWeighted = entries.reduce((sum, entry) => sum + entry.occupancyWeighted, 0);
  const totalStations = input.stationIds.size;
  const expectedStationDays = totalStations * input.expectedDays;
  const coverageRatio =
    expectedStationDays > 0 && stationDays > 0
      ? clamp01(stationDays / expectedStationDays)
      : null;
  const sufficient =
    stationDays > 0 &&
    coverageRatio !== null &&
    coverageRatio >= DISTRICT_MONTHLY_MIN_COVERAGE_RATIO;

  return {
    coverage: {
      observedStations: stations.size,
      totalStations,
      stationDays,
      distinctDays,
      expectedDays: input.expectedDays,
      coverageRatio,
      sufficient,
    } satisfies DistrictMonthlyCoverage,
    target: sufficient
      ? ({
          activityPerStationDay: totalDemand / stationDays,
          occupancy: occupancySamples > 0 ? occupancyWeighted / occupancySamples : null,
          stationDays,
          observedStations: stations.size,
          coverageRatio,
        } satisfies DistrictMonthlyTargetPoint)
      : null,
    stationIds: stations,
  };
}

export function buildDistrictMonthlyEvolution(input: {
  targetSlug: string;
  rows: readonly DistrictSeoRow[];
  stationDistricts: readonly DistrictStationAssignment[];
  dailyDemand?: readonly DistrictDailyDemandInput[];
  monthlyDemand?: readonly DistrictMonthlyDemandInput[];
  /** `false` indica que la consulta mensual falló y se degrada a la serie diaria. */
  monthlyAvailable?: boolean;
  windowMonths?: number;
  nowIso: string;
  periodDays?: number;
  locale?: Locale;
}): DistrictMonthlyEvolutionModel {
  const locale = input.locale ?? DEFAULT_LOCALE;
  const t = createDistrictTranslator(locale);
  const dailyDemand = input.dailyDemand ?? [];
  const requestedMonthly =
    input.monthlyDemand !== undefined || input.monthlyAvailable !== undefined;
  const requestedWindowMonths = Math.max(
    1,
    Math.min(
      DISTRICT_MONTHLY_EVOLUTION_MONTHS,
      Math.trunc(input.windowMonths ?? DISTRICT_MONTHLY_EVOLUTION_MONTHS),
    ),
  );
  let useMonthly =
    input.monthlyDemand !== undefined && input.monthlyAvailable !== false;
  let fallbackUsed = false;
  if (requestedMonthly) {
    const monthlyHasRows = (input.monthlyDemand?.length ?? 0) > 0;
    if (!useMonthly || !monthlyHasRows) {
      if (dailyDemand.length > 0) {
        useMonthly = false;
        fallbackUsed = true;
      } else if (input.monthlyAvailable === false) {
        useMonthly = false;
        fallbackUsed = true;
      }
    }
  }
  const windowMonths = useMonthly ? requestedWindowMonths : null;
  const periodDays =
    input.periodDays ??
    (useMonthly
      ? monthlyWindowDays(input.nowIso, requestedWindowMonths)
      : DISTRICT_COMPARISON_DAILY_DAYS);
  const stationIdsByDistrict = buildStationIdsByDistrict(input.rows, input.stationDistricts);
  const knownStationIds = new Set<string>();
  for (const ids of stationIdsByDistrict.values()) {
    for (const stationId of ids) knownStationIds.add(stationId);
  }

  const monthKeys = Array.from(
    new Set(
      (useMonthly ? input.monthlyDemand ?? [] : dailyDemand)
        .filter((row) => knownStationIds.has(row.stationId))
        .map((row) =>
          useMonthly
            ? normalizeMonthKey((row as DistrictMonthlyDemandInput).monthKey)
            : parseMonthKeyFromDay((row as DistrictDailyDemandInput).day),
        )
        .filter((monthKey): monthKey is string => monthKey !== null),
    ),
  )
    .sort((left, right) => left.localeCompare(right))
    .slice(-(windowMonths ?? DISTRICT_MONTHLY_EVOLUTION_MONTHS));

  const currentMonth = /^\d{4}-\d{2}/.test(input.nowIso) ? input.nowIso.slice(0, 7) : '';
  const targetObservedStations = new Set<string>();
  let targetStationDays = 0;
  let targetExpectedStationDays = 0;
  const points: DistrictMonthlyEvolutionPoint[] = monthKeys.map((monthKey) => {
    const expectedDays = currentMonthDayCount(monthKey, input.nowIso);
    const byDistrict = new Map<
      string,
      ReturnType<typeof buildDistrictMonthAggregate>
    >();

    for (const row of input.rows) {
      byDistrict.set(
        row.slug,
        useMonthly
          ? buildDistrictMonthAggregateFromMonthly({
              monthKey,
              expectedDays,
              stationIds: stationIdsByDistrict.get(row.slug) ?? new Set<string>(),
              monthlyDemand: input.monthlyDemand ?? [],
            })
          : buildDistrictMonthAggregate({
              monthKey,
              expectedDays,
              stationIds: stationIdsByDistrict.get(row.slug) ?? new Set<string>(),
              dailyDemand,
            }),
      );
    }

    const targetEntry = byDistrict.get(input.targetSlug);
    if (targetEntry) {
      targetStationDays += targetEntry.coverage.stationDays;
      targetExpectedStationDays +=
        targetEntry.coverage.totalStations * targetEntry.coverage.expectedDays;
      for (const stationId of targetEntry.stationIds) {
        targetObservedStations.add(stationId);
      }
    }
    const eligible = Array.from(byDistrict.values()).filter((entry) => entry.target !== null);
    const activityValues = eligible
      .map((entry) => entry.target?.activityPerStationDay)
      .filter((value): value is number => value !== undefined && Number.isFinite(value));
    const occupancyValues = eligible
      .map((entry) => entry.target?.occupancy)
      .filter((value): value is number => value !== undefined && value !== null && Number.isFinite(value));

    return {
      monthKey,
      isProvisional: monthKey === currentMonth,
      target: targetEntry?.target ?? null,
      targetCoverage: targetEntry?.coverage ?? {
        observedStations: 0,
        totalStations: stationIdsByDistrict.get(input.targetSlug)?.size ?? 0,
        stationDays: 0,
        distinctDays: 0,
        expectedDays,
        coverageRatio: null,
        sufficient: false,
      },
      cityMedian: {
        activityPerStationDay: medianOrNull(activityValues),
        occupancy: medianOrNull(occupancyValues),
        districtsCount: eligible.length,
      },
    };
  });

  const sufficientPoints = points.filter(
    (point) =>
      point.target !== null &&
      point.cityMedian.districtsCount >= DISTRICT_MONTHLY_MIN_DISTRICTS_FOR_MEDIAN,
  );
  const blockingReasons: string[] = [];
  if (points.length === 0) {
    blockingReasons.push(t('district.monthly.reason.noDemand'));
  } else if (sufficientPoints.length < DISTRICT_MONTHLY_MIN_MONTHS) {
    blockingReasons.push(
      t(
        sufficientPoints.length === 1
          ? 'district.monthly.reason.insufficientMonths.one'
          : 'district.monthly.reason.insufficientMonths.other',
        {
          count: formatInteger(sufficientPoints.length, locale),
          minimum: DISTRICT_MONTHLY_MIN_MONTHS,
        },
      ),
    );
  }
  const warningReasons: string[] = [];
  if (fallbackUsed) {
    warningReasons.push(t('district.monthly.reason.fallback'));
  }
  const reasons = [...blockingReasons, ...warningReasons];
  const hasSufficientEvidence =
    sufficientPoints.length >= DISTRICT_MONTHLY_MIN_MONTHS && blockingReasons.length === 0;
  const status: DistrictMonthlyEvolutionStatus =
    points.length === 0
      ? 'unavailable'
      : !hasSufficientEvidence
        ? 'insufficient'
        : fallbackUsed
          ? 'partial'
          : 'ok';
  const observedMonths = points.filter(
    (point) => point.targetCoverage.stationDays > 0,
  ).length;
  const totalStations = stationIdsByDistrict.get(input.targetSlug)?.size ?? 0;
  const coverageRatio =
    targetExpectedStationDays > 0 && targetStationDays > 0
      ? clamp01(targetStationDays / targetExpectedStationDays)
      : null;

  return {
    hasSufficientEvidence,
    status,
    source: useMonthly ? 'monthly-station-stats' : 'daily-demand',
    fallbackUsed,
    periodDays,
    windowMonths,
    availableMonths: observedMonths,
    coverage: {
      windowMonths: windowMonths ?? points.length,
      observedMonths,
      sufficientMonths: sufficientPoints.length,
      requiredMonths: DISTRICT_MONTHLY_MIN_MONTHS,
      observedStations: targetObservedStations.size,
      totalStations,
      stationDays: targetStationDays,
      expectedStationDays: targetExpectedStationDays,
      coverageRatio,
    },
    points,
    reasons,
  };
}

function buildReliabilityComponent(
  key: DistrictReliabilityComponent['key'],
  label: string,
  weight: number,
  value: number | null,
  hint: string,
): DistrictReliabilityComponent {
  return {
    key,
    label,
    weight,
    value: value === null ? null : clamp01(value),
    weightedPoints:
      value === null ? null : roundTo(clamp01(value) * weight * 100, 1),
    hint,
  };
}

export function buildDistrictReliability(input: {
  indicators: DistrictIndicatorSnapshot;
  stationIds: ReadonlySet<string>;
  criticalEpisodes: Readonly<Record<string, DistrictCriticalEpisodeInput>>;
  criticalEpisodesAvailable: boolean;
  hourlyDays?: number;
  episodeDays?: number;
  dataState?: DataState;
  recordedAt?: string | null;
  generatedAt?: string | null;
  locale?: Locale;
}): DistrictReliabilityModel {
  const { indicators, stationIds, criticalEpisodes, criticalEpisodesAvailable } = input;
  const locale = input.locale ?? DEFAULT_LOCALE;
  const t = createDistrictTranslator(locale);
  const peakHours = t('district.compare.peakHoursLabel');
  const hourlyDays = input.hourlyDays ?? DISTRICT_COMPARISON_HOURLY_DAYS;
  const episodeDays = input.episodeDays ?? DISTRICT_COMPARISON_HOURLY_DAYS;

  let episodeStationCount = 0;
  let episodeCount = 0;
  let emptyEpisodeCount = 0;
  let fullEpisodeCount = 0;
  let emptyDurationWeighted = 0;
  let emptyDurationWeight = 0;
  let fullDurationWeighted = 0;
  let fullDurationWeight = 0;
  let maxEmptyMinutes: number | null = null;
  let maxFullMinutes: number | null = null;

  for (const stationId of stationIds) {
    const episode = criticalEpisodes[stationId];
    if (!episode || !Number.isFinite(episode.episodeCount) || episode.episodeCount <= 0) {
      continue;
    }
    const totalCount = Math.max(0, Math.trunc(episode.episodeCount));
    if (totalCount <= 0) continue;
    const empty = toFiniteNumber(episode.avgEmptyEpisodeMinutes);
    const full = toFiniteNumber(episode.avgFullEpisodeMinutes);
    const stationMaxEmpty = toFiniteNumber(episode.maxEmptyEpisodeMinutes);
    const stationMaxFull = toFiniteNumber(episode.maxFullEpisodeMinutes);
    const explicitEmptyCount = toFiniteNumber(episode.emptyEpisodeCount);
    const explicitFullCount = toFiniteNumber(episode.fullEpisodeCount);
    if (empty === null && full === null && stationMaxEmpty === null && stationMaxFull === null) {
      continue;
    }

    const hasEmpty =
      explicitEmptyCount !== null
        ? explicitEmptyCount > 0
        : (empty ?? 0) > 0 || (stationMaxEmpty ?? 0) > 0;
    const hasFull =
      explicitFullCount !== null
        ? explicitFullCount > 0
        : (full ?? 0) > 0 || (stationMaxFull ?? 0) > 0;
    if (!hasEmpty && !hasFull) continue;

    episodeStationCount += 1;
    episodeCount += totalCount;

    if (hasEmpty) {
      const count =
        explicitEmptyCount !== null
          ? Math.max(1, Math.trunc(explicitEmptyCount))
          : totalCount;
      const avg = empty ?? 0;
      const max = Math.max(avg, stationMaxEmpty ?? avg);
      emptyEpisodeCount += count;
      emptyDurationWeighted += avg * count;
      emptyDurationWeight += count;
      maxEmptyMinutes = maxEmptyMinutes === null ? max : Math.max(maxEmptyMinutes, max);
    }
    if (hasFull) {
      const count =
        explicitFullCount !== null
          ? Math.max(1, Math.trunc(explicitFullCount))
          : totalCount;
      const avg = full ?? 0;
      const max = Math.max(avg, stationMaxFull ?? avg);
      fullEpisodeCount += count;
      fullDurationWeighted += avg * count;
      fullDurationWeight += count;
      maxFullMinutes = maxFullMinutes === null ? max : Math.max(maxFullMinutes, max);
    }
  }

  const episodeAverageEmptyMinutes = criticalEpisodesAvailable
    ? emptyDurationWeight > 0
      ? emptyDurationWeighted / emptyDurationWeight
      : 0
    : null;
  const episodeAverageFullMinutes = criticalEpisodesAvailable
    ? fullDurationWeight > 0
      ? fullDurationWeighted / fullDurationWeight
      : 0
    : null;
  const episodeMaxEmptyMinutes = criticalEpisodesAvailable ? (maxEmptyMinutes ?? 0) : null;
  const episodeMaxFullMinutes = criticalEpisodesAvailable ? (maxFullMinutes ?? 0) : null;
  const totalDurationWeight = emptyDurationWeight + fullDurationWeight;
  const episodeAverageMinutes = criticalEpisodesAvailable
    ? totalDurationWeight > 0
      ? (emptyDurationWeighted + fullDurationWeighted) / totalDurationWeight
      : 0
    : null;

  const scoreForEpisodeKind = (
    averageMinutes: number | null,
    maximumMinutes: number | null,
  ): number | null => {
    if (averageMinutes === null || maximumMinutes === null) return null;
    const effectiveMinutes =
      averageMinutes * DISTRICT_RELIABILITY_EPISODE_DURATION_WEIGHTS.average +
      maximumMinutes * DISTRICT_RELIABILITY_EPISODE_DURATION_WEIGHTS.maximum;
    return clamp01(1 - effectiveMinutes / DISTRICT_RELIABILITY_EPISODE_CAP_MINUTES);
  };
  const emptyScore = scoreForEpisodeKind(
    episodeAverageEmptyMinutes,
    episodeMaxEmptyMinutes,
  );
  const fullScore = scoreForEpisodeKind(
    episodeAverageFullMinutes,
    episodeMaxFullMinutes,
  );

  const hourlyCoverageShare =
    indicators.stationCount > 0
      ? indicators.hourlyStationCount / indicators.stationCount
      : null;

  const episodeHint = (kind: 'empty' | 'full') =>
    t(
      kind === 'empty'
        ? 'district.reliability.component.episodesEmpty.hint'
        : 'district.reliability.component.episodesFull.hint',
      {
        days: episodeDays,
        formula: t('district.reliability.episodeFormula'),
      },
    );

  const components = [
    buildReliabilityComponent(
      'bikes',
      t('district.reliability.component.bikes.label'),
      DISTRICT_RELIABILITY_WEIGHTS.bikes,
      indicators.bikeServiceShare,
      t('district.reliability.component.bikes.hint', { days: hourlyDays }),
    ),
    buildReliabilityComponent(
      'anchors',
      t('district.reliability.component.anchors.label'),
      DISTRICT_RELIABILITY_WEIGHTS.anchors,
      indicators.anchorServiceShare,
      t('district.reliability.component.anchors.hint', { days: hourlyDays }),
    ),
    buildReliabilityComponent(
      'peakHour',
      t('district.reliability.component.peakHour.label'),
      DISTRICT_RELIABILITY_WEIGHTS.peakHour,
      indicators.peakHourServiceShare,
      t('district.reliability.component.peakHour.hint', {
        peakHours,
        days: hourlyDays,
      }),
    ),
    buildReliabilityComponent(
      'episodesEmpty',
      t('district.reliability.component.episodesEmpty.label'),
      DISTRICT_RELIABILITY_WEIGHTS.episodesEmpty,
      emptyScore,
      episodeHint('empty'),
    ),
    buildReliabilityComponent(
      'episodesFull',
      t('district.reliability.component.episodesFull.label'),
      DISTRICT_RELIABILITY_WEIGHTS.episodesFull,
      fullScore,
      episodeHint('full'),
    ),
  ];

  const reasons: string[] = [];
  if (indicators.stationCount <= 0) {
    reasons.push(t('district.reliability.reason.noStations'));
  }
  if (indicators.hourlyStationCount <= 0) {
    reasons.push(
      t('district.reliability.reason.noHourlyProfiles', { days: hourlyDays }),
    );
  } else {
    if (
      hourlyCoverageShare === null ||
      hourlyCoverageShare + 1e-9 < DISTRICT_RELIABILITY_MIN_HOURLY_STATION_SHARE
    ) {
      reasons.push(
        t('district.reliability.reason.lowHourlyCoverage', {
          covered: indicators.hourlyStationCount,
          total: indicators.stationCount,
          percent: Math.round(DISTRICT_RELIABILITY_MIN_HOURLY_STATION_SHARE * 100),
        }),
      );
    }
    const minimumSamples =
      indicators.hourlyStationCount * DISTRICT_RELIABILITY_MIN_SAMPLES_PER_STATION;
    if (indicators.hourlySampleCount < minimumSamples) {
      reasons.push(
        t('district.reliability.reason.lowSamples', {
          samples: formatInteger(indicators.hourlySampleCount, locale),
          minimum: formatInteger(minimumSamples, locale),
          perStation: DISTRICT_RELIABILITY_MIN_SAMPLES_PER_STATION,
        }),
      );
    }
    if (indicators.peakHourSampleCount <= 0) {
      reasons.push(t('district.reliability.reason.noPeakSamples'));
    }
  }
  if (!criticalEpisodesAvailable) {
    reasons.push(t('district.reliability.reason.noEpisodes'));
  }
  if (
    indicators.bikeServiceShare === null ||
    indicators.anchorServiceShare === null ||
    indicators.peakHourServiceShare === null ||
    emptyScore === null ||
    fullScore === null
  ) {
    if (reasons.length === 0) {
      reasons.push(t('district.reliability.reason.missingComponents'));
    }
  }

  const hasSufficientEvidence = reasons.length === 0;
  const score = hasSufficientEvidence
    ? roundTo(
        Math.min(
          100,
          Math.max(
            0,
            components.reduce((sum, component) => sum + (component.weightedPoints ?? 0), 0),
          ),
        ),
        1,
      )
    : null;

  return {
    score,
    hasSufficientEvidence,
    components,
    coverage: {
      stationCount: indicators.stationCount,
      hourlyStationCount: indicators.hourlyStationCount,
      hourlySampleCount: indicators.hourlySampleCount,
      peakHourSampleCount: indicators.peakHourSampleCount,
      hourlyCoverageShare,
      episodeStationCount,
      episodeCount,
      episodeAverageMinutes,
      emptyEpisodeCount,
      fullEpisodeCount,
      episodeAverageEmptyMinutes,
      episodeAverageFullMinutes,
      episodeMaxEmptyMinutes,
      episodeMaxFullMinutes,
    },
    periods: {
      hourlyDays,
      episodeDays,
      label: t('district.reliability.period', { days: hourlyDays }),
    },
    formulaLabel: t('district.reliability.formula'),
    episodeFormulaLabel: t('district.reliability.episodeFormula'),
    episodeCapMinutes: DISTRICT_RELIABILITY_EPISODE_CAP_MINUTES,
    methodologyVersion: DISTRICT_RELIABILITY_METHODOLOGY_VERSION,
    reasons,
    dataState: input.dataState ?? 'ok',
    recordedAt: input.recordedAt ?? null,
    generatedAt: input.generatedAt ?? null,
  };
}

export function buildDistrictProfile(input: BuildDistrictProfileInput): DistrictProfileModel | null {
  const locale = input.locale ?? DEFAULT_LOCALE;
  const t = createDistrictTranslator(locale);
  const targetSlug = normalizeSlug(input.districtSlug);
  const rows = input.rows;
  const targetRow = rows.find((row) => row.slug === targetSlug);
  if (!targetRow) return null;

  const stationIdsByDistrict = buildStationIdsByDistrict(rows, input.stationDistricts);
  const rankingDataAvailable = input.rankingDataAvailable ?? true;
  const snapshots = new Map<string, DistrictIndicatorSnapshot>();

  for (const row of rows) {
    snapshots.set(
      row.slug,
      buildDistrictIndicatorSnapshot({
        row,
        stationIds: stationIdsByDistrict.get(row.slug) ?? new Set<string>(),
        hourlyProfiles: input.hourlyProfiles,
        dailyDemand: input.dailyDemand,
        rankingDataAvailable,
      }),
    );
  }

  const targetIndicators = snapshots.get(targetSlug);
  if (!targetIndicators) return null;
  const targetStationIds = stationIdsByDistrict.get(targetSlug) ?? new Set<string>();
  const hourlyProfile = buildDistrictHourlyProfile({
    profiles: input.hourlyProfiles,
    stationIds: targetStationIds,
    periodDays: input.hourlyDays ?? DISTRICT_COMPARISON_HOURLY_DAYS,
  });

  const indicatorRows = buildIndicatorRows(
    targetIndicators,
    Array.from(snapshots.values()),
    locale,
    t,
  );
  const monthly = buildDistrictMonthlyEvolution({
    targetSlug,
    rows,
    stationDistricts: input.stationDistricts,
    dailyDemand: input.dailyDemand,
    monthlyDemand: input.monthlyDemand,
    monthlyAvailable: input.monthlyDemandAvailable,
    windowMonths: input.monthlyWindowMonths,
    nowIso: input.nowIso ?? new Date().toISOString(),
    periodDays:
      input.monthlyDays ??
      (input.monthlyDemand !== undefined || input.monthlyDemandAvailable !== undefined
        ? undefined
        : (input.dailyDays ?? DISTRICT_COMPARISON_DAILY_DAYS)),
    locale,
  });
  const dataState = input.dataState ?? 'ok';
  const recordedAt = input.recordedAt ?? null;
  const generatedAt = input.generatedAt ?? null;
  const reliability = buildDistrictReliability({
    indicators: targetIndicators,
    stationIds: targetStationIds,
    criticalEpisodes: input.criticalEpisodes,
    criticalEpisodesAvailable: input.criticalEpisodesAvailable,
    hourlyDays: input.hourlyDays ?? DISTRICT_COMPARISON_HOURLY_DAYS,
    episodeDays: input.hourlyDays ?? DISTRICT_COMPARISON_HOURLY_DAYS,
    dataState,
    recordedAt,
    generatedAt,
    locale,
  });

  return {
    slug: targetRow.slug,
    name: targetRow.name,
    indicators: targetIndicators,
    indicatorRows,
    hourlyProfile,
    monthly,
    reliability,
    periods: {
      snapshotAt: generatedAt,
      ranking: input.rankingPeriod ?? null,
      hourlyDays: input.hourlyDays ?? DISTRICT_COMPARISON_HOURLY_DAYS,
      dailyDays: input.dailyDays ?? DISTRICT_COMPARISON_DAILY_DAYS,
    },
    generatedAt,
    recordedAt,
    dataState,
  };
}

export function formatDistrictReliabilityScore(
  score: number | null,
  locale: Locale = DEFAULT_LOCALE,
): string {
  return score === null
    ? translateDistrict(locale, 'district.format.noScore')
    : `${formatDecimal(score, locale)} / 100`;
}

export function formatDistrictMetricValue(
  value: number | null,
  key: DistrictIndicatorKey,
  locale: Locale = DEFAULT_LOCALE,
): string {
  const t = createDistrictTranslator(locale);
  const definition = buildIndicatorDefinitions(locale, t).find((item) => item.key === key);
  return definition ? definition.format(value) : formatNumberValue(value, '', locale, t);
}

export function formatDistrictCoveragePercent(
  ratio: number | null,
  locale: Locale = DEFAULT_LOCALE,
): string {
  return ratio === null
    ? translateDistrict(locale, 'district.format.noData')
    : formatPercent(clamp01(ratio));
}
