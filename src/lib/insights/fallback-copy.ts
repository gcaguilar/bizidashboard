import {
  buildInsightMethodologyNoteEn,
  describeInsightVariationEn,
  formatInsightDayEn,
  formatInsightDayLongEn,
  formatInsightIndexValueEn,
  formatInsightMetricValueEn,
  formatInsightMonthEn,
  formatInsightPercentEn,
  formatInsightRatioMagnitudeEn,
  formatInsightShortDayEn,
  formatInsightVariationEn,
} from './copy-en';
import type {
  Insight,
  InsightChart,
  InsightChartPoint,
  InsightCoverage,
  InsightMetricUnit,
  InsightRelatedEntity,
  InsightType,
  InsightVariationKind,
} from './types';

/**
 * Deterministic English fallback for archived insight snapshots generated
 * before bilingual `copyEn` fields existed. Every sentence is rebuilt from
 * structured fields (type, entity, value, baseline, variation, unit, period,
 * coverage, chart and related entities); untranslatable free-text data such
 * as station, district or event names is kept verbatim as data.
 */

const SPANISH_MONTHS: Record<string, number> = {
  enero: 0,
  febrero: 1,
  marzo: 2,
  abril: 3,
  mayo: 4,
  junio: 5,
  julio: 6,
  agosto: 7,
  septiembre: 8,
  setiembre: 8,
  octubre: 9,
  noviembre: 10,
  diciembre: 11,
};

function normalizeSpanish(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function monthKeyFromIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4})-(0[1-9]|1[0-2])/u.exec(value);
  return match ? `${match[1]}-${match[2]}` : null;
}

function dayKeyFromIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])/u.exec(value);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

function dateKeyToEnglish(day: string, month: string, year: string): string {
  return formatInsightDayEn(`${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`);
}

function formatIsoOrMonthEn(iso: string | null | undefined): string {
  const monthKey = monthKeyFromIso(iso);
  if (monthKey) return formatInsightMonthEn(monthKey);
  const dayKey = dayKeyFromIso(iso);
  if (dayKey) return formatInsightDayEn(dayKey);
  return 'the reference period';
}

