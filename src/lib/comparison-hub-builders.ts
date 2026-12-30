import { getActivityIndexUnits } from '@/lib/product-copy';
import type { StationSnapshot } from '@/lib/api-types';
import { averageOrNull, formatRatioDelta } from '@/lib/format';
import type { MobilityConclusionsPayload } from '@/lib/mobility-conclusions';
import { formatMonthLabel } from '@/lib/months';
import { appRoutes } from '@/lib/routes';
import { buildMonthlyTemporalComparison, type TemporalComparison } from '@/lib/temporal-comparison';
import type { DistrictSeoRow } from '@/lib/seo-districts';
import { localizeGrowthPublicPath } from '@/lib/i18n/compare-routes';
import { createCompareTranslator } from '@/lib/i18n/compare';
import {
  localizeComparisonPeriodLabel,
  localizeComparisonReason,
  localizeCoverageLabel,
} from '@/lib/i18n/reports';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';

const integerFormatters = new Map<Locale, Intl.NumberFormat>();
const decimalFormatters = new Map<string, Intl.NumberFormat>();
const percentFormatters = new Map<Locale, Intl.NumberFormat>();

function getIntegerFormatter(locale: Locale): Intl.NumberFormat {
  const existing = integerFormatters.get(locale);
  if (existing) {
    return existing;
  }
  const formatter = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-ES', {
    maximumFractionDigits: 0,
  });
  integerFormatters.set(locale, formatter);
  return formatter;
}

function getPercentFormatter(locale: Locale): Intl.NumberFormat {
  const existing = percentFormatters.get(locale);
  if (existing) {
    return existing;
  }
  const formatter = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-ES', {
    style: 'percent',
    maximumFractionDigits: 0,
  });
  percentFormatters.set(locale, formatter);
  return formatter;
}

/**
 * Interfaz de la vista del comparador: este modulo la define y la construye; el
 * adapter (`@/lib/comparison-hub`) solo la rellena con las filas crudas.
 */
export type ComparisonCard = {
  id:
    | 'station-vs-station'
    | 'district-vs-district'
    | 'month-vs-month'
    | 'year-vs-year'
    | 'weekday-vs-weekend'
    | 'hour-vs-hour'
    | 'periods'
    | 'before-after-expansion'
    | 'events-vs-normal'
    | 'ranking-changes'
    | 'demand-changes'
    | 'balance-changes';
  title: string;
  eyebrow: string;
  summary: string;
  metricA: string;
  metricB: string;
  delta: string;
  href: string;
  note?: string;
  temporalComparison?: TemporalComparison;
};

export type ComparisonSection = {
  id: 'current' | 'historical' | 'changes';
  title: string;
  description: string;
  cards: ComparisonCard[];
};

export type InteractiveComparisonDimensionId =
  | 'stations'
  | 'districts'
  | 'months'
  | 'years'
  | 'hours'
  | 'periods';

/** Franjas del "efecto marea" y semáforo de disponibilidad por entidad. */
export type ComparisonBandId =
  | 'dawn'
  | 'early-morning'
  | 'morning'
  | 'midday'
  | 'afternoon'
  | 'night';
export type ComparisonTrafficLight = 'green' | 'amber' | 'red' | 'unknown';

export type ComparisonBand = {
  id: ComparisonBandId;
  label: string;
  rangeLabel: string;
  avgBikes: number | null;
  avgAnchors: number | null;
  sampleCount: number;
  status: ComparisonTrafficLight;
  /** Hora del día con más tiempo sin servicio dentro de la franja, si la hay. */
  peakHour: number | null;
};

/** Métrica contextualizada para las tarjetas lado a lado. */
export type ComparisonMetricKey =
  | 'bikes'
  | 'anchors'
  | 'availability'
  | 'rotation'
  | 'tension'
  | 'demand'
  | 'occupancy'
  | 'coverage';

export type ComparisonMetric = {
  key: ComparisonMetricKey;
  label: string;
  value: string;
  hint?: string;
};

/** Accesos directos a preguntas ciudadanas frecuentes. */
export type ComparisonPresetId =
  | 'nearest-alternative'
  | 'district-vs-city'
  | 'today-vs-last-week'
  | 'saved-stations';

export type ComparisonPreset = {
  id: ComparisonPresetId;
  emoji: string;
  label: string;
  description: string;
  dimensionId: InteractiveComparisonDimensionId;
  leftId: string | null;
  rightId: string | null;
  requiresGeolocation?: boolean;
  requiresFavorites?: boolean;
};

export type InteractiveComparisonOption = {
  id: string;
  label: string;
  href: string;
  primaryLabel: string;
  primaryValue: number | null;
  primaryDisplay: string;
  secondaryLabel: string;
  secondaryDisplay: string;
  tertiaryLabel?: string;
  tertiaryDisplay?: string;
  note?: string;
  /** Tarjetas de métricas lado a lado (disponibilidad, huecos, tensión...). */
  metrics?: ComparisonMetric[];
  /** Semáforo por franja horaria para el "efecto marea". */
  bands?: ComparisonBand[];
  /** Fiabilidad 0..1 derivada de franjas sin servicio (para el veredicto). */
  reliabilityScore?: number | null;
  /** Coordenadas para resolver la estación más cercana sin volver al servidor. */
  lat?: number;
  lon?: number;
  /** `city-average` marca la opción sintética "Media de la ciudad". */
  kind?: 'entity' | 'city-average';
};

/** Ámbito del comparador de periodos: toda la red o un barrio concreto. */
export type InteractiveComparisonScope = {
  id: string;
  label: string;
  options: InteractiveComparisonOption[];
  defaultLeftId: string | null;
  defaultRightId: string | null;
};

export type InteractiveComparisonDimension = {
  id: InteractiveComparisonDimensionId;
  label: string;
  description: string;
  options: InteractiveComparisonOption[];
  defaultLeftId: string | null;
  defaultRightId: string | null;
  /** Pestañas destacadas del rediseño (estaciones, barrios, periodos). */
  primary?: boolean;
  /** Solo en periodos: un juego de opciones por ámbito. */
  scopes?: InteractiveComparisonScope[];
};

export type InteractiveComparisonData = {
  defaultDimensionId: InteractiveComparisonDimensionId | null;
  dimensions: InteractiveComparisonDimension[];
  /** Preguntas frecuentes a un clic. */
  presets: ComparisonPreset[];
};

/** Fila cruda del perfil horario por estación (la comparte el adapter). */
export type StationHourlyProfileInput = {
  stationId: string;
  hour: number;
  avgBikes: number;
  avgAnchors: number;
  avgOccupancy: number;
  sampleCount: number;
  emptyShare: number;
  fullShare: number;
};

/** Fila cruda de demanda diaria por estación (la comparte el adapter). */
export type StationDailyDemandInput = {
  stationId: string;
  day: string;
  demandScore: number;
  avgOccupancy: number;
  sampleCount: number;
};

/** Asignación estación → barrio, para agregar por distrito sin volver a la BD. */
export type StationDistrictInput = {
  stationId: string;
  districtSlug: string;
  districtName: string;
};

/** Fila cruda del query de historico reciente (la comparte el adapter). */
export type HistoryCompareRow = {
  day: string;
  demandScore: number;
  avgOccupancy: number;
  balanceIndex: number;
  sampleCount: number;
};

type StationComparisonSnapshot = Omit<
  Pick<
    StationSnapshot,
    'id' | 'name' | 'bikesAvailable' | 'capacity' | 'anchorsFree' | 'recordedAt' | 'lat' | 'lon'
  >,
  'recordedAt'
> & {
  recordedAt: string | Date;
};

type TurnoverRankingInput = {
  stationId: string;
  turnoverScore: number;
};

type AvailabilityRankingInput = {
  stationId: string;
  emptyHours: number;
  fullHours: number;
};

type DailyDemandInput = {
  day: string;
  demandScore: number;
  avgOccupancy: number;
  sampleCount: number;
};

type MonthlyDemandInput = {
  monthKey: string;
  demandScore: number;
  avgOccupancy: number;
  activeStations: number;
  sampleCount: number;
};

type HourlyProfileInput = {
  hour: number;
  avgOccupancy: number;
  avgBikesAvailable: number;
  sampleCount: number;
};

export type ComparisonHubViewModelInput = {
  stations: StationComparisonSnapshot[];
  turnoverRankings: TurnoverRankingInput[];
  availabilityRankings: AvailabilityRankingInput[];
  districtRows: DistrictSeoRow[];
  monthlySeries: MonthlyDemandInput[];
  recentDemand: DailyDemandInput[];
  hourlyProfile: HourlyProfileInput[];
  historyRows: HistoryCompareRow[];
  datasetCoverageDays: number;
  comparisonNow: string;
  latestMonth: string | null;
  previousMonth: string | null;
  recentPayload: MobilityConclusionsPayload | null;
  latestMonthPayload: MobilityConclusionsPayload | null;
  previousMonthPayload: MobilityConclusionsPayload | null;
  stationHourlyProfiles: StationHourlyProfileInput[];
  stationDailyDemand: StationDailyDemandInput[];
  stationDistricts: StationDistrictInput[];
  cityName: string;
  locale?: Locale;
};

type DerivedComparisonContext = ComparisonHubViewModelInput & {
  stationMap: Map<string, StationComparisonSnapshot>;
  turnoverMap: Map<string, number>;
  availabilityMap: Map<string, number>;
  topStation: TurnoverRankingInput | null;
  secondStation: TurnoverRankingInput | null;
  topDistrict: DistrictSeoRow | null;
  bottomDistrict: DistrictSeoRow | null;
  latestMonthlyRow: MonthlyDemandInput | null;
  previousMonthlyRow: MonthlyDemandInput | null;
  latestYear: {
    year: string;
    demandScore: number;
    occupancyValues: number[];
    activeStations: number[];
  } | null;
  previousYear: {
    year: string;
    demandScore: number;
    occupancyValues: number[];
    activeStations: number[];
  } | null;
  yearlyRows: Array<{
    year: string;
    demandScore: number;
    occupancyValues: number[];
    activeStations: number[];
  }>;
  sortedRecentDemand: DailyDemandInput[];
  peakHour: HourlyProfileInput | null;
  quietHour: HourlyProfileInput | null;
  weekdayWeekendProfile: MobilityConclusionsPayload['weekdayWeekendProfile'] | null;
  hourlyByStation: Map<string, StationHourlyProfileInput[]>;
  dailyByStation: Map<string, StationDailyDemandInput[]>;
  districtByStation: Map<string, StationDistrictInput>;
  stationsByDistrict: Map<string, StationComparisonSnapshot[]>;
  locale: Locale;
};

