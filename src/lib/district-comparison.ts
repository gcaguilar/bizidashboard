import type { InteractiveComparisonOption } from '@/lib/comparison-hub-builders';
import { formatDecimal, formatInteger } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  createDistrictTranslator,
  formatDistrictDateLabel,
  type DistrictTranslator,
} from '@/lib/i18n/districts';
import { getActivityIndexUnits } from '@/lib/product-copy';
import { appRoutes } from '@/lib/routes';
import type { DistrictSeoRow } from '@/lib/seo-districts';

/** Ventana de los perfiles horarios reutilizados (misma que el comparador). */
export const DISTRICT_COMPARISON_HOURLY_DAYS = 30;
/** Ventana de la demanda diaria agregada reutilizada. */
export const DISTRICT_COMPARISON_DAILY_DAYS = 90;
/** Franjas consideradas hora punta (hora local del sistema). */
export const DISTRICT_COMPARISON_PEAK_HOURS = [7, 8, 9, 17, 18, 19] as const;

export const DISTRICT_COMPARISON_PEAK_HOURS_LABEL = '07:00–09:59 y 17:00–19:59';

export function getDistrictComparisonPeakHoursLabel(
  locale: Locale = DEFAULT_LOCALE,
): string {
  return createDistrictTranslator(locale)('district.compare.peakHoursLabel');
}

export type DistrictComparisonPair = {
  left: string;
  right: string;
  /** `true` cuando la URL recibida no estaba en el orden/normalización canónicos. */
  swapped: boolean;
};

export type DistrictStationAssignment = {
  stationId: string;
  districtSlug: string;
};

export type DistrictHourlyProfileInput = {
  stationId: string;
  hour: number;
  avgBikes?: number;
  avgAnchors?: number;
  avgOccupancy?: number;
  sampleCount: number;
  emptyShare?: number;
  fullShare?: number;
};

export type DistrictDailyDemandInput = {
  stationId: string;
  day: string;
  demandScore: number;
  avgOccupancy?: number;
  sampleCount: number;
};

export type DistrictComparisonRankingPeriod = {
  start: string | null;
  end: string | null;
};

export type DistrictComparisonPeriods = {
  snapshotAt: string | null;
  ranking: DistrictComparisonRankingPeriod | null;
  hourly: { days: number; label: string };
  daily: { days: number; label: string };
};

export type DistrictComparisonIndicators = {
  stationCount: number;
  capacity: number;
  bikesAvailable: number;
  anchorsFree: number;
  /** Bicis disponibles / anclajes totales del último snapshot. */
  occupancy: number | null;
  /** Índice de actividad medio por estación en la ventana del ranking. */
  activityPerStation: number | null;
  /** Actividad media por estación normalizada por 100 anclajes. */
  activityPer100Anchors: number | null;
  /** Horas medias sin servicio por estación en la ventana del ranking. */
  availabilityRiskHoursPerStation: number | null;
  /** Proporción ponderada de horas-estación vacías o llenas (últimos 30 días). */
  problemShare: number | null;
  /** Proporción de horas-estación con servicio en hora punta (últimos 30 días). */
  peakHourServiceShare: number | null;
  /** Actividad media por estación y día (últimos 90 días). */
  dailyActivityPerStation: number | null;
  hourlyStationCount: number;
  hourlySampleCount: number;
  dailyStationCount: number;
  dailyDays: number;
  dailyStationDays: number;
  dailySampleCount: number;
};

export type DistrictComparisonMetricKey =
  | 'bikes'
  | 'anchors'
  | 'occupancy'
  | 'rotation'
  | 'tension'
  | 'availability'
  | 'demand'
  | 'coverage';

export type DistrictComparisonMetricRow = {
  key: DistrictComparisonMetricKey;
  label: string;
  hint: string;
  leftValue: number | null;
  rightValue: number | null;
  leftDisplay: string;
  rightDisplay: string;
  differenceDisplay: string;
};

export type DistrictComparisonSide = {
  slug: string;
  name: string;
  href: string;
  indicators: DistrictComparisonIndicators;
  option: InteractiveComparisonOption;
  topStations: DistrictSeoRow['topStations'];
};