function translateMonthLabelEn(label: string): string | null {
  const match = /^([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)\s+de\s+(\d{4})$/u.exec(label.trim());
  if (!match) return null;
  const monthIndex = SPANISH_MONTHS[normalizeSpanish(match[1]!)];
  if (monthIndex === undefined) return null;
  return formatInsightMonthEn(`${match[2]}-${String(monthIndex + 1).padStart(2, '0')}`);
}

function variationText(
  variation: number | null,
  variationKind: InsightVariationKind,
  unit: InsightMetricUnit
): string {
  return formatInsightVariationEn({ variation, variationKind, unit });
}

function percentMagnitude(variation: number | null): string {
  return formatInsightRatioMagnitudeEn(variation);
}

function indexValue(value: number | null | undefined): string {
  return formatInsightIndexValueEn(value);
}

function slugDay(slug: string, prefix: string): string | null {
  const match = new RegExp(`^${prefix}-(\\d{4}-\\d{2}-\\d{2})`, 'u').exec(slug);
  return match ? match[1]! : null;
}

export function localizeInsightCoverageLabel(
  coverage: Pick<
    InsightCoverage,
    'label' | 'labelEn' | 'coveredDays' | 'expectedDays' | 'isComplete'
  >
): string {
  if (typeof coverage.labelEn === 'string' && coverage.labelEn.trim()) {
    return coverage.labelEn;
  }
  const normalized = normalizeSpanish(coverage.label ?? '');
  switch (normalized) {
    case 'periodo completo':
      return 'complete period';
    case 'periodo casi completo':
      return 'almost complete period';
    case 'periodo parcial':
      return 'partial period';
    case 'periodo incompleto':
      return 'incomplete period';
    case 'mes en curso':
      return 'month in progress';
    default:
      break;
  }
  if (coverage.isComplete) return 'complete period';
  if (
    coverage.expectedDays > 0 &&
    coverage.coveredDays >= coverage.expectedDays * 0.9
  ) {
    return 'almost complete period';
  }
  return 'partial period';
}

type InsightWindowSource = {
  windowLabel: string | null;
  type?: InsightType;
  comparisonStart?: string | null;
  comparisonEnd?: string | null;
  periodEnd?: string;
  chart?: Insight['chart'];
};

function translateRecordWindowLabel(raw: string): string | null {
  const match =
    /^Ventana de (\d+) días: (\d{2})\/(\d{2})\/(\d{4}) a (\d{2})\/(\d{2})\/(\d{4}) \((\d+) días con datos\)\.?$/u.exec(
      raw.trim()
    );
  if (!match) return null;
  const [
    ,
    windowDays,
    startDay,
    startMonth,
    startYear,
    endDay,
    endMonth,
    endYear,
    dataDays,
  ] = match;
  const start = dateKeyToEnglish(startDay!, startMonth!, startYear!);
  const end = dateKeyToEnglish(endDay!, endMonth!, endYear!);
  return `Window of ${windowDays} days: ${start} to ${end} (${dataDays} days with data).`;
}

function translateSeasonalWindowLabel(raw: string): string | null {
  const match =
    /^Mismo mes en (.+?) \((\d+) (año|años) con datos suficientes\)\.?$/u.exec(
      raw.trim()
    );
  if (!match) return null;
  const count = Number(match[2]);
  const unit = count === 1 ? 'year' : 'years';
  return `Same month in ${match[1]} (${count} ${unit} with sufficient data).`;
}

function translateYearWindowLabel(raw: string): string | null {
  const match = /^Mismo mes del año anterior \((.+)\)\.?$/u.exec(raw.trim());
  if (!match) return null;
  const monthEn = translateMonthLabelEn(match[1]!) ?? match[1]!.trim();
  return `Same month of the previous year (${monthEn})`;
}

type ParsedEventWindow = {
  label: string;
  from: string;
  to: string;
  rangeEn: string;
};

function parseEventWindowLabel(raw: string): ParsedEventWindow | null {
  const match =
    /^(.*) \((\d{2})\/(\d{2})\/(\d{4})(?:[–-](\d{2})\/(\d{2})\/(\d{4}))?\)$/u.exec(
      raw.trim()
    );
  if (!match) return null;
  const label = match[1]?.trim() ?? '';
  if (!label) return null;
  const fromKey = `${match[4]}-${match[3]}-${match[2]}`;
  const toKey = match[7]
    ? `${match[7]}-${match[6]}-${match[5]}`
    : fromKey;
  const start = formatInsightDayEn(fromKey);
  const end = formatInsightDayEn(toKey);
  const rangeEn = match[7] ? `${start}–${end}` : start;
  return { label, from: fromKey, to: toKey, rangeEn };
}

export function localizeInsightWindowLabelEn(
  source: InsightWindowSource
): string | null {
  const raw = source.windowLabel;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const translateAnyKnown = (): string | null =>
    translateRecordWindowLabel(trimmed) ??
    translateSeasonalWindowLabel(trimmed) ??
    translateYearWindowLabel(trimmed) ??
    (() => {
      const event = parseEventWindowLabel(trimmed);
      return event ? `${event.label} (${event.rangeEn})` : null;
    })();

  const known = translateAnyKnown();
  if (known) return known;

  if (source.type === 'year_comparison') {
    const previousMonth = monthKeyFromIso(source.comparisonStart);
    if (previousMonth) {
      return `Same month of the previous year (${formatInsightMonthEn(previousMonth)})`;
    }
  }

  if (source.type === 'seasonal_change') {
    const years = (source.chart?.points ?? [])
      .map((point) => {
        const monthLabel = translateMonthLabelEn(point.label);
        return monthLabel ? monthLabel.slice(-4) : null;
      })
      .filter((year): year is string => Boolean(year));
    const uniqueYears = Array.from(new Set(years));
    if (uniqueYears.length > 0) {
      return `Same month in ${uniqueYears.join(', ')} (${uniqueYears.length} ${
        uniqueYears.length === 1 ? 'year' : 'years'
      } with sufficient data).`;
    }
    return 'Same month in previous years with sufficient data.';
  }

  if (source.type === 'activity_record' || source.type === 'availability_record') {
    const endDay = dayKeyFromIso(source.periodEnd);
    if (endDay) {
      return `Historical window ending ${formatInsightDayEn(endDay)}.`;
    }
    return 'Historical window with available data.';
  }

  if (source.type === 'event_impact') {
    return trimmed;
  }

  return 'Historical window with available data.';
}

const CHART_TITLE_TRANSLATIONS_EN: Record<string, string> = {
  'Actividad media por día activo': 'Average activity per active day',
  'Actividad media por día-estación activo': 'Average activity per active station-day',
  'Índice de actividad diario del mes': 'Daily activity index for the month',
  'Índice de equilibrio diario (0-100)': 'Daily balance index (0-100)',
  'Rachas más largas sin bicis': 'Longest streaks without bikes',
  'Rachas más largas sin huecos': 'Longest streaks without free docks',
  'Ocupación media por hora': 'Average occupancy by hour',
  'Mediana de actividad diaria': 'Median daily activity',
  'Movimiento neto estimado por hora (salidas + llegadas)':
    'Estimated net movement per hour (departures + arrivals)',
  'Actividad media diaria por año': 'Average daily activity by year',
  'Actividad media diaria interanual': 'Year-on-year average daily activity',
};

const CHART_POINT_TRANSLATIONS_EN: Record<string, string> = {
  Laborables: 'Weekdays',
  'Fin de semana': 'Weekends',
  'Periodo actual': 'Current period',
  Referencia: 'Reference',
};

function defaultChartTitleEn(type: InsightType | undefined): string {
  switch (type) {
    case 'station_improvement':
    case 'station_decline':
      return 'Average activity per active day';
    case 'district_improvement':
      return 'Average activity per active station-day';
    case 'activity_record':
    case 'unusual_day':
      return 'Daily activity index for the month';
    case 'availability_record':
      return 'Daily balance index (0-100)';
    case 'longest_empty':
      return 'Longest streaks without bikes';
    case 'longest_full':
      return 'Longest streaks without free docks';
    case 'peak_hour_change':
      return 'Average occupancy by hour';
    case 'weekend_pattern':
      return 'Median daily activity';
    case 'night_activity':
      return 'Estimated net movement per hour (departures + arrivals)';
    case 'seasonal_change':
      return 'Average daily activity by year';
    case 'year_comparison':
      return 'Year-on-year average daily activity';
    case 'event_impact':
      return 'Supporting chart';
    default:
      return 'Chart';
  }
}

function localizeChartPointLabelEn(point: InsightChartPoint): string {
  if (typeof point.labelEn === 'string' && point.labelEn.trim()) {
    return point.labelEn;
  }
  const label = point.label ?? '';
  const trimmed = label.trim();
  const monthLabel = translateMonthLabelEn(trimmed);
  if (monthLabel) return monthLabel;
  const mapped = CHART_POINT_TRANSLATIONS_EN[trimmed];
  if (mapped) return mapped;
  const fullDay = /^(\d{2})\/(\d{2})\/(\d{4})$/u.exec(trimmed);
  if (fullDay) {
    return formatInsightDayEn(
      `${fullDay[3]}-${fullDay[2]}-${fullDay[1]}`
    );
  }
  const shortDay = /^(\d{2})\/(\d{2})$/u.exec(trimmed);
  if (shortDay) {
    const year = new Date().getUTCFullYear();
    return formatInsightShortDayEn(
      `${year}-${shortDay[2]}-${shortDay[1]}`
    );
  }
  // Station names, clock labels and other proper data stay verbatim.
  return label;
}

export function localizeInsightChartFallback(
  insight: Pick<Insight, 'chart'> & Partial<Pick<Insight, 'type' | 'metric'>>
): InsightChart | null {
  const chart = insight.chart;
  if (!chart) return null;
  const knownTitle = CHART_TITLE_TRANSLATIONS_EN[chart.title?.trim() ?? ''];
  const title =
    (typeof chart.titleEn === 'string' && chart.titleEn.trim()
      ? chart.titleEn
      : null) ??
    knownTitle ??
    defaultChartTitleEn(insight.type);
  return {
    ...chart,
    title,
    points: chart.points.map((point) => ({
      ...point,
      label: localizeChartPointLabelEn(point),
    })),
  };
}

export function localizeInsightRelatedLabelFallback(
  related: InsightRelatedEntity
): string {
  if (typeof related.labelEn === 'string' && related.labelEn.trim()) {
    return related.labelEn;
  }
  if (
    related.kind === 'report' &&
    /^\d{4}-(0[1-9]|1[0-2])$/u.test(related.id)
  ) {
    return `Monthly report for ${formatInsightMonthEn(related.id)}`;
  }
  return related.label;
}

function defaultPeriodRangeEn(insight: Pick<Insight, 'periodStart' | 'periodEnd'>): string {
  const startKey = dayKeyFromIso(insight.periodStart);
  const endKey = dayKeyFromIso(insight.periodEnd);
  if (!startKey || !endKey) return 'the analysed period';
  const start = formatInsightDayEn(startKey);
  const end = formatInsightDayEn(endKey);
  return start === end ? start : `${start} to ${end}`;
}

function buildStationCopyEn(insight: Insight): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
} {
  const name = insight.entityName || insight.entityId;
  const variation = insight.variation;
  const targetMonth = formatIsoOrMonthEn(insight.periodStart);
  const referenceMonth = formatIsoOrMonthEn(insight.comparisonStart);
  const direction =
    insight.type === 'station_decline' || (variation !== null && variation < 0)
      ? 'loses'
      : 'gains';
  const percent = percentMagnitude(variation);
  const variationLabel = variationText(
    variation,
    insight.variationKind,
    insight.unit
  );
  return {
    title: `${name} ${direction} ${percent} in daily activity compared with ${referenceMonth}`,
    summary: `Average activity per active day at ${name} moved from ${indexValue(
      insight.baselineValue
    )} to ${indexValue(insight.value)} between ${referenceMonth} and ${targetMonth} (${variationLabel}). The comparison uses ${formatInsightIndexValueEn(
      insight.coverage.coveredDays,
      0
    )} covered days and ${insight.coverage.sampleCount.toLocaleString(
      'en-US'
    )} aggregated samples.`,
    interpretation: `The change is ${percent} in average daily activity. This is a descriptive reading of the station’s aggregates; it does not attribute the rise or fall to a specific event.`,
    methodology: buildInsightMethodologyNoteEn(
      insight.type,
      `Average activity per active day is compared for ${targetMonth} and ${referenceMonth} using ${formatInsightIndexValueEn(
        insight.coverage.coveredDays,
        0
      )} covered days with data.`
    ),
  };
}