export function buildFallbackComparisonSections(
  locale: Locale = DEFAULT_LOCALE,
): ComparisonSection[] {
  const t = createCompareTranslator(locale);
  return [
    {
      id: 'current',
      title: t('compare.section.current.title'),
      description: t('compare.section.current.description'),
      cards: [],
    },
    {
      id: 'historical',
      title: t('compare.section.historical.title'),
      description: t('compare.section.historical.description'),
      cards: [],
    },
    {
      id: 'changes',
      title: t('compare.section.changes.title'),
      description: t('compare.section.changes.description'),
      cards: [],
    },
  ];
}

function getDecimalFormatter(
  maximumFractionDigits: number,
  locale: Locale = DEFAULT_LOCALE,
): Intl.NumberFormat {
  const key = `${locale}:${maximumFractionDigits}`;
  const existing = decimalFormatters.get(key);

  if (existing) {
    return existing;
  }

  const formatter = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-ES', {
    maximumFractionDigits,
  });
  decimalFormatters.set(key, formatter);
  return formatter;
}

function formatRecordedAtSummary(
  recordedAt: string | Date | null | undefined,
  locale: Locale = DEFAULT_LOCALE,
): string {
  const t = createCompareTranslator(locale);
  if (!recordedAt) {
    return t('compare.common.noDate');
  }

  const normalized = recordedAt instanceof Date ? recordedAt.toISOString() : recordedAt;

  if (typeof normalized !== 'string' || normalized.length === 0) {
    return t('compare.common.noDate');
  }

  return normalized.includes('T')
    ? normalized.slice(0, 16).replace('T', ' ')
    : normalized;
}

function formatInteger(value: number, locale: Locale = DEFAULT_LOCALE): string {
  return getIntegerFormatter(locale).format(value);
}

function formatDecimal(
  value: number,
  maximumFractionDigits = 1,
  locale: Locale = DEFAULT_LOCALE,
): string {
  return getDecimalFormatter(maximumFractionDigits, locale).format(value);
}

function formatPercent(
  value: number | null | undefined,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return createCompareTranslator(locale)('compare.common.noData');
  }

  return getPercentFormatter(locale).format(value);
}

function buildUnavailableCard(
  id: ComparisonCard['id'],
  title: string,
  eyebrow: string,
  href: string,
  note?: string,
  locale: Locale = DEFAULT_LOCALE,
): ComparisonCard {
  const t = createCompareTranslator(locale);
  return {
    id,
    title,
    eyebrow,
    summary: t('compare.common.unavailableSummary'),
    metricA: t('compare.common.unavailableMetricA'),
    metricB: t('compare.common.unavailableMetricB'),
    delta: t('compare.common.unavailableDelta'),
    href: localizeGrowthPublicPath(href, locale),
    note,
  };
}

function toTimestamp(day: string): number {
  return new Date(`${day}T00:00:00.000Z`).getTime();
}

function buildInteractiveDimension(config: {
  id: InteractiveComparisonDimensionId;
  label: string;
  description: string;
  options: InteractiveComparisonOption[];
  defaultLeftId?: string | null;
  defaultRightId?: string | null;
  primary?: boolean;
  scopes?: InteractiveComparisonScope[];
}): InteractiveComparisonDimension | null {
  if (config.options.length === 0) {
    return null;
  }

  const fallbackLeftId = config.options[0]?.id ?? null;
  const fallbackRightId = config.options[1]?.id ?? fallbackLeftId;

  return {
    id: config.id,
    label: config.label,
    description: config.description,
    options: config.options,
    defaultLeftId: config.defaultLeftId ?? fallbackLeftId,
    defaultRightId: config.defaultRightId ?? fallbackRightId,
    ...(config.primary ? { primary: true } : {}),
    ...(config.scopes && config.scopes.length > 0 ? { scopes: config.scopes } : {}),
  };
}

function deriveComparisonContext(input: ComparisonHubViewModelInput): DerivedComparisonContext {
  const stationMap = new Map(input.stations.map((station) => [station.id, station]));
  const turnoverMap = new Map(
    input.turnoverRankings.map((row) => [row.stationId, Number(row.turnoverScore)])
  );
  const availabilityMap = new Map(
    input.availabilityRankings.map((row) => [
      row.stationId,
      Number(row.emptyHours) + Number(row.fullHours),
    ])
  );
  const hourlyByStation = new Map<string, StationHourlyProfileInput[]>();
  for (const row of input.stationHourlyProfiles) {
    const list = hourlyByStation.get(row.stationId);
    if (list) {
      list.push(row);
    } else {
      hourlyByStation.set(row.stationId, [row]);
    }
  }
  const dailyByStation = new Map<string, StationDailyDemandInput[]>();
  for (const row of input.stationDailyDemand) {
    const list = dailyByStation.get(row.stationId);
    if (list) {
      list.push(row);
    } else {
      dailyByStation.set(row.stationId, [row]);
    }
  }
  const districtByStation = new Map(input.stationDistricts.map((row) => [row.stationId, row]));
  const stationsByDistrict = new Map<string, StationComparisonSnapshot[]>();
  for (const station of input.stations) {
    const assignment = districtByStation.get(station.id);
    if (!assignment) {
      continue;
    }
    const list = stationsByDistrict.get(assignment.districtSlug);
    if (list) {
      list.push(station);
    } else {
      stationsByDistrict.set(assignment.districtSlug, [station]);
    }
  }
  const yearlyMap = new Map<
    string,
    { year: string; demandScore: number; occupancyValues: number[]; activeStations: number[] }
  >();

  for (const row of input.monthlySeries) {
    const year = row.monthKey.slice(0, 4);
    const current =
      yearlyMap.get(year) ?? { year, demandScore: 0, occupancyValues: [], activeStations: [] };
    current.demandScore += Number(row.demandScore);
    current.occupancyValues.push(Number(row.avgOccupancy));
    current.activeStations.push(Number(row.activeStations));
    yearlyMap.set(year, current);
  }

  const yearlyRows = Array.from(yearlyMap.values()).sort((left, right) =>
    left.year.localeCompare(right.year)
  );
  const sortedRecentDemand = [...input.recentDemand].sort(
    (left, right) => toTimestamp(left.day) - toTimestamp(right.day)
  );
  const sortedHoursByDemand = [...input.hourlyProfile].sort(
    (left, right) =>
      Number(left.avgBikesAvailable) - Number(right.avgBikesAvailable) ||
      Number(left.avgOccupancy) - Number(right.avgOccupancy)
  );

  return {
    ...input,
    locale: input.locale ?? DEFAULT_LOCALE,
    stationMap,
    turnoverMap,
    availabilityMap,
    topStation: input.turnoverRankings[0] ?? null,
    secondStation: input.turnoverRankings[1] ?? null,
    topDistrict: input.districtRows[0] ?? null,
    bottomDistrict: input.districtRows[input.districtRows.length - 1] ?? null,
    latestMonthlyRow: input.monthlySeries[input.monthlySeries.length - 1] ?? null,
    previousMonthlyRow: input.monthlySeries[input.monthlySeries.length - 2] ?? null,
    latestYear: yearlyRows[yearlyRows.length - 1] ?? null,
    previousYear: yearlyRows[yearlyRows.length - 2] ?? null,
    yearlyRows,
    sortedRecentDemand,
    peakHour: sortedHoursByDemand[0] ?? null,
    quietHour: sortedHoursByDemand[sortedHoursByDemand.length - 1] ?? null,
    weekdayWeekendProfile: input.recentPayload?.weekdayWeekendProfile ?? null,
    hourlyByStation,
    dailyByStation,
    districtByStation,
    stationsByDistrict,
  };
}