export type DistrictComparisonModel = {
  left: DistrictComparisonSide;
  right: DistrictComparisonSide;
  periods: DistrictComparisonPeriods;
  metrics: DistrictComparisonMetricRow[];
  limitations: string[];
  generatedAt: string | null;
};

export type BuildDistrictComparisonInput = {
  leftSlug: string;
  rightSlug: string;
  rows: readonly DistrictSeoRow[];
  stationDistricts: readonly DistrictStationAssignment[];
  hourlyProfiles: readonly DistrictHourlyProfileInput[];
  dailyDemand: readonly DistrictDailyDemandInput[];
  rankingPeriod?: DistrictComparisonRankingPeriod | null;
  rankingDataAvailable?: boolean;
  generatedAt?: string | null;
  hourlyDays?: number;
  dailyDays?: number;
  locale?: Locale;
};

function normalizeSlug(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Normaliza y ordena la pareja de barrios para que `/a/b` y `/b/a` compartan
 * una única URL canónica. Devuelve `null` si faltan slugs o son el mismo barrio.
 */
export function resolveDistrictComparisonPair(
  left: string | null | undefined,
  right: string | null | undefined,
): DistrictComparisonPair | null {
  if (!left || !right) {
    return null;
  }

  const leftSlug = normalizeSlug(left);
  const rightSlug = normalizeSlug(right);
  if (!leftSlug || !rightSlug || leftSlug === rightSlug) {
    return null;
  }

  const canonicalLeft = leftSlug < rightSlug ? leftSlug : rightSlug;
  const canonicalRight = leftSlug < rightSlug ? rightSlug : leftSlug;

  return {
    left: canonicalLeft,
    right: canonicalRight,
    swapped:
      left !== canonicalLeft ||
      right !== canonicalRight ||
      leftSlug !== canonicalLeft ||
      rightSlug !== canonicalRight,
  };
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }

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

function isPeakHour(hour: number): boolean {
  const normalized = ((Math.trunc(hour) % 24) + 24) % 24;
  return (DISTRICT_COMPARISON_PEAK_HOURS as readonly number[]).includes(normalized);
}

function addDaysLabel(
  days: number,
  locale: Locale = DEFAULT_LOCALE,
  t: DistrictTranslator = createDistrictTranslator(locale),
): string {
  return t('district.compare.daysWindow', { days });
}

function aggregateHourlyProfiles(
  profiles: readonly DistrictHourlyProfileInput[],
  stationIds: ReadonlySet<string>,
) {
  let totalSamples = 0;
  let problemWeighted = 0;
  let peakSamples = 0;
  let peakProblemWeighted = 0;
  const stations = new Set<string>();

  for (const row of profiles) {
    if (!stationIds.has(row.stationId)) {
      continue;
    }

    const samples = toFiniteNumber(row.sampleCount);
    if (samples === null || samples <= 0) {
      continue;
    }

    const emptyShare = toFiniteNumber(row.emptyShare);
    const fullShare = toFiniteNumber(row.fullShare);
    if (emptyShare === null && fullShare === null) {
      continue;
    }

    const hour = toFiniteNumber(row.hour);
    if (hour === null) {
      continue;
    }

    const unavailable = clamp01(
      Math.max(0, emptyShare ?? 0) + Math.max(0, fullShare ?? 0),
    );

    totalSamples += samples;
    problemWeighted += unavailable * samples;
    stations.add(row.stationId);

    if (isPeakHour(hour)) {
      peakSamples += samples;
      peakProblemWeighted += unavailable * samples;
    }
  }

  const problemShare = totalSamples > 0 ? problemWeighted / totalSamples : null;
  const peakHourProblemShare = peakSamples > 0 ? peakProblemWeighted / peakSamples : null;

  return {
    problemShare,
    peakHourServiceShare:
      peakHourProblemShare !== null ? clamp01(1 - peakHourProblemShare) : null,
    hourlyStationCount: stations.size,
    hourlySampleCount: totalSamples,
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
    if (!stationIds.has(row.stationId)) {
      continue;
    }

    const samples = toFiniteNumber(row.sampleCount);
    if (samples === null || samples <= 0 || !row.day) {
      continue;
    }

    const demand = toFiniteNumber(row.demandScore);
    if (demand === null || demand < 0) {
      continue;
    }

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

function formatPercentValue(
  value: number | null,
  locale: Locale = DEFAULT_LOCALE,
  t: DistrictTranslator = createDistrictTranslator(locale),
): string {
  if (value === null) {
    return t('district.format.noData');
  }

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
  if (value === null) {
    return t('district.format.noData');
  }

  return suffix
    ? `${formatDecimal(value, locale)} ${suffix}`
    : formatDecimal(value, locale);
}

function formatSignedDifference(
  left: number | null,
  right: number | null,
  options: { percentPoints?: boolean; suffix?: string } = {},
  locale: Locale = DEFAULT_LOCALE,
  t: DistrictTranslator = createDistrictTranslator(locale),
): string {
  if (left === null || right === null) {
    return t('district.format.noComparableData');
  }

  const difference = options.percentPoints ? (left - right) * 100 : left - right;
  const sign = difference > 0 ? '+' : '';
  const suffix = options.percentPoints ? ' pp' : options.suffix ? ` ${options.suffix}` : '';
  return `${sign}${formatDecimal(difference, locale)}${suffix}`;
}

function buildIndicators(input: {
  row: DistrictSeoRow;
  stationIds: ReadonlySet<string>;
  hourlyProfiles: readonly DistrictHourlyProfileInput[];
  dailyDemand: readonly DistrictDailyDemandInput[];
  rankingDataAvailable: boolean;
}): DistrictComparisonIndicators {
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
  const activityPerStation = rankingDataAvailable && !row.incompleteTurnover ? row.avgTurnover : null;
  const activityPer100Anchors =
    activityPerStation !== null && averageCapacityPerStation !== null && averageCapacityPerStation > 0
      ? (activityPerStation / averageCapacityPerStation) * 100
      : null;
  const availabilityRiskHoursPerStation = rankingDataAvailable && !row.incompleteAvailability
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
    hourlyStationCount: hourly.hourlyStationCount,
    hourlySampleCount: hourly.hourlySampleCount,
    dailyStationCount: daily.dailyStationCount,
    dailyDays: daily.dailyDays,
    dailyStationDays: daily.dailyStationDays,
    dailySampleCount: daily.dailySampleCount,
  };
}

type MetricDefinition = {
  key: DistrictComparisonMetricKey;
  label: string;
  hint: string;
  pick: (indicators: DistrictComparisonIndicators) => number | null;
  format: (value: number | null) => string;
  difference?: { percentPoints?: boolean; suffix?: string };
};

function buildMetricDefinitions(
  locale: Locale = DEFAULT_LOCALE,
  t: DistrictTranslator = createDistrictTranslator(locale),
): readonly MetricDefinition[] {
  const units = getActivityIndexUnits(locale);
  const bikesUnit = t('district.compare.unit.bikes');
  const anchorsUnit = t('district.compare.unit.anchors');
  const docksUnit = t('district.compare.unit.docks');
  const peakHours = t('district.compare.peakHoursLabel');
  const tensionSuffix = `${units.total} / 100 ${docksUnit}`;

  return [
    {
      key: 'bikes',
      label: t('district.compare.metric.bikes.label'),
      hint: t('district.compare.metric.bikes.hint'),
      pick: (indicators) => indicators.bikesAvailable,
      format: (value) =>
        value === null
          ? t('district.format.noData')
          : t('district.compare.metric.bikes.value', {
              count: formatInteger(value, locale),
            }),
      difference: { suffix: bikesUnit },
    },
    {
      key: 'anchors',
      label: t('district.compare.metric.anchors.label'),
      hint: t('district.compare.metric.anchors.hint'),
      pick: (indicators) => indicators.anchorsFree,
      format: (value) =>
        value === null
          ? t('district.format.noData')
          : t('district.compare.metric.anchors.value', {
              count: formatInteger(value, locale),
            }),
      difference: { suffix: anchorsUnit },
    },
    {
      key: 'occupancy',
      label: t('district.compare.metric.occupancy.label'),
      hint: t('district.compare.metric.occupancy.hint'),
      pick: (indicators) => indicators.occupancy,
      format: (value) => formatPercentValue(value, locale, t),
      difference: { percentPoints: true },
    },
    {
      key: 'rotation',
      label: t('district.compare.metric.rotation.label'),
      hint: t('district.compare.metric.rotation.hint', { unit: units.total }),
      pick: (indicators) => indicators.activityPerStation,
      format: (value) => formatNumberValue(value, units.total, locale, t),
      difference: { suffix: units.total },
    },
    {
      key: 'tension',
      label: t('district.compare.metric.tension.label'),
      hint: t('district.compare.metric.tension.hint', { unit: units.total }),
      pick: (indicators) => indicators.activityPer100Anchors,
      format: (value) =>
        value === null
          ? t('district.format.noData')
          : t('district.compare.metric.tension.value', {
              value: formatDecimal(value, locale),
              unit: units.total,
            }),
      difference: { suffix: tensionSuffix },
    },
    {
      key: 'coverage',
      label: t('district.compare.metric.coverage.label'),
      hint: t('district.compare.metric.coverage.hint', {
        days: DISTRICT_COMPARISON_HOURLY_DAYS,
      }),
      pick: (indicators) => indicators.problemShare,
      format: (value) => formatPercentValue(value, locale, t),
      difference: { percentPoints: true },
    },
    {
      key: 'availability',
      label: t('district.compare.metric.availability.label'),
      hint: t('district.compare.metric.availability.hint', {
        peakHours,
        days: DISTRICT_COMPARISON_HOURLY_DAYS,
      }),
      pick: (indicators) => indicators.peakHourServiceShare,
      format: (value) => formatPercentValue(value, locale, t),
      difference: { percentPoints: true },
    },
    {
      key: 'demand',
      label: t('district.compare.metric.demand.label'),
      hint: t('district.compare.metric.demand.hint', {
        unit: units.perDay,
        days: DISTRICT_COMPARISON_DAILY_DAYS,
      }),
      pick: (indicators) => indicators.dailyActivityPerStation,
      format: (value) => formatNumberValue(value, units.perDay, locale, t),
      difference: { suffix: units.perDay },
    },
  ];
}
function buildMetricRows(
  left: DistrictComparisonIndicators,
  right: DistrictComparisonIndicators,
  locale: Locale = DEFAULT_LOCALE,
  t: DistrictTranslator = createDistrictTranslator(locale),
): DistrictComparisonMetricRow[] {
  return buildMetricDefinitions(locale, t).map((definition) => {
    const leftValue = definition.pick(left);
    const rightValue = definition.pick(right);

    return {
      key: definition.key,
      label: definition.label,
      hint: definition.hint,
      leftValue,
      rightValue,
      leftDisplay: definition.format(leftValue),
      rightDisplay: definition.format(rightValue),
      differenceDisplay: formatSignedDifference(
        leftValue,
        rightValue,
        definition.difference,
        locale,
        t,
      ),
    };
  });
}

function buildOption(
  side: { slug: string; name: string; indicators: DistrictComparisonIndicators },
  metrics: readonly DistrictComparisonMetricRow[],
  locale: Locale = DEFAULT_LOCALE,
  t: DistrictTranslator = createDistrictTranslator(locale),
): InteractiveComparisonOption {
  const { indicators } = side;
  const units = getActivityIndexUnits(locale);
  const sideMetrics = metrics.map((metric) => {
    const metricValue =
      metric.key === 'bikes'
        ? t('district.compare.metric.bikes.value', {
            count: formatInteger(indicators.bikesAvailable, locale),
          })
        : metric.key === 'anchors'
          ? t('district.compare.metric.anchors.value', {
              count: formatInteger(indicators.anchorsFree, locale),
            })
          : metric.key === 'occupancy'
            ? formatPercentValue(indicators.occupancy, locale, t)
            : metric.key === 'rotation'
              ? formatNumberValue(
                  indicators.activityPerStation,
                  units.total,
                  locale,
                  t,
                )
              : metric.key === 'tension'
                ? indicators.activityPer100Anchors === null
                  ? t('district.format.noData')
                  : t('district.compare.metric.tension.value', {
                      value: formatDecimal(indicators.activityPer100Anchors, locale),
                      unit: units.total,
                    })
                : metric.key === 'coverage'
                  ? formatPercentValue(indicators.problemShare, locale, t)
                  : metric.key === 'availability'
                    ? formatPercentValue(indicators.peakHourServiceShare, locale, t)
                    : formatNumberValue(
                        indicators.dailyActivityPerStation,
                        units.perDay,
                        locale,
                        t,
                      );

    const coverageHint =
      metric.key === 'coverage' || metric.key === 'availability'
        ? t('district.compare.option.coverageHint', {
            covered: formatInteger(indicators.hourlyStationCount, locale),
            total: formatInteger(indicators.stationCount, locale),
          })
        : metric.key === 'demand'
          ? t('district.compare.option.demandHint', {
              covered: formatInteger(indicators.dailyStationCount, locale),
              total: formatInteger(indicators.stationCount, locale),
              days: formatInteger(indicators.dailyDays, locale),
            })
          : '';

    return {
      key: metric.key,
      label: metric.label,
      value: metricValue,
      hint: `${metric.hint}${coverageHint}`,
    };
  });

  return {
    id: side.slug,
    label: side.name,
    href: appRoutes.districtDetail(side.slug),
    primaryLabel: t('district.compare.option.primaryLabel'),
    primaryValue: indicators.activityPerStation,
    primaryDisplay: formatNumberValue(
      indicators.activityPerStation,
      units.total,
      locale,
      t,
    ),
    secondaryLabel: t('district.compare.option.secondaryLabel'),
    secondaryDisplay: t('district.compare.option.secondaryDisplay', {
      count: formatInteger(indicators.stationCount, locale),
    }),
    tertiaryLabel: t('district.compare.option.tertiaryLabel'),
    tertiaryDisplay: formatPercentValue(indicators.problemShare, locale, t),
    note:
      indicators.availabilityRiskHoursPerStation !== null
        ? t('district.compare.option.note', {
            value: formatDecimal(indicators.availabilityRiskHoursPerStation, locale),
          })
        : undefined,
    metrics: sideMetrics,
  };
}

function buildLimitations(input: {
  left: { slug: string; name: string; indicators: DistrictComparisonIndicators };
  right: { slug: string; name: string; indicators: DistrictComparisonIndicators };
  rankingDataAvailable: boolean;
  rankingPeriod: DistrictComparisonRankingPeriod | null;
  locale?: Locale;
}): string[] {
  const locale = input.locale ?? DEFAULT_LOCALE;
  const t = createDistrictTranslator(locale);
  const peakHours = t('district.compare.peakHoursLabel');
  const limitations = [
    t('district.compare.limitation.index'),
    t('district.compare.limitation.snapshot'),
    t('district.compare.limitation.assignment'),
    t('district.compare.limitation.peakHours', { peakHours }),
    t('district.compare.limitation.noData'),
    t('district.compare.limitation.noReliability'),
  ];

  if (!input.rankingDataAvailable) {
    limitations.push(t('district.compare.limitation.noRanking'));
  } else if (input.rankingPeriod?.start && input.rankingPeriod?.end) {
    limitations.push(
      t('district.compare.limitation.rankingDated', {
        start: formatDistrictDateLabel(input.rankingPeriod.start, locale),
        end: formatDistrictDateLabel(input.rankingPeriod.end, locale),
      }),
    );
  } else {
    limitations.push(t('district.compare.limitation.rankingUndated'));
  }

  for (const side of [input.left, input.right]) {
    const { indicators } = side;
    if (indicators.stationCount <= 0) {
      continue;
    }

    if (indicators.hourlyStationCount === 0) {
      limitations.push(
        t('district.compare.limitation.noHourlyProfiles', {
          name: side.name,
          days: DISTRICT_COMPARISON_HOURLY_DAYS,
        }),
      );
    } else if (indicators.hourlyStationCount < indicators.stationCount) {
      limitations.push(
        t('district.compare.limitation.partialHourlyProfiles', {
          name: side.name,
          covered: indicators.hourlyStationCount,
          total: indicators.stationCount,
          days: DISTRICT_COMPARISON_HOURLY_DAYS,
        }),
      );
    }

    if (indicators.dailyStationCount === 0) {
      limitations.push(
        t('district.compare.limitation.noDailyDemand', {
          name: side.name,
          days: DISTRICT_COMPARISON_DAILY_DAYS,
        }),
      );
    } else if (indicators.dailyStationCount < indicators.stationCount) {
      limitations.push(
        t('district.compare.limitation.partialDailyDemand', {
          name: side.name,
          covered: indicators.dailyStationCount,
          total: indicators.stationCount,
          days: DISTRICT_COMPARISON_DAILY_DAYS,
        }),
      );
    }
  }

  return limitations;
}
/**
 * Construye la comparativa completa a partir de agregados ya existentes.
 * No consulta fuentes ni rellena huecos: si una serie no tiene muestras, el
 * indicador queda en `null`. Devuelve `null` si alguno de los barrios no existe
 * o si la pareja no es válida (mismo barrio o slug vacío).
 */
export function buildDistrictComparison(
  input: BuildDistrictComparisonInput,
): DistrictComparisonModel | null {
  const pair = resolveDistrictComparisonPair(input.leftSlug, input.rightSlug);
  if (!pair) {
    return null;
  }

  const leftRow = input.rows.find((row) => row.slug === pair.left);
  const rightRow = input.rows.find((row) => row.slug === pair.right);
  if (!leftRow || !rightRow) {
    return null;
  }

  const assignmentsByDistrict = new Map<string, Set<string>>();
  for (const assignment of input.stationDistricts) {
    const current = assignmentsByDistrict.get(assignment.districtSlug) ?? new Set<string>();
    current.add(assignment.stationId);
    assignmentsByDistrict.set(assignment.districtSlug, current);
  }

  const rankingDataAvailable = input.rankingDataAvailable ?? true;
  const rankingPeriod = input.rankingPeriod ?? null;
  const hourlyDays = input.hourlyDays ?? DISTRICT_COMPARISON_HOURLY_DAYS;
  const dailyDays = input.dailyDays ?? DISTRICT_COMPARISON_DAILY_DAYS;
  const locale = input.locale ?? DEFAULT_LOCALE;
  const t = createDistrictTranslator(locale);

  const leftIndicators = buildIndicators({
    row: leftRow,
    stationIds: assignmentsByDistrict.get(pair.left) ?? new Set<string>(),
    hourlyProfiles: input.hourlyProfiles,
    dailyDemand: input.dailyDemand,
    rankingDataAvailable,
  });
  const rightIndicators = buildIndicators({
    row: rightRow,
    stationIds: assignmentsByDistrict.get(pair.right) ?? new Set<string>(),
    hourlyProfiles: input.hourlyProfiles,
    dailyDemand: input.dailyDemand,
    rankingDataAvailable,
  });

  const metrics = buildMetricRows(leftIndicators, rightIndicators, locale, t);
  const leftSide = {
    slug: leftRow.slug,
    name: leftRow.name,
    href: appRoutes.districtDetail(leftRow.slug),
    indicators: leftIndicators,
    option: buildOption(
      { slug: leftRow.slug, name: leftRow.name, indicators: leftIndicators },
      metrics,
      locale,
      t,
    ),
    topStations: leftRow.topStations,
  };
  const rightSide = {
    slug: rightRow.slug,
    name: rightRow.name,
    href: appRoutes.districtDetail(rightRow.slug),
    indicators: rightIndicators,
    option: buildOption(
      { slug: rightRow.slug, name: rightRow.name, indicators: rightIndicators },
      metrics,
      locale,
      t,
    ),
    topStations: rightRow.topStations,
  };

  return {
    left: leftSide,
    right: rightSide,
    periods: {
      snapshotAt: input.generatedAt ?? null,
      ranking: rankingPeriod,
      hourly: { days: hourlyDays, label: addDaysLabel(hourlyDays, locale, t) },
      daily: { days: dailyDays, label: addDaysLabel(dailyDays, locale, t) },
    },
    metrics,
    limitations: buildLimitations({
      left: { slug: leftSide.slug, name: leftSide.name, indicators: leftIndicators },
      right: { slug: rightSide.slug, name: rightSide.name, indicators: rightIndicators },
      rankingDataAvailable,
      rankingPeriod,
      locale,
    }),
    generatedAt: input.generatedAt ?? null,
  };
}