function buildDistrictCopyEn(insight: Insight): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
} {
  const name = insight.entityName || insight.entityId;
  const targetMonth = formatIsoOrMonthEn(insight.periodStart);
  const referenceMonth = formatIsoOrMonthEn(insight.comparisonStart);
  const percent = percentMagnitude(insight.variation);
  const variationLabel = variationText(
    insight.variation,
    insight.variationKind,
    insight.unit
  );
  return {
    title: `The ${name} district gains ${percent} in daily activity compared with ${referenceMonth}`,
    summary: `In ${name}, the comparable active stations aggregated for the district moved from ${indexValue(
      insight.baselineValue
    )} to ${indexValue(insight.value)} average activity per active station-day (${variationLabel}). The comparison excludes new, removed or low-activity stations.`,
    interpretation: `The district gains ${percent} in average activity per active day. The figure summarises the district’s comparable active stations and does not on its own identify causes or specific changes in trip demand.`,
    methodology: buildInsightMethodologyNoteEn(
      'district_improvement',
      `Active stations present in both months are aggregated for ${targetMonth} and ${referenceMonth} using ${formatInsightIndexValueEn(
        insight.coverage.coveredDays,
        0
      )} covered days with data.`
    ),
  };
}

function buildActivityRecordCopyEn(insight: Insight): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
} {
  const day = slugDay(insight.slug, 'activity-record');
  const dayLabel = day ? formatInsightDayLongEn(day) : 'the peak day';
  const windowLabel = localizeInsightWindowLabelEn({
    ...insight,
    type: insight.type,
  });
  const windowSentence = windowLabel ? ` ${windowLabel}` : '';
  return {
    title: day
      ? `Activity record: ${dayLabel} was the busiest day of the window`
      : 'Activity record: the busiest day of the window',
    summary: `${day ? `On ${dayLabel}` : 'On the peak day'}, the activity index was ${indexValue(
      insight.value
    )}, against the previous maximum of ${indexValue(
      insight.baselineValue
    )} (${variationText(
      insight.variation,
      insight.variationKind,
      insight.unit
    )}).${windowSentence}`,
    interpretation: `The day is ${percentMagnitude(
      insight.variation
    )} above the best previous record in the analysed window. The comparison is limited to days with available samples and does not on its own identify the cause of the peak.`,
    methodology: buildInsightMethodologyNoteEn(
      'activity_record',
      windowLabel ?? undefined
    ),
  };
}