function buildCurrentCards(context: DerivedComparisonContext): ComparisonCard[] {
  const cards: ComparisonCard[] = [];
  const locale = context.locale;
  const t = createCompareTranslator(locale);
  const units = getActivityIndexUnits(locale);
  const noComparison = t('compare.common.noComparison');

  if (context.topStation && context.secondStation) {
    const topStationMeta = context.stationMap.get(context.topStation.stationId);
    const secondStationMeta = context.stationMap.get(context.secondStation.stationId);
    const demandGap =
      Number(context.secondStation.turnoverScore) > 0
        ? (Number(context.topStation.turnoverScore) - Number(context.secondStation.turnoverScore)) /
          Number(context.secondStation.turnoverScore)
        : null;

    cards.push({
      id: 'station-vs-station',
      title: t('compare.card.station.title'),
      eyebrow: t('compare.card.station.eyebrow'),
      summary: t('compare.card.station.summary', {
        leader: topStationMeta?.name ?? context.topStation.stationId,
        trailer: secondStationMeta?.name ?? context.secondStation.stationId,
      }),
      metricA: t('compare.card.station.metric', {
        name: topStationMeta?.name ?? context.topStation.stationId,
        turnover: formatDecimal(Number(context.topStation.turnoverScore), 1, locale),
        bikes: topStationMeta?.bikesAvailable ?? 0,
        capacity: topStationMeta?.capacity ?? 0,
      }),
      metricB: t('compare.card.station.metric', {
        name: secondStationMeta?.name ?? context.secondStation.stationId,
        turnover: formatDecimal(Number(context.secondStation.turnoverScore), 1, locale),
        bikes: secondStationMeta?.bikesAvailable ?? 0,
        capacity: secondStationMeta?.capacity ?? 0,
      }),
      delta: t('compare.card.station.delta', {
        delta: formatRatioDelta(demandGap, noComparison),
      }),
      href: localizeGrowthPublicPath(appRoutes.dashboardStations(), locale),
      note: t('compare.card.station.note', {
        top: formatDecimal(context.availabilityMap.get(context.topStation.stationId) ?? 0, 1, locale),
        second: formatDecimal(
          context.availabilityMap.get(context.secondStation.stationId) ?? 0,
          1,
          locale,
        ),
      }),
    });
  } else {
    cards.push(
      buildUnavailableCard(
        'station-vs-station',
        t('compare.card.station.title'),
        t('compare.card.station.eyebrow'),
        appRoutes.dashboardStations(),
        undefined,
        locale,
      ),
    );
  }

  if (
    context.topDistrict &&
    context.bottomDistrict &&
    context.topDistrict.slug !== context.bottomDistrict.slug
  ) {
    const districtGap =
      context.bottomDistrict.avgTurnover > 0
        ? (context.topDistrict.avgTurnover - context.bottomDistrict.avgTurnover) /
          context.bottomDistrict.avgTurnover
        : null;

    cards.push({
      id: 'district-vs-district',
      title: t('compare.card.district.title'),
      eyebrow: t('compare.card.district.eyebrow'),
      summary: t('compare.card.district.summary', {
        top: context.topDistrict.name,
        bottom: context.bottomDistrict.name,
      }),
      metricA: t('compare.card.district.metric', {
        name: context.topDistrict.name,
        turnover: formatDecimal(context.topDistrict.avgTurnover, 1, locale),
        unit: units.total,
        count: context.topDistrict.stationCount,
      }),
      metricB: t('compare.card.district.metric', {
        name: context.bottomDistrict.name,
        turnover: formatDecimal(context.bottomDistrict.avgTurnover, 1, locale),
        unit: units.total,
        count: context.bottomDistrict.stationCount,
      }),
      delta: t('compare.card.district.delta', {
        delta: formatRatioDelta(districtGap, noComparison),
      }),
      href: localizeGrowthPublicPath(appRoutes.districtLanding(), locale),
      note: t('compare.card.district.note', {
        top: context.topDistrict.bikesAvailable,
        bottom: context.bottomDistrict.bikesAvailable,
      }),
    });
  } else {
    cards.push(
      buildUnavailableCard(
        'district-vs-district',
        t('compare.card.district.title'),
        t('compare.card.district.eyebrow'),
        appRoutes.districtLanding(),
        undefined,
        locale,
      ),
    );
  }

  if (context.weekdayWeekendProfile) {
    cards.push({
      id: 'weekday-vs-weekend',
      title: t('compare.card.weekday.title'),
      eyebrow: t('compare.card.weekday.eyebrow'),
      summary:
        context.weekdayWeekendProfile.dominantPeriod === 'weekend'
          ? t('compare.card.weekday.summaryWeekend')
          : t('compare.card.weekday.summaryWeekday'),
      metricA: t('compare.card.weekday.metricWeekday', {
        demand: formatDecimal(context.weekdayWeekendProfile.weekday.avgDemand, 1, locale),
        unit: units.perDay,
        occupancy: formatPercent(context.weekdayWeekendProfile.weekday.avgOccupancy, locale),
      }),
      metricB: t('compare.card.weekday.metricWeekend', {
        demand: formatDecimal(context.weekdayWeekendProfile.weekend.avgDemand, 1, locale),
        unit: units.perDay,
        occupancy: formatPercent(context.weekdayWeekendProfile.weekend.avgOccupancy, locale),
      }),
      delta: t('compare.card.weekday.delta', {
        delta: formatRatioDelta(context.weekdayWeekendProfile.demandGapRatio, noComparison),
      }),
      href: localizeGrowthPublicPath(
        context.latestMonth
          ? appRoutes.reportMonth(context.latestMonth)
          : appRoutes.dashboardConclusions(),
        locale,
      ),
      note: t('compare.card.weekday.note', {
        weekday: context.weekdayWeekendProfile.weekday.daysCount,
        weekend: context.weekdayWeekendProfile.weekend.daysCount,
      }),
    });
  } else {
    cards.push(
      buildUnavailableCard(
        'weekday-vs-weekend',
        t('compare.card.weekday.title'),
        t('compare.card.weekday.eyebrow'),
        appRoutes.dashboardConclusions(),
        undefined,
        locale,
      ),
    );
  }

  if (context.hourlyProfile.length >= 2) {
    const hourGap =
      context.peakHour &&
      context.quietHour &&
      Number(context.quietHour.avgBikesAvailable) > 0
        ? (Number(context.quietHour.avgBikesAvailable) -
            Number(context.peakHour.avgBikesAvailable)) /
          Number(context.quietHour.avgBikesAvailable)
        : null;

    cards.push({
      id: 'hour-vs-hour',
      title: t('compare.card.hour.title'),
      eyebrow: t('compare.card.hour.eyebrow'),
      summary: t('compare.card.hour.summary', { hour: context.peakHour?.hour ?? '--' }),
      metricA: t('compare.card.hour.metric', {
        hour: context.peakHour?.hour ?? '--',
        bikes: formatDecimal(Number(context.peakHour?.avgBikesAvailable ?? 0), 1, locale),
        occupancy: formatPercent(Number(context.peakHour?.avgOccupancy ?? 0), locale),
      }),
      metricB: t('compare.card.hour.metric', {
        hour: context.quietHour?.hour ?? '--',
        bikes: formatDecimal(Number(context.quietHour?.avgBikesAvailable ?? 0), 1, locale),
        occupancy: formatPercent(Number(context.quietHour?.avgOccupancy ?? 0), locale),
      }),
      delta: t('compare.card.hour.delta', {
        delta: formatRatioDelta(hourGap, noComparison),
      }),
      href: localizeGrowthPublicPath(appRoutes.dashboardView('research'), locale),
      note: t('compare.card.hour.note', {
        count: formatInteger(Number(context.peakHour?.sampleCount ?? 0), locale),
      }),
    });
  } else {
    cards.push(
      buildUnavailableCard(
        'hour-vs-hour',
        t('compare.card.hour.title'),
        t('compare.card.hour.eyebrow'),
        appRoutes.dashboardView('research'),
        undefined,
        locale,
      ),
    );
  }

  return cards;
}