function buildAvailabilityRecordCopyEn(insight: Insight): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
} {
  const day = slugDay(insight.slug, 'availability-record');
  const dayLabel = day ? formatInsightDayLongEn(day) : 'the peak day';
  const windowLabel = localizeInsightWindowLabelEn({
    ...insight,
    type: insight.type,
  });
  const windowSentence = windowLabel ? ` ${windowLabel}` : '';
  const difference =
    insight.variation !== null && Number.isFinite(insight.variation)
      ? ` (+${formatInsightIndexValueEn(insight.variation)} index points)`
      : '';
  return {
    title: day
      ? `Best availability balance: ${dayLabel} leads the analysed window`
      : 'Best availability balance: leading day of the analysed window',
    summary: `${day ? `On ${dayLabel}` : 'On the peak day'}, the balance index reached ${indexValue(
      insight.value
    )} out of 100, against the previous maximum of ${indexValue(
      insight.baselineValue
    )}${difference}.${windowSentence}`,
    interpretation:
      'The balance index summarises how close average daily occupancy is to 50% (neither empty nor full). A higher value indicates a more balanced distribution on that day, not that every station had bikes and free docks at all times.',
    methodology: buildInsightMethodologyNoteEn(
      'availability_record',
      windowLabel ?? undefined
    ),
  };
}