function buildHistoricalCards(context: DerivedComparisonContext): ComparisonCard[] {
  const cards: ComparisonCard[] = [];
  const locale = context.locale;
  const t = createCompareTranslator(locale);
  const units = getActivityIndexUnits(locale);
  const noComparison = t('compare.common.noComparison');

  if (context.latestMonthlyRow && context.previousMonthlyRow) {
    const rawTemporalComparison = buildMonthlyTemporalComparison({
      monthKey: context.latestMonthlyRow.monthKey,
      referenceMonthKey: context.previousMonthlyRow.monthKey,
      rows: context.recentDemand,
      nowIso: context.comparisonNow,
    });
    const periodLabel =
      locale === DEFAULT_LOCALE
        ? rawTemporalComparison.periodLabel
        : localizeComparisonPeriodLabel(rawTemporalComparison.periodLabel, locale);
    const reason =
      locale === DEFAULT_LOCALE
        ? rawTemporalComparison.reason
        : localizeComparisonReason(rawTemporalComparison.reason, locale);
    const leftCoverageLabel =
      locale === DEFAULT_LOCALE
        ? rawTemporalComparison.left.label
        : localizeCoverageLabel(rawTemporalComparison.left.label, locale);
    const temporalComparison =
      locale === DEFAULT_LOCALE
        ? rawTemporalComparison
        : ({
            ...rawTemporalComparison,
            left: { ...rawTemporalComparison.left, label: leftCoverageLabel },
            right: rawTemporalComparison.right
              ? {
                  ...rawTemporalComparison.right,
                  label: localizeCoverageLabel(rawTemporalComparison.right.label, locale),
                }
              : null,
            periodLabel,
            reason,
          } as TemporalComparison);
    const coverageLabel = t('compare.card.month.coverage', {
      covered: temporalComparison.left.coveredDays,
      expected: temporalComparison.left.expectedDays,
    });
    const latestMonthLabel = formatMonthLabel(context.latestMonthlyRow.monthKey, locale);
    const previousMonthLabel = formatMonthLabel(context.previousMonthlyRow.monthKey, locale);

    cards.push({
      id: 'month-vs-month',
      title: t('compare.card.month.title'),
      eyebrow: t('compare.card.month.eyebrow'),
      summary: temporalComparison.isComparable
        ? t('compare.card.month.summary', {
            latest: latestMonthLabel,
            previous: previousMonthLabel,
            period: periodLabel,
          })
        : t('compare.card.month.summaryNone', { latest: latestMonthLabel }),
      metricA: t('compare.card.month.metric', {
        month: latestMonthLabel,
        score: formatInteger(Number(context.latestMonthlyRow.demandScore), locale),
        unit: units.total,
        occupancy: formatPercent(Number(context.latestMonthlyRow.avgOccupancy), locale),
      }),
      metricB: t('compare.card.month.metric', {
        month: previousMonthLabel,
        score: formatInteger(Number(context.previousMonthlyRow.demandScore), locale),
        unit: units.total,
        occupancy: formatPercent(Number(context.previousMonthlyRow.avgOccupancy), locale),
      }),
      delta: temporalComparison.isComparable
        ? t('compare.card.month.deltaComparable', {
            delta: formatRatioDelta(temporalComparison.normalizedDemandRatio, noComparison),
          })
        : t('compare.card.month.deltaUnavailable'),
      href: localizeGrowthPublicPath(appRoutes.reports(), locale),
      note: t('compare.card.month.note', {
        leftLabel: leftCoverageLabel,
        period: periodLabel,
        coverage: coverageLabel,
        reason,
      }),
      temporalComparison,
    });
  } else {
    cards.push(
      buildUnavailableCard(
        'month-vs-month',
        t('compare.card.month.title'),
        t('compare.card.month.eyebrow'),
        appRoutes.reports(),
        undefined,
        locale,
      ),
    );
  }

  if (context.latestYear && context.previousYear) {
    const currentYear = context.comparisonNow.slice(0, 4);
    const latestYearMonths = context.monthlySeries.filter((row) =>
      row.monthKey.startsWith(`${context.latestYear?.year}-`),
    );
    const previousYearMonths = context.monthlySeries.filter((row) =>
      row.monthKey.startsWith(`${context.previousYear?.year}-`),
    );
    const yearsAreComparable =
      context.latestYear.year < currentYear &&
      context.previousYear.year < currentYear &&
      latestYearMonths.length === 12 &&
      previousYearMonths.length === 12;
    const yearDelta =
      yearsAreComparable && context.previousYear.demandScore > 0
        ? (context.latestYear.demandScore - context.previousYear.demandScore) /
          context.previousYear.demandScore
        : null;

    cards.push({
      id: 'year-vs-year',
      title: t('compare.card.year.title'),
      eyebrow: t('compare.card.year.eyebrow'),
      summary: yearsAreComparable
        ? t('compare.card.year.summaryComparable', {
            year: context.latestYear.year,
            score: formatInteger(context.latestYear.demandScore, locale),
            other: context.previousYear.year,
          })
        : t('compare.card.year.summaryNone', {
            year: context.latestYear.year,
            other: context.previousYear.year,
          }),
      metricA: t('compare.card.year.metric', {
        year: context.latestYear.year,
        score: formatInteger(context.latestYear.demandScore, locale),
        unit: units.total,
        occupancy: formatPercent(averageOrNull(context.latestYear.occupancyValues), locale),
      }),
      metricB: t('compare.card.year.metric', {
        year: context.previousYear.year,
        score: formatInteger(context.previousYear.demandScore, locale),
        unit: units.total,
        occupancy: formatPercent(averageOrNull(context.previousYear.occupancyValues), locale),
      }),
      delta: yearsAreComparable
        ? t('compare.card.year.delta', {
            delta: formatRatioDelta(yearDelta, noComparison),
          })
        : t('compare.card.month.deltaUnavailable'),
      href: localizeGrowthPublicPath(appRoutes.reports(), locale),
      note: yearsAreComparable
        ? t('compare.card.year.noteMean', {
            latest: formatDecimal(averageOrNull(context.latestYear.activeStations) ?? 0, 1, locale),
            previous: formatDecimal(
              averageOrNull(context.previousYear.activeStations) ?? 0,
              1,
              locale,
            ),
          })
        : t('compare.card.year.noteMonths', {
            latest: latestYearMonths.length,
            latestYear: context.latestYear.year,
            previous: previousYearMonths.length,
            previousYear: context.previousYear.year,
          }),
    });
  } else {
    cards.push(
      buildUnavailableCard(
        'year-vs-year',
        t('compare.card.year.title'),
        t('compare.card.year.eyebrow'),
        appRoutes.reports(),
        undefined,
        locale,
      ),
    );
  }

  if (context.recentDemand.length >= 40) {
    const last7 = context.sortedRecentDemand.slice(-7);
    const previous30 = context.sortedRecentDemand.slice(-37, -7);
    const last7Demand = averageOrNull(last7.map((row) => Number(row.demandScore)));
    const previous30Demand = averageOrNull(previous30.map((row) => Number(row.demandScore)));
    const periodDelta =
      last7Demand !== null && previous30Demand && previous30Demand > 0
        ? (last7Demand - previous30Demand) / previous30Demand
        : null;

    cards.push({
      id: 'periods',
      title: t('compare.card.periods.title'),
      eyebrow: t('compare.card.periods.eyebrow'),
      summary: t('compare.card.periods.summary'),
      metricA: t('compare.card.periods.metricLast', {
        demand: formatDecimal(last7Demand ?? 0, 1, locale),
        unit: units.perDay,
        occupancy: formatPercent(
          averageOrNull(last7.map((row) => Number(row.avgOccupancy))),
          locale,
        ),
      }),
      metricB: t('compare.card.periods.metricBaseline', {
        demand: formatDecimal(previous30Demand ?? 0, 1, locale),
        unit: units.perDay,
        occupancy: formatPercent(
          averageOrNull(previous30.map((row) => Number(row.avgOccupancy))),
          locale,
        ),
      }),
      delta: t('compare.card.periods.delta', {
        delta: formatRatioDelta(periodDelta, noComparison),
      }),
      href: localizeGrowthPublicPath(appRoutes.dashboardConclusions(), locale),
      note: t('compare.card.periods.note', { days: context.datasetCoverageDays }),
    });
  } else {
    cards.push(
      buildUnavailableCard(
        'periods',
        t('compare.card.periods.title'),
        t('compare.card.periods.eyebrow'),
        appRoutes.dashboardConclusions(),
        undefined,
        locale,
      ),
    );
  }

  const expansionCandidates = context.monthlySeries
    .map((row, index) => {
      if (index === 0) {
        return null;
      }

      return {
        index,
        monthKey: row.monthKey,
        stationDelta:
          Number(row.activeStations) -
          Number(context.monthlySeries[index - 1]?.activeStations ?? 0),
      };
    })
    .filter(
      (candidate): candidate is { index: number; monthKey: string; stationDelta: number } =>
        Boolean(candidate),
    )
    .sort((left, right) => right.stationDelta - left.stationDelta);
  const expansionCandidate = expansionCandidates[0] ?? null;

  if (expansionCandidate && expansionCandidate.stationDelta > 0) {
    const beforeSlice = context.monthlySeries.slice(
      Math.max(0, expansionCandidate.index - 2),
      expansionCandidate.index,
    );
    const afterSlice = context.monthlySeries.slice(
      expansionCandidate.index,
      Math.min(context.monthlySeries.length, expansionCandidate.index + 2),
    );
    const beforeDemand = averageOrNull(beforeSlice.map((row) => Number(row.demandScore)));
    const afterDemand = averageOrNull(afterSlice.map((row) => Number(row.demandScore)));
    const expansionDelta =
      beforeDemand && beforeDemand > 0 && afterDemand !== null
        ? (afterDemand - beforeDemand) / beforeDemand
        : null;

    cards.push({
      id: 'before-after-expansion',
      title: t('compare.card.expansion.title'),
      eyebrow: t('compare.card.expansion.eyebrow'),
      summary: t('compare.card.expansion.summary', {
        month: formatMonthLabel(expansionCandidate.monthKey, locale),
        count: formatInteger(expansionCandidate.stationDelta, locale),
      }),
      metricA: t('compare.card.expansion.metricBefore', {
        demand: formatDecimal(beforeDemand ?? 0, 1, locale),
        unit: units.perMonth,
        stations: formatDecimal(
          averageOrNull(beforeSlice.map((row) => Number(row.activeStations))) ?? 0,
          1,
          locale,
        ),
      }),
      metricB: t('compare.card.expansion.metricAfter', {
        demand: formatDecimal(afterDemand ?? 0, 1, locale),
        unit: units.perMonth,
        stations: formatDecimal(
          averageOrNull(afterSlice.map((row) => Number(row.activeStations))) ?? 0,
          1,
          locale,
        ),
      }),
      delta: t('compare.card.expansion.delta', {
        delta: formatRatioDelta(expansionDelta, noComparison),
      }),
      href: localizeGrowthPublicPath(appRoutes.reports(), locale),
      note: t('compare.card.expansion.note'),
    });
  } else {
    cards.push(
      buildUnavailableCard(
        'before-after-expansion',
        t('compare.card.expansion.title'),
        t('compare.card.expansion.eyebrow'),
        appRoutes.reports(),
        t('compare.card.expansion.noteUnavailable'),
        locale,
      ),
    );
  }

  if (context.recentDemand.length >= 10) {
    const peakDay = [...context.recentDemand].sort(
      (left, right) => Number(right.demandScore) - Number(left.demandScore),
    )[0];
    const normalDays = context.recentDemand.filter((row) => row.day !== peakDay?.day);
    const normalDemand = averageOrNull(normalDays.map((row) => Number(row.demandScore)));
    const eventDelta =
      normalDemand && normalDemand > 0 && peakDay
        ? (Number(peakDay.demandScore) - normalDemand) / normalDemand
        : null;

    cards.push({
      id: 'events-vs-normal',
      title: t('compare.card.events.title'),
      eyebrow: t('compare.card.events.eyebrow'),
      summary: t('compare.card.events.summary', {
        day: peakDay?.day ?? t('compare.common.noDate'),
      }),
      metricA: t('compare.card.events.metricPeak', {
        score: formatInteger(Number(peakDay?.demandScore ?? 0), locale),
        unit: units.total,
        occupancy: formatPercent(Number(peakDay?.avgOccupancy ?? 0), locale),
      }),
      metricB: t('compare.card.events.metricNormal', {
        score: formatDecimal(normalDemand ?? 0, 1, locale),
        unit: units.total,
        occupancy: formatPercent(
          averageOrNull(normalDays.map((row) => Number(row.avgOccupancy))),
          locale,
        ),
      }),
      delta: t('compare.card.events.delta', {
        delta: formatRatioDelta(eventDelta, noComparison),
      }),
      href: localizeGrowthPublicPath(appRoutes.dashboardConclusions(), locale),
      note: t('compare.card.events.note'),
    });
  } else {
    cards.push(
      buildUnavailableCard(
        'events-vs-normal',
        t('compare.card.events.title'),
        t('compare.card.events.eyebrow'),
        appRoutes.dashboardConclusions(),
        undefined,
        locale,
      ),
    );
  }

  return cards;
}