function buildEpisodeCopyEn(
  insight: Insight,
  kind: 'empty' | 'full'
): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
} {
  const name = insight.entityName || insight.entityId;
  const targetMonth = formatIsoOrMonthEn(insight.periodStart);
  const minutes = formatInsightMetricValueEn(insight.value, 'minutes');
  const baseline =
    insight.baselineValue === null
      ? null
      : formatInsightMetricValueEn(insight.baselineValue, 'minutes');
  const missing =
    kind === 'empty' ? 'without available bikes' : 'without free docks';
  const missingDock =
    kind === 'empty' ? 'without bikes' : 'without free docks';
  return {
    title: `${name} went ${minutes} in a row ${missing}`,
    summary: `The longest streak recorded at ${name} during ${targetMonth} was ${minutes} ${missing}.${
      baseline
        ? ` The median for active stations with notable streaks is ${baseline}.`
        : ''
    }`,
    interpretation: `The station accumulated a continuous streak of ${minutes} ${missingDock}. Duration is calculated from the aggregated timestamps of critical episodes; it does not on its own indicate the cause or whether alternative stations were nearby.`,
    methodology: buildInsightMethodologyNoteEn(
      insight.type,
      `Only streaks at active stations in ${targetMonth} are included.`
    ),
  };
}

function buildPeakHourCopyEn(insight: Insight): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
} {
  const targetMonth = formatIsoOrMonthEn(insight.periodStart);
  const referenceMonth = formatIsoOrMonthEn(insight.comparisonStart);
  const currentHour = formatInsightMetricValueEn(insight.value, 'hour');
  const referenceHour = formatInsightMetricValueEn(
    insight.baselineValue,
    'hour'
  );
  const difference =
    insight.variation !== null && Number.isFinite(insight.variation)
      ? Math.abs(Math.round(insight.variation))
      : 0;
  const later = (insight.variation ?? 0) > 0;
  const duration = `${difference} ${difference === 1 ? 'hour' : 'hours'}`;
  const hasHourShift =
    insight.variation !== null &&
    Number.isFinite(insight.variation) &&
    difference > 0;
  return {
    title: hasHourShift
      ? `The peak occupancy hour moves ${duration} ${
          later ? 'later' : 'earlier'
        }: from ${referenceHour} to ${currentHour}`
      : `Peak occupancy hour: from ${referenceHour} to ${currentHour}`,
    summary: `In ${targetMonth} the highest average occupancy is at ${currentHour}, compared with ${referenceHour} in ${referenceMonth}. The calculation uses the network’s aggregated hourly profile.`,
    interpretation: hasHourShift
      ? `The highest average occupancy slot ${
          later ? 'moves later' : 'moves earlier'
        } compared with the previous month. This is a change in the aggregated profile and cannot be attributed to a specific cause.`
      : 'The highest average occupancy hour differs from the previous month. This is a change in the aggregated profile and cannot be attributed to a specific cause.',
    methodology: buildInsightMethodologyNoteEn(
      'peak_hour_change',
      `Hourly profiles for ${targetMonth} and ${referenceMonth} are compared. The hour difference is circular (0–23).`
    ),
  };
}

function buildUnusualDayCopyEn(insight: Insight): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
} {
  const day = slugDay(insight.slug, 'unusual-day');
  const dayLabel = day ? formatInsightDayLongEn(day) : 'an unusual day';
  const percent = percentMagnitude(insight.variation);
  const direction = (insight.variation ?? 0) >= 0 ? 'above' : 'below';
  return {
    title: `Usage on ${dayLabel} was ${percent} ${direction} usual`,
    summary: `The activity index on ${dayLabel} was ${indexValue(
      insight.value
    )}, against a median of ${indexValue(
      insight.baselineValue
    )} for the same weekday (${variationText(
      insight.variation,
      insight.variationKind,
      insight.unit
    )}). The comparison uses days with samples in the month.`,
    interpretation: `The day deviates from the median for its weekday by ${percent}. This is a statistical signal of unusualness; it does not on its own identify the cause of the change.`,
    methodology: buildInsightMethodologyNoteEn('unusual_day'),
  };
}

function buildWeekendCopyEn(insight: Insight): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
} {
  const percent = percentMagnitude(insight.variation);
  const more = (insight.variation ?? 0) > 0 ? 'more' : 'less';
  return {
    title: `Weekends have ${percent} ${more} daily activity than weekdays`,
    summary: `The median daily activity at weekends is ${indexValue(
      insight.value
    )}, against ${indexValue(
      insight.baselineValue
    )} on weekdays (${variationText(
      insight.variation,
      insight.variationKind,
      insight.unit
    )}). The comparison uses the daily median, not weekly totals, and ${defaultPeriodRangeEn(
      insight
    )}.`,
    interpretation: `The pattern shows ${percent} ${more} daily activity at weekends. The median reduces the effect of extreme days; the result describes the observed pattern and does not establish a cause.`,
    methodology: buildInsightMethodologyNoteEn(
      'weekend_pattern',
      `Daily medians are compared between weekdays and weekends for ${formatIsoOrMonthEn(
        insight.periodStart
      )}.`
    ),
  };
}