function buildChangeCards(context: DerivedComparisonContext): ComparisonCard[] {
  const cards: ComparisonCard[] = [];
  const locale = context.locale;
  const t = createCompareTranslator(locale);
  const units = getActivityIndexUnits(locale);
  const noComparison = t('compare.common.noComparison');

  if (context.latestMonthPayload && context.previousMonthPayload) {
    const latestTop = context.latestMonthPayload.topStationsByDemand;
    const previousTop = context.previousMonthPayload.topStationsByDemand;
    const latestLeader = latestTop[0] ?? null;
    const previousLeader = previousTop[0] ?? null;
    const overlap = latestTop.filter((row) =>
      previousTop.some((candidate) => candidate.stationId === row.stationId),
    ).length;

    cards.push({
      id: 'ranking-changes',
      title: t('compare.card.ranking.title'),
      eyebrow: t('compare.card.ranking.eyebrow'),
      summary:
        latestLeader && previousLeader
          ? latestLeader.stationId === previousLeader.stationId
            ? t('compare.card.ranking.summaryKeep', { name: latestLeader.stationName })
            : t('compare.card.ranking.summaryChange', {
                previous: previousLeader.stationName,
                latest: latestLeader.stationName,
              })
          : t('compare.card.ranking.summaryNone'),
      metricA: latestLeader
        ? t('compare.card.ranking.metricLeader', {
            month: formatMonthLabel(
              context.latestMonthPayload.selectedMonth ?? context.latestMonth ?? '',
              locale,
            ),
            name: latestLeader.stationName,
            value: formatDecimal(latestLeader.avgDemand, 1, locale),
            unit: units.total,
          })
        : t('compare.card.ranking.noLeaderRecent'),
      metricB: previousLeader
        ? t('compare.card.ranking.metricLeader', {
            month: formatMonthLabel(
              context.previousMonthPayload.selectedMonth ?? context.previousMonth ?? '',
              locale,
            ),
            name: previousLeader.stationName,
            value: formatDecimal(previousLeader.avgDemand, 1, locale),
            unit: units.total,
          })
        : t('compare.card.ranking.noLeaderPrevious'),
      delta: t('compare.card.ranking.delta', { overlap }),
      href: localizeGrowthPublicPath(
        context.latestMonthPayload.selectedMonth
          ? appRoutes.reportMonth(context.latestMonthPayload.selectedMonth)
          : appRoutes.reports(),
        locale,
      ),
      note: t('compare.card.ranking.note'),
    });
  } else {
    cards.push(
      buildUnavailableCard(
        'ranking-changes',
        t('compare.card.ranking.title'),
        t('compare.card.ranking.eyebrow'),
        appRoutes.reports(),
        undefined,
        locale,
      ),
    );
  }

  if (context.recentPayload) {
    cards.push({
      id: 'demand-changes',
      title: t('compare.card.demand.title'),
      eyebrow: t('compare.card.demand.eyebrow'),
      summary: t('compare.card.demand.summary'),
      metricA: t('compare.card.demand.metricLast', {
        value: formatInteger(context.recentPayload.metrics.demandLast7Days, locale),
        unit: units.total,
      }),
      metricB: t('compare.card.demand.metricPrevious', {
        value: formatInteger(context.recentPayload.metrics.demandPrevious7Days, locale),
        unit: units.total,
      }),
      delta: t('compare.card.demand.delta', {
        delta: formatRatioDelta(context.recentPayload.metrics.demandDeltaRatio, noComparison),
      }),
      href: localizeGrowthPublicPath(appRoutes.dashboardConclusions(), locale),
      note: t('compare.card.demand.note', {
        date: context.recentPayload.sourceLastDay ?? t('compare.common.noDate'),
      }),
    });
  } else {
    cards.push(
      buildUnavailableCard(
        'demand-changes',
        t('compare.card.demand.title'),
        t('compare.card.demand.eyebrow'),
        appRoutes.dashboardConclusions(),
        undefined,
        locale,
      ),
    );
  }

  if (context.historyRows.length >= 14) {
    const last7 = context.historyRows.slice(-7);
    const previous7 = context.historyRows.slice(-14, -7);
    const last7Balance = averageOrNull(last7.map((row) => Number(row.balanceIndex)));
    const previous7Balance = averageOrNull(previous7.map((row) => Number(row.balanceIndex)));
    const balanceDelta =
      last7Balance !== null && previous7Balance && previous7Balance > 0
        ? (last7Balance - previous7Balance) / previous7Balance
        : null;

    cards.push({
      id: 'balance-changes',
      title: t('compare.card.balance.title'),
      eyebrow: t('compare.card.balance.eyebrow'),
      summary: t('compare.card.balance.summary'),
      metricA: t('compare.card.balance.metricLast', {
        value: formatDecimal(last7Balance ?? 0, 2, locale),
      }),
      metricB: t('compare.card.balance.metricPrevious', {
        value: formatDecimal(previous7Balance ?? 0, 2, locale),
      }),
      delta: t('compare.card.balance.delta', {
        delta: formatRatioDelta(balanceDelta, noComparison),
      }),
      href: localizeGrowthPublicPath(appRoutes.dashboardView('data'), locale),
      note: t('compare.card.balance.note', {
        count: formatInteger(
          last7.reduce((sum, row) => sum + Number(row.sampleCount), 0),
          locale,
        ),
      }),
    });
  } else {
    cards.push(
      buildUnavailableCard(
        'balance-changes',
        t('compare.card.balance.title'),
        t('compare.card.balance.eyebrow'),
        appRoutes.dashboardView('data'),
        undefined,
        locale,
      ),
    );
  }

  return cards;
}

const CITY_AVERAGE_ID = 'city-average';

function getBandDefinitions(locale: Locale): Array<{
  id: ComparisonBandId;
  label: string;
  rangeLabel: string;
  hours: readonly number[];
}> {
  const t = createCompareTranslator(locale);
  const hoursById: Record<ComparisonBandId, readonly number[]> = {
    dawn: [0, 1, 2, 3],
    'early-morning': [4, 5, 6, 7],
    morning: [8, 9, 10, 11],
    midday: [12, 13, 14, 15],
    afternoon: [16, 17, 18, 19],
    night: [20, 21, 22, 23],
  };
  return (Object.keys(hoursById) as ComparisonBandId[]).map((id) => ({
    id,
    label: t(`compare.band.${id}.label` as const),
    rangeLabel: t(`compare.band.${id}.range` as const),
    hours: hoursById[id],
  }));
}

type BandAggregate = {
  avgBikes: number;
  avgAnchors: number;
  occupancy: number;
  emptyShare: number;
  fullShare: number;
  sampleCount: number;
};

function aggregateHours(
  rows: StationHourlyProfileInput[],
  hours: readonly number[]
): BandAggregate | null {
  const inBand = rows.filter((row) => hours.includes(Number(row.hour)));
  const totalSamples = inBand.reduce((sum, row) => sum + (Number(row.sampleCount) || 0), 0);

  if (inBand.length === 0 || totalSamples <= 0) {
    return null;
  }

  const weighted = (pick: (row: StationHourlyProfileInput) => number) =>
    inBand.reduce((sum, row) => sum + pick(row) * (Number(row.sampleCount) || 0), 0) / totalSamples;

  return {
    avgBikes: weighted((row) => Number(row.avgBikes) || 0),
    avgAnchors: weighted((row) => Number(row.avgAnchors) || 0),
    occupancy: weighted((row) => Number(row.avgOccupancy) || 0),
    emptyShare: weighted((row) => Number(row.emptyShare) || 0),
    fullShare: weighted((row) => Number(row.fullShare) || 0),
    sampleCount: totalSamples,
  };
}

function resolveBandStatus(input: {
  avgBikes: number;
  avgAnchors: number;
  emptyShare: number;
  fullShare: number;
  totalCapacity: number;
  sampleCount: number;
}): ComparisonTrafficLight {
  if (input.sampleCount <= 0) {
    return 'unknown';
  }

  const bikesShare = input.totalCapacity > 0 ? input.avgBikes / input.totalCapacity : null;
  const anchorsShare = input.totalCapacity > 0 ? input.avgAnchors / input.totalCapacity : null;

  if (
    input.emptyShare >= 0.5 ||
    input.fullShare >= 0.5 ||
    (bikesShare !== null && bikesShare < 0.1) ||
    (anchorsShare !== null && anchorsShare < 0.1)
  ) {
    return 'red';
  }

  if (
    input.emptyShare >= 0.2 ||
    input.fullShare >= 0.2 ||
    (bikesShare !== null && bikesShare < 0.3) ||
    (anchorsShare !== null && anchorsShare < 0.3)
  ) {
    return 'amber';
  }

  return 'green';
}

/**
 * Agrega el perfil horario de una o varias estaciones en franjas con semáforo.
 * `stationRowSets` es una lista por estación: las métricas de bicis/huecos se
 * suman entre estaciones, mientras ocupación y proporción sin servicio se
 * ponderan por muestras. Así el semáforo funciona igual para una estación, un
 * barrio o la red entera.
 */
function buildBands(
  stationRowSets: StationHourlyProfileInput[][],
  totalCapacity: number,
  locale: Locale = DEFAULT_LOCALE,
): ComparisonBand[] {
  return getBandDefinitions(locale).map((definition) => {
    let avgBikes = 0;
    let avgAnchors = 0;
    let emptyWeighted = 0;
    let fullWeighted = 0;
    let sampleCount = 0;

    for (const rows of stationRowSets) {
      const aggregate = aggregateHours(rows, definition.hours);
      if (!aggregate) {
        continue;
      }
      avgBikes += aggregate.avgBikes;
      avgAnchors += aggregate.avgAnchors;
      emptyWeighted += aggregate.emptyShare * aggregate.sampleCount;
      fullWeighted += aggregate.fullShare * aggregate.sampleCount;
      sampleCount += aggregate.sampleCount;
    }

    if (sampleCount <= 0) {
      return {
        id: definition.id,
        label: definition.label,
        rangeLabel: definition.rangeLabel,
        avgBikes: null,
        avgAnchors: null,
        sampleCount: 0,
        status: 'unknown' as const,
        peakHour: null,
      };
    }

    const emptyShare = emptyWeighted / sampleCount;
    const fullShare = fullWeighted / sampleCount;

    return {
      id: definition.id,
      label: definition.label,
      rangeLabel: definition.rangeLabel,
      avgBikes,
      avgAnchors,
      sampleCount,
      status: resolveBandStatus({
        avgBikes,
        avgAnchors,
        emptyShare,
        fullShare,
        totalCapacity,
        sampleCount,
      }),
      peakHour: resolvePeakHour(stationRowSets, definition.hours),
    };
  });
}

/**
 * Hora dentro de la franja con más tiempo medio sin servicio (vacía o llena).
 * Permite pasar de "por la mañana" a "sobre las 08:00" en el veredicto. Devuelve
 * `null` cuando no hay incidencias agregadas en la franja.
 */