function buildNightActivityCopyEn(insight: Insight): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
} {
  const share = formatInsightPercentEn(insight.value);
  const variation = insight.variation;
  const hasVariation =
    variation !== null &&
    Number.isFinite(variation) &&
    Math.abs(variation) >= 0.01;
  const variationTextLabel =
    variation !== null && Number.isFinite(variation)
      ? ` (${formatInsightVariationEn({
          variation,
          variationKind: 'percentage_points',
        })} compared with the previous month)`
      : '';
  const title = hasVariation
    ? `Night activity accounts for ${share} of estimated movement (${describeInsightVariationEn(
        {
          variation,
          variationKind: 'percentage_points',
        }
      )} the previous month)`
    : `Night activity accounts for ${share} of the network’s estimated movement`;
  return {
    title,
    summary: `Between 22:00 and 05:59, ${share} of the network’s estimated net movement is concentrated${variationTextLabel}. Hours without samples are excluded.`,
    interpretation:
      'Night activity is a share of estimated movement derived from aggregated bike and dock changes; it does not represent individually observed trips. A change in percentage points does not on its own identify a cause.',
    methodology: buildInsightMethodologyNoteEn('night_activity'),
  };
}

function seasonalYearsFromInsight(insight: Insight): string[] {
  const targetMonthKey = monthKeyFromIso(insight.periodStart);
  const targetMonthLabel = targetMonthKey
    ? formatInsightMonthEn(targetMonthKey)
    : null;
  const fromChart = (insight.chart?.points ?? [])
    .map((point) => {
      const month = translateMonthLabelEn(point.label);
      if (!month || month === targetMonthLabel) return null;
      return month.slice(-4);
    })
    .filter((year): year is string => Boolean(year));
  return Array.from(new Set(fromChart));
}

function buildSeasonalCopyEn(insight: Insight): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
} {
  const targetMonth = formatIsoOrMonthEn(insight.periodStart);
  const percent = percentMagnitude(insight.variation);
  const direction = (insight.variation ?? 0) >= 0 ? 'above' : 'below';
  const years = seasonalYearsFromInsight(insight);
  const yearText =
    years.length > 0 ? years.join(', ') : 'previous years with sufficient data';
  const windowLabel = localizeInsightWindowLabelEn({
    ...insight,
    type: insight.type,
  });
  return {
    title: `Daily activity in ${targetMonth} is ${percent} ${direction} the historical average for the same month`,
    summary: `Average daily activity in ${targetMonth} is ${indexValue(
      insight.value
    )}, against an average of ${indexValue(
      insight.baselineValue
    )} in the same month in ${yearText} (${variationText(
      insight.variation,
      insight.variationKind,
      insight.unit
    )}). Months are normalised by days with samples.`,
    interpretation: `The seasonal difference is ${percent}. The comparison uses the average of previous years with sufficient data; the variation may reflect changes in use, weather or calendar and does not demonstrate a single cause.`,
    methodology: buildInsightMethodologyNoteEn(
      'seasonal_change',
      windowLabel ?? undefined
    ),
  };
}

function buildYearComparisonCopyEn(insight: Insight): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
} {
  const targetMonth = formatIsoOrMonthEn(insight.periodStart);
  const previousMonthKey = monthKeyFromIso(insight.comparisonStart);
  const previousLabel = previousMonthKey
    ? formatInsightMonthEn(previousMonthKey)
    : 'the previous year';
  const percent = percentMagnitude(insight.variation);
  const direction = (insight.variation ?? 0) >= 0 ? 'higher' : 'lower';
  return {
    title: `Daily activity in ${targetMonth} is ${percent} ${direction} than in ${previousLabel}`,
    summary: `Average daily activity in ${targetMonth} is ${indexValue(
      insight.value
    )}, against ${indexValue(
      insight.baselineValue
    )} in ${previousLabel} (${variationText(
      insight.variation,
      insight.variationKind,
      insight.unit
    )}). The comparison is normalised by days with samples so that months of different length are not mixed.`,
    interpretation: `The year-on-year difference is ${percent}. The calculation adjusts for month length and excludes days without samples; the variation may be due to multiple factors and does not prove a specific cause.`,
    methodology: buildInsightMethodologyNoteEn(
      'year_comparison',
      `Comparison mode: equivalent periods normalised by days with samples.`
    ),
  };
}