function resolvePeakHour(
  stationRowSets: StationHourlyProfileInput[][],
  hours: readonly number[]
): number | null {
  const byHour = new Map<number, { unavailableWeighted: number; sampleCount: number }>();

  for (const rows of stationRowSets) {
    for (const row of rows) {
      const hour = Number(row.hour);
      if (!hours.includes(hour)) {
        continue;
      }
      const samples = Number(row.sampleCount) || 0;
      if (samples <= 0) {
        continue;
      }
      const unavailable = Math.min(
        1,
        Math.max(0, (Number(row.emptyShare) || 0) + (Number(row.fullShare) || 0))
      );
      const current = byHour.get(hour) ?? { unavailableWeighted: 0, sampleCount: 0 };
      current.unavailableWeighted += unavailable * samples;
      current.sampleCount += samples;
      byHour.set(hour, current);
    }
  }

  let peakHour: number | null = null;
  let peakRatio = 0;

  for (const [hour, value] of byHour) {
    const ratio = value.sampleCount > 0 ? value.unavailableWeighted / value.sampleCount : 0;
    if (ratio > peakRatio) {
      peakRatio = ratio;
      peakHour = hour;
    }
  }

  return peakRatio > 0 ? peakHour : null;
}

/** Fiabilidad 0..1: proporción de horas agregadas con servicio (ni vacía ni llena). */
function computeReliability(stationRowSets: StationHourlyProfileInput[][]): number | null {
  let serviceWeighted = 0;
  let sampleCount = 0;

  for (const rows of stationRowSets) {
    for (const row of rows) {
      const samples = Number(row.sampleCount) || 0;
      if (samples <= 0) {
        continue;
      }
      const unavailable = Math.min(
        1,
        Math.max(0, (Number(row.emptyShare) || 0) + (Number(row.fullShare) || 0))
      );
      serviceWeighted += (1 - unavailable) * samples;
      sampleCount += samples;
    }
  }

  return sampleCount > 0 ? serviceWeighted / sampleCount : null;
}

function averageBandValue(
  bands: ComparisonBand[] | undefined,
  pick: (band: ComparisonBand) => number | null
): number | null {
  if (!bands) {
    return null;
  }

  const values = bands
    .map(pick)
    .filter((value): value is number => value !== null && Number.isFinite(value));

  return averageOrNull(values);
}

function buildStationMetrics({
  station,
  turnoverScore,
  availabilityHours,
  bands,
  locale,
}: {
  station: StationComparisonSnapshot;
  turnoverScore: number | null;
  availabilityHours: number | null;
  bands: ComparisonBand[];
  locale: Locale;
}): ComparisonMetric[] {
  const t = createCompareTranslator(locale);
  const units = getActivityIndexUnits(locale);
  const capacity = Math.max(0, Number(station.capacity) || 0);
  const avgBikes = averageBandValue(bands, (band) => band.avgBikes);
  const avgAnchors = averageBandValue(bands, (band) => band.avgAnchors);
  const rotation = turnoverScore;
  const tension = rotation !== null && capacity > 0 ? rotation / capacity : null;

  return [
    {
      key: 'bikes',
      label: t('compare.metric.bikesAvg.label'),
      value:
        avgBikes !== null
          ? t('compare.metric.valueBikes', {
              value: formatDecimal(avgBikes, 1, locale),
            })
          : t('compare.common.noData'),
      hint:
        capacity > 0
          ? t('compare.metric.capacityHint', {
              capacity: formatInteger(capacity, locale),
            })
          : undefined,
    },
    {
      key: 'anchors',
      label: t('compare.metric.anchorsAvg.label'),
      value:
        avgAnchors !== null
          ? t('compare.metric.valueAnchors', {
              value: formatDecimal(avgAnchors, 1, locale),
            })
          : t('compare.common.noData'),
    },
    {
      key: 'availability',
      label: t('compare.metric.availability.label'),
      value:
        availabilityHours !== null
          ? `${formatDecimal(availabilityHours, 1, locale)} h`
          : t('compare.common.noData'),
      hint: t('compare.metric.availability.hint'),
    },
    {
      key: 'tension',
      label: t('compare.metric.tension.label'),
      value:
        tension !== null
          ? t('compare.metric.tension.value', {
              value: formatDecimal(tension, 2, locale),
              unit: units.total,
            })
          : t('compare.common.noData'),
      hint:
        rotation !== null
          ? `${formatDecimal(rotation, 1, locale)} ${units.total}`
          : undefined,
    },
  ];
}

function buildDistrictMetrics(
  district: DistrictSeoRow,
  locale: Locale,
): ComparisonMetric[] {
  const t = createCompareTranslator(locale);
  const units = getActivityIndexUnits(locale);
  return [
    {
      key: 'bikes',
      label: t('compare.metric.bikesNow.label'),
      value: t('compare.metric.valueBikes', {
        value: formatInteger(district.bikesAvailable, locale),
      }),
      hint: t('compare.metric.stationsHint', {
        count: formatInteger(district.stationCount, locale),
      }),
    },
    {
      key: 'anchors',
      label: t('compare.metric.anchorsNow.label'),
      value: t('compare.metric.valueAnchors', {
        value: formatInteger(district.anchorsFree, locale),
      }),
    },
    {
      key: 'availability',
      label: t('compare.metric.availabilityRisk.label'),
      value: `${formatDecimal(district.avgAvailabilityRisk, 1, locale)} h`,
      hint: t('compare.metric.availabilityRisk.hint'),
    },
    {
      key: 'tension',
      label: t('compare.metric.avgTurnover.label'),
      value: `${formatDecimal(district.avgTurnover, 1, locale)} ${units.total}`,
    },
  ];
}

function buildCityAverageOption(context: DerivedComparisonContext): InteractiveComparisonOption {
  const locale = context.locale;
  const t = createCompareTranslator(locale);
  const units = getActivityIndexUnits(locale);
  const stationRowSets = context.stations.map(
    (station) => context.hourlyByStation.get(station.id) ?? [],
  );
  const totalCapacity = context.stations.reduce(
    (sum, station) => sum + (Number(station.capacity) || 0),
    0,
  );
  const totalBikes = context.stations.reduce(
    (sum, station) => sum + (Number(station.bikesAvailable) || 0),
    0,
  );
  const totalAnchors = context.stations.reduce(
    (sum, station) => sum + (Number(station.anchorsFree) || 0),
    0,
  );
  const bands = buildBands(stationRowSets, totalCapacity, locale);
  const avgTurnover = averageOrNull(context.districtRows.map((district) => district.avgTurnover));
  const avgRisk = averageOrNull(
    context.districtRows.map((district) => district.avgAvailabilityRisk),
  );

  return {
    id: CITY_AVERAGE_ID,
    kind: 'city-average',
    label: t('compare.option.cityAverageLabel', { city: context.cityName }),
    href: localizeGrowthPublicPath(appRoutes.districtLanding(), locale),
    primaryLabel: t('compare.option.primaryTurnover'),
    primaryValue: avgTurnover,
    primaryDisplay: `${formatDecimal(avgTurnover ?? 0, 1, locale)} ${units.total}`,
    secondaryLabel: t('compare.option.secondaryStations'),
    secondaryDisplay: t('compare.option.stationsValue', {
      count: formatInteger(context.stations.length, locale),
    }),
    tertiaryLabel: t('compare.option.tertiaryBikes'),
    tertiaryDisplay: t('compare.option.bikesValue', {
      count: formatInteger(totalBikes, locale),
    }),
    note: t('compare.option.noteCityAverage', { city: context.cityName }),
    metrics: [
      {
        key: 'bikes',
        label: t('compare.metric.bikesNow.label'),
        value: t('compare.metric.valueBikes', {
          value: formatInteger(totalBikes, locale),
        }),
        hint: t('compare.metric.stationsHint', {
          count: formatInteger(context.stations.length, locale),
        }),
      },
      {
        key: 'anchors',
        label: t('compare.metric.anchorsNow.label'),
        value: t('compare.metric.valueAnchors', {
          value: formatInteger(totalAnchors, locale),
        }),
      },
      {
        key: 'availability',
        label: t('compare.metric.availabilityRisk.label'),
        value:
          avgRisk !== null
            ? `${formatDecimal(avgRisk, 1, locale)} h`
            : t('compare.common.noData'),
      },
      {
        key: 'tension',
        label: t('compare.metric.avgTurnover.label'),
        value: `${formatDecimal(avgTurnover ?? 0, 1, locale)} ${units.total}`,
      },
    ],
    bands,
    reliabilityScore: computeReliability(stationRowSets),
  };
}

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}

function haversineMeters(
  left: { lat: number; lon: number },
  right: { lat: number; lon: number }
): number {
  const earthRadius = 6_371_000;
  const dLat = toRadians(right.lat - left.lat);
  const dLon = toRadians(right.lon - left.lon);
  const lat1 = toRadians(left.lat);
  const lat2 = toRadians(right.lat);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.min(1, Math.sqrt(a)));
}

function findNearestStationId(
  context: DerivedComparisonContext,
  fromStationId: string
): string | null {
  const from = context.stationMap.get(fromStationId);
  if (!from) {
    return null;
  }

  let nearestId: string | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (const station of context.stations) {
    if (station.id === fromStationId) {
      continue;
    }
    const distance = haversineMeters(from, station);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestId = station.id;
    }
  }

  return nearestId;
}

type ScopeDailyAggregate = {
  day: string;
  demandScore: number;
  occupancy: number;
  sampleCount: number;
};

function aggregateScopeDaily(
  context: DerivedComparisonContext,
  stationIds: Set<string> | null
): ScopeDailyAggregate[] {
  const byDay = new Map<string, { demand: number; occupancyWeighted: number; sampleCount: number }>();

  for (const station of context.stations) {
    if (stationIds && !stationIds.has(station.id)) {
      continue;
    }
    for (const row of context.dailyByStation.get(station.id) ?? []) {
      const samples = Number(row.sampleCount) || 0;
      const current = byDay.get(row.day) ?? { demand: 0, occupancyWeighted: 0, sampleCount: 0 };
      current.demand += Number(row.demandScore) || 0;
      current.occupancyWeighted += (Number(row.avgOccupancy) || 0) * samples;
      current.sampleCount += samples;
      byDay.set(row.day, current);
    }
  }

  return Array.from(byDay.entries())
    .map(([day, value]) => ({
      day,
      demandScore: value.demand,
      occupancy: value.sampleCount > 0 ? value.occupancyWeighted / value.sampleCount : 0,
      sampleCount: value.sampleCount,
    }))
    .sort((left, right) => left.day.localeCompare(right.day));
}

function shiftDay(day: string, deltaDays: number): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + deltaDays);
  return date.toISOString().slice(0, 10);
}

function buildPeriodOption(
  id: string,
  label: string,
  rows: ScopeDailyAggregate[],
  notePrefix: string,
  href: string,
  locale: Locale,
): InteractiveComparisonOption | null {
  if (rows.length === 0) {
    return null;
  }

  const t = createCompareTranslator(locale);
  const units = getActivityIndexUnits(locale);
  const withSamples = rows.filter((row) => row.sampleCount > 0);
  const demandAverage = averageOrNull(withSamples.map((row) => row.demandScore));
  const occupancyAverage = averageOrNull(withSamples.map((row) => row.occupancy));
  const totalSamples = rows.reduce((sum, row) => sum + row.sampleCount, 0);
  const rangeLabel =
    rows.length > 1
      ? `${rows[0]?.day ?? ''} → ${rows[rows.length - 1]?.day ?? ''}`
      : rows[0]?.day ?? '';

  return {
    id,
    label,
    href: localizeGrowthPublicPath(href, locale),
    primaryLabel: t('compare.option.primaryDemandAverage'),
    primaryValue: demandAverage,
    primaryDisplay: `${formatDecimal(demandAverage ?? 0, 1, locale)} ${units.perDay}`,
    secondaryLabel: t('compare.option.secondaryOccupancy'),
    secondaryDisplay: formatPercent(occupancyAverage, locale),
    tertiaryLabel: t('compare.option.secondaryCoverage'),
    tertiaryDisplay: t('compare.option.samplesValue', {
      count: formatInteger(totalSamples, locale),
    }),
    note: `${notePrefix}: ${rangeLabel}`,
  };
}

/**
 * Un juego de periodos comparables por ámbito (toda la red o un barrio). Así el
 * preset "Hoy vs mismo día de la semana anterior" responde por zona, no solo a
 * nivel de red.
 */
function buildPeriodScopes(context: DerivedComparisonContext): InteractiveComparisonScope[] {
  const scopes: InteractiveComparisonScope[] = [];
  const locale = context.locale;
  const t = createCompareTranslator(locale);

  const addScope = (id: string, label: string, stationIds: Set<string> | null) => {
    const daily = aggregateScopeDaily(context, stationIds);
    const latest = daily[daily.length - 1]?.day;
    if (!latest) {
      return;
    }

    const byDay = new Map(daily.map((row) => [row.day, row]));
    const range = (start: string, end: string) =>
      daily.filter((row) => row.day >= start && row.day <= end);
    const single = (day: string) => {
      const row = byDay.get(day);
      return row ? [row] : [];
    };

    const href = id === 'city' ? appRoutes.dashboardConclusions() : appRoutes.districtDetail(id);
    const options = [
      buildPeriodOption(
        'today',
        t('compare.period.today'),
        single(latest),
        t('compare.period.noteLatestDay'),
        href,
        locale,
      ),
      buildPeriodOption(
        'same-weekday-last-week',
        t('compare.period.sameWeekdayLastWeek'),
        single(shiftDay(latest, -7)),
        t('compare.period.noteSameWeek'),
        href,
        locale,
      ),
      buildPeriodOption(
        'yesterday',
        t('compare.period.yesterday'),
        single(shiftDay(latest, -1)),
        t('compare.period.notePreviousDay'),
        href,
        locale,
      ),
      buildPeriodOption(
        'last-7d',
        t('compare.period.last7d'),
        range(shiftDay(latest, -6), latest),
        t('compare.period.noteRecentWindow'),
        href,
        locale,
      ),
      buildPeriodOption(
        'previous-7d',
        t('compare.period.previous7d'),
        range(shiftDay(latest, -13), shiftDay(latest, -7)),
        t('compare.period.notePreviousWindow'),
        href,
        locale,
      ),
      buildPeriodOption(
        'last-30d',
        t('compare.period.last30d'),
        range(shiftDay(latest, -29), latest),
        t('compare.period.noteRecentWindow'),
        href,
        locale,
      ),
      buildPeriodOption(
        'previous-30d',
        t('compare.period.previous30d'),
        range(shiftDay(latest, -59), shiftDay(latest, -30)),
        t('compare.period.notePreviousWindow'),
        href,
        locale,
      ),
    ].filter((option): option is InteractiveComparisonOption => Boolean(option));

    if (options.length < 2) {
      return;
    }

    scopes.push({
      id,
      label,
      options,
      defaultLeftId: options.find((option) => option.id === 'today')?.id ?? options[0]?.id ?? null,
      defaultRightId:
        options.find((option) => option.id === 'same-weekday-last-week')?.id ??
        options[1]?.id ??
        null,
    });
  };

  addScope('city', t('compare.period.scopeAllNetwork'), null);

  for (const district of context.districtRows) {
    const stations = context.stationsByDistrict.get(district.slug) ?? [];
    if (stations.length === 0) {
      continue;
    }
    addScope(district.slug, district.name, new Set(stations.map((station) => station.id)));
  }

  return scopes;
}

function buildComparisonPresets(
  context: DerivedComparisonContext,
  dimensions: InteractiveComparisonDimension[],
): ComparisonPreset[] {
  const presets: ComparisonPreset[] = [];
  const locale = context.locale;
  const t = createCompareTranslator(locale);
  const stationsDimension = dimensions.find((dimension) => dimension.id === 'stations');
  const districtsDimension = dimensions.find((dimension) => dimension.id === 'districts');
  const periodsDimension = dimensions.find((dimension) => dimension.id === 'periods');

  const topStationId =
    context.topStation?.stationId ?? stationsDimension?.options[0]?.id ?? null;
  if (topStationId) {
    const nearestId = findNearestStationId(context, topStationId);
    if (nearestId) {
      presets.push({
        id: 'nearest-alternative',
        emoji: '🔄',
        label: t('compare.preset.nearest.label'),
        description: t('compare.preset.nearest.description'),
        dimensionId: 'stations',
        leftId: topStationId,
        rightId: nearestId,
        requiresGeolocation: true,
      });
    }
  }

  if (districtsDimension?.options.some((option) => option.kind === 'city-average')) {
    presets.push({
      id: 'district-vs-city',
      emoji: '🏙️',
      label: t('compare.preset.districtVsCity.label', { city: context.cityName }),
      description: t('compare.preset.districtVsCity.description'),
      dimensionId: 'districts',
      leftId: context.topDistrict?.slug ?? null,
      rightId: CITY_AVERAGE_ID,
    });
  }

  if (periodsDimension?.scopes && periodsDimension.scopes.length > 0) {
    const scope = periodsDimension.scopes[0];
    presets.push({
      id: 'today-vs-last-week',
      emoji: '📅',
      label: t('compare.preset.todayVsLastWeek.label'),
      description: t('compare.preset.todayVsLastWeek.description'),
      dimensionId: 'periods',
      leftId: scope?.defaultLeftId ?? 'today',
      rightId: scope?.defaultRightId ?? 'same-weekday-last-week',
    });
  }

  if (stationsDimension) {
    presets.push({
      id: 'saved-stations',
      emoji: '⭐',
      label: t('compare.preset.saved.label'),
      description: t('compare.preset.saved.description'),
      dimensionId: 'stations',
      leftId: null,
      rightId: null,
      requiresFavorites: true,
    });
  }

  return presets;
}

function buildPeriodOptions(
  sortedRecentDemand: DailyDemandInput[],
  locale: Locale,
): InteractiveComparisonOption[] {
  const options: InteractiveComparisonOption[] = [];
  const t = createCompareTranslator(locale);
  const units = getActivityIndexUnits(locale);

  const appendPeriodOption = (
    id: string,
    label: string,
    rows: DailyDemandInput[],
    notePrefix: string,
  ) => {
    if (rows.length === 0) {
      return;
    }

    const demandAverage = averageOrNull(rows.map((row) => Number(row.demandScore)));
    const occupancyAverage = averageOrNull(rows.map((row) => Number(row.avgOccupancy)));
    const totalSamples = rows.reduce((sum, row) => sum + Number(row.sampleCount), 0);
    const rangeLabel =
      rows.length > 1
        ? `${rows[0]?.day ?? ''} -> ${rows[rows.length - 1]?.day ?? ''}`
        : rows[0]?.day ?? '';

    options.push({
      id,
      label,
      href: localizeGrowthPublicPath(appRoutes.dashboardConclusions(), locale),
      primaryLabel: t('compare.option.primaryDemandAverage'),
      primaryValue: demandAverage,
      primaryDisplay: `${formatDecimal(demandAverage ?? 0, 1, locale)} ${units.perDay}`,
      secondaryLabel: t('compare.option.secondaryOccupancy'),
      secondaryDisplay: formatPercent(occupancyAverage, locale),
      tertiaryLabel: t('compare.option.secondaryCoverage'),
      tertiaryDisplay: t('compare.option.samplesValue', {
        count: formatInteger(totalSamples, locale),
      }),
      note: `${notePrefix}: ${rangeLabel}`,
    });
  };

  appendPeriodOption(
    'last-7d',
    t('compare.period.last7d'),
    sortedRecentDemand.slice(-7),
    t('compare.period.noteRecentWindow'),
  );
  appendPeriodOption(
    'previous-7d',
    t('compare.period.previous7d'),
    sortedRecentDemand.slice(-14, -7),
    t('compare.period.notePreviousWindow'),
  );
  appendPeriodOption(
    'last-30d',
    t('compare.period.last30d'),
    sortedRecentDemand.slice(-30),
    t('compare.period.noteRecentWindow'),
  );
  appendPeriodOption(
    'previous-30d',
    t('compare.period.previous30d'),
    sortedRecentDemand.slice(-60, -30),
    t('compare.period.notePreviousWindow'),
  );

  return options;
}