function buildEventImpactCopyEn(insight: Insight): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
} {
  const day = slugDay(insight.slug, 'event-impact');
  const dayLabel = day ? formatInsightDayLongEn(day) : 'an unusual day';
  const percent = percentMagnitude(insight.variation);
  const direction = (insight.variation ?? 0) >= 0 ? 'above' : 'below';
  const parsedEvent =
    typeof insight.windowLabel === 'string'
      ? parseEventWindowLabel(insight.windowLabel)
      : null;
  const eventLabel = parsedEvent?.label ?? null;
  const windowLabel = localizeInsightWindowLabelEn({
    ...insight,
    type: insight.type,
  });
  const eventExtra = parsedEvent
    ? `Calendar entry: ${parsedEvent.label} (${parsedEvent.rangeEn}).`
    : eventLabel
      ? `Calendar entry: ${eventLabel}.`
      : windowLabel
        ? `Calendar entry: ${windowLabel}.`
        : 'Calendar entry from the configured calendar.';
  return {
    title: `Usage on ${dayLabel} was ${percent} ${direction} usual${
      eventLabel ? `, coinciding with ${eventLabel}` : ''
    }`,
    summary: `The activity index on ${dayLabel} was ${indexValue(
      insight.value
    )}, against a median of ${indexValue(
      insight.baselineValue
    )} for the same weekday (${variationText(
      insight.variation,
      insight.variationKind,
      insight.unit
    )}).${
      eventLabel
        ? ` The date coincides with “${eventLabel}” from the calendar.`
        : ''
    }`,
    interpretation:
      'The overlap is temporal: the day is unusual compared with its weekday and coincides with a calendar date, but the data does not show that the event caused the change.',
    methodology: buildInsightMethodologyNoteEn('event_impact', eventExtra),
  };
}

export type InsightFallbackCopyEn = {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
};

export function buildInsightFallbackCopyEn(
  insight: Insight
): InsightFallbackCopyEn {
  switch (insight.type) {
    case 'station_improvement':
    case 'station_decline':
      return buildStationCopyEn(insight);
    case 'district_improvement':
      return buildDistrictCopyEn(insight);
    case 'activity_record':
      return buildActivityRecordCopyEn(insight);
    case 'availability_record':
      return buildAvailabilityRecordCopyEn(insight);
    case 'longest_empty':
      return buildEpisodeCopyEn(insight, 'empty');
    case 'longest_full':
      return buildEpisodeCopyEn(insight, 'full');
    case 'peak_hour_change':
      return buildPeakHourCopyEn(insight);
    case 'unusual_day':
      return buildUnusualDayCopyEn(insight);
    case 'weekend_pattern':
      return buildWeekendCopyEn(insight);
    case 'night_activity':
      return buildNightActivityCopyEn(insight);
    case 'seasonal_change':
      return buildSeasonalCopyEn(insight);
    case 'year_comparison':
      return buildYearComparisonCopyEn(insight);
    case 'event_impact':
      return buildEventImpactCopyEn(insight);
    default:
      return {
        title: 'Discovery',
        summary: `Insight for ${insight.entityName || insight.entityId}.`,
        interpretation:
          'This discovery describes a statistical pattern in the aggregated data and does not by itself establish a cause.',
        methodology: buildInsightMethodologyNoteEn(
          insight.type as InsightType
        ),
      };
  }
}

export function localizeInsightFallbackEn(insight: Insight): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
  coverageLabel: string;
  windowLabel: string | null;
  chart: InsightChart | null;
} {
  const copy = buildInsightFallbackCopyEn(insight);
  return {
    ...copy,
    coverageLabel: localizeInsightCoverageLabel(insight.coverage),
    windowLabel: localizeInsightWindowLabelEn(insight),
    chart: localizeInsightChartFallback(insight),
  };
}