function buildInteractiveComparisonData(
  context: DerivedComparisonContext,
): InteractiveComparisonData {
  const locale = context.locale;
  const t = createCompareTranslator(locale);
  const units = getActivityIndexUnits(locale);
  const textLocale = locale === 'en' ? 'en' : 'es';
  const periodOptions = buildPeriodOptions(context.sortedRecentDemand, locale);
  const periodScopes = buildPeriodScopes(context);

  const dimensions = [
    buildInteractiveDimension({
      id: 'stations',
      label: t('compare.dimension.stations.label'),
      description: t('compare.dimension.stations.description'),
      primary: true,
      options: [...context.stations]
        .sort((left, right) => left.name.localeCompare(right.name, textLocale))
        .map((station) => {
          const turnoverScore = context.turnoverMap.get(station.id) ?? null;
          const availabilityHours = context.availabilityMap.get(station.id) ?? null;
          const hourly = context.hourlyByStation.get(station.id) ?? [];
          const bands = buildBands([hourly], Number(station.capacity) || 0, locale);

          return {
            id: station.id,
            label: `${station.name} (${station.id})`,
            href: localizeGrowthPublicPath(appRoutes.dashboardStation(station.id), locale),
            primaryLabel: t('compare.option.primaryTurnoverShort'),
            primaryValue: turnoverScore,
            primaryDisplay: `${formatDecimal(turnoverScore ?? 0, 1, locale)} ${units.total}`,
            secondaryLabel: t('compare.option.secondarySnapshot'),
            secondaryDisplay: `${station.bikesAvailable}/${station.capacity} ${locale === 'en' ? 'bikes' : 'bicis'}`,
            tertiaryLabel: t('compare.option.tertiaryOfflineHours'),
            tertiaryDisplay: `${formatDecimal(availabilityHours ?? 0, 1, locale)} h`,
            note: t('compare.option.noteLastSample', {
              date: formatRecordedAtSummary(station.recordedAt, locale),
            }),
            metrics: buildStationMetrics({
              station,
              turnoverScore,
              availabilityHours,
              bands,
              locale,
            }),
            bands,
            reliabilityScore: computeReliability([hourly]),
            lat: station.lat,
            lon: station.lon,
            kind: 'entity' as const,
          };
        }),
      defaultLeftId: context.topStation?.stationId ?? null,
      defaultRightId: context.secondStation?.stationId ?? null,
    }),
    buildInteractiveDimension({
      id: 'districts',
      label: t('compare.dimension.districts.label'),
      description: t('compare.dimension.districts.description'),
      primary: true,
      options: [
        ...(context.districtRows.length > 1 ? [buildCityAverageOption(context)] : []),
        ...[...context.districtRows]
          .sort((left, right) => left.name.localeCompare(right.name, textLocale))
          .map((district) => {
            const stationRowSets = (context.stationsByDistrict.get(district.slug) ?? []).map(
              (station) => context.hourlyByStation.get(station.id) ?? [],
            );
            const bands = buildBands(stationRowSets, Number(district.capacity) || 0, locale);

            return {
              id: district.slug,
              label: district.name,
              href: localizeGrowthPublicPath(appRoutes.districtDetail(district.slug), locale),
              primaryLabel: t('compare.option.primaryTurnover'),
              primaryValue: district.avgTurnover,
              primaryDisplay: `${formatDecimal(district.avgTurnover, 1, locale)} ${units.total}`,
              secondaryLabel: t('compare.option.secondaryStations'),
              secondaryDisplay: t('compare.option.stationsValue', {
                count: formatInteger(district.stationCount, locale),
              }),
              tertiaryLabel: t('compare.option.tertiaryBikes'),
              tertiaryDisplay: t('compare.option.bikesValue', {
                count: formatInteger(district.bikesAvailable, locale),
              }),
              note: t('compare.option.noteDistrictRisk', {
                value: formatDecimal(district.avgAvailabilityRisk, 1, locale),
              }),
              metrics: buildDistrictMetrics(district, locale),
              bands,
              reliabilityScore: computeReliability(stationRowSets),
              kind: 'entity' as const,
            };
          }),
      ],
      defaultLeftId: context.topDistrict?.slug ?? null,
      defaultRightId: context.bottomDistrict?.slug ?? null,
    }),
    buildInteractiveDimension({
      id: 'months',
      label: t('compare.dimension.months.label'),
      description: t('compare.dimension.months.description'),
      options: [...context.monthlySeries]
        .sort((left, right) => right.monthKey.localeCompare(left.monthKey, textLocale))
        .map((row) => ({
          id: row.monthKey,
          label: formatMonthLabel(row.monthKey, locale),
          href: localizeGrowthPublicPath(appRoutes.reportMonth(row.monthKey), locale),
          primaryLabel: t('compare.option.primaryMonthlyDemand'),
          primaryValue: Number(row.demandScore),
          primaryDisplay: `${formatInteger(Number(row.demandScore), locale)} ${units.total}`,
          secondaryLabel: t('compare.option.secondaryOccupancy'),
          secondaryDisplay: formatPercent(Number(row.avgOccupancy), locale),
          tertiaryLabel: t('compare.option.tertiaryActiveStations'),
          tertiaryDisplay: t('compare.option.stationsValue', {
            count: formatInteger(Number(row.activeStations), locale),
          }),
          note: t('compare.option.noteAggregatedSamples', {
            count: formatInteger(Number(row.sampleCount), locale),
          }),
        })),
      defaultLeftId: context.latestMonthlyRow?.monthKey ?? null,
      defaultRightId: context.previousMonthlyRow?.monthKey ?? null,
    }),
    buildInteractiveDimension({
      id: 'years',
      label: t('compare.dimension.years.label'),
      description: t('compare.dimension.years.description'),
      options: [...context.yearlyRows]
        .sort((left, right) => right.year.localeCompare(left.year, textLocale))
        .map((row) => ({
          id: row.year,
          label: row.year,
          href: localizeGrowthPublicPath(appRoutes.reports(), locale),
          primaryLabel: t('compare.option.primaryYearlyDemand'),
          primaryValue: row.demandScore,
          primaryDisplay: `${formatInteger(row.demandScore, locale)} ${units.total}`,
          secondaryLabel: t('compare.option.secondaryOccupancy'),
          secondaryDisplay: formatPercent(averageOrNull(row.occupancyValues), locale),
          tertiaryLabel: t('compare.option.tertiaryAvgActiveStations'),
          tertiaryDisplay: `${formatDecimal(averageOrNull(row.activeStations) ?? 0, 1, locale)} ${locale === 'en' ? 'stations' : 'estaciones'}`,
          note: t('compare.option.noteMonthsWithData', { count: row.activeStations.length }),
        })),
      defaultLeftId: context.latestYear?.year ?? null,
      defaultRightId: context.previousYear?.year ?? null,
    }),
    buildInteractiveDimension({
      id: 'hours',
      label: t('compare.dimension.hours.label'),
      description: t('compare.dimension.hours.description'),
      options: [...context.hourlyProfile]
        .sort((left, right) => Number(left.hour) - Number(right.hour))
        .map((row) => ({
          id: String(row.hour),
          label: `${row.hour}:00`,
          href: localizeGrowthPublicPath(appRoutes.dashboardView('research'), locale),
          primaryLabel: t('compare.option.primaryBikes'),
          primaryValue: Number(row.avgBikesAvailable),
          primaryDisplay: t('compare.metric.valueBikes', {
            value: formatDecimal(Number(row.avgBikesAvailable), 1, locale),
          }),
          secondaryLabel: t('compare.option.secondaryOccupancy'),
          secondaryDisplay: formatPercent(Number(row.avgOccupancy), locale),
          tertiaryLabel: t('compare.option.tertiarySamples'),
          tertiaryDisplay: t('compare.option.samplesValue', {
            count: formatInteger(Number(row.sampleCount), locale),
          }),
        })),
      defaultLeftId: context.peakHour ? String(context.peakHour.hour) : null,
      defaultRightId: context.quietHour ? String(context.quietHour.hour) : null,
    }),
    buildInteractiveDimension({
      id: 'periods',
      label: t('compare.dimension.periods.label'),
      description: t('compare.dimension.periods.description'),
      primary: true,
      options: periodScopes[0]?.options ?? periodOptions,
      defaultLeftId:
        periodScopes[0]?.defaultLeftId ??
        periodOptions.find((option) => option.id === 'last-7d')?.id ??
        null,
      defaultRightId:
        periodScopes[0]?.defaultRightId ??
        periodOptions.find((option) => option.id === 'previous-30d')?.id ??
        null,
      scopes: periodScopes,
    }),
  ].filter((dimension): dimension is InteractiveComparisonDimension => Boolean(dimension));

  return {
    defaultDimensionId: dimensions[0]?.id ?? null,
    dimensions,
    presets: buildComparisonPresets(context, dimensions),
  };
}

export function buildComparisonHubViewModel(
  input: ComparisonHubViewModelInput,
  locale?: Locale,
): {
  interactive: InteractiveComparisonData;
  sections: ComparisonSection[];
} {
  const resolvedLocale = locale ?? input.locale ?? DEFAULT_LOCALE;
  const context = deriveComparisonContext({ ...input, locale: resolvedLocale });
  const t = createCompareTranslator(resolvedLocale);

  return {
    interactive: buildInteractiveComparisonData(context),
    sections: [
      {
        id: 'current',
        title: t('compare.section.current.title'),
        description: t('compare.section.current.description'),
        cards: buildCurrentCards(context),
      },
      {
        id: 'historical',
        title: t('compare.section.historical.title'),
        description: t('compare.section.historical.description'),
        cards: buildHistoricalCards(context),
      },
      {
        id: 'changes',
        title: t('compare.section.changes.title'),
        description: t('compare.section.changes.description'),
        cards: buildChangeCards(context),
      },
    ],
  };
}
