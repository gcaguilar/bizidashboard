import { formatInteger, formatRatioDelta } from '@/lib/format';
import type {
  InsightCoverage,
  InsightMetricUnit,
  InsightType,
  InsightVariationKind,
} from './types';

/**
 * English copy helpers for the deterministic insight rules. Kept in a separate
 * module so the Spanish copy in `copy.ts` remains byte-identical while every
 * freshly generated candidate can carry its English equivalent in `copyEn`.
 */

const ENGLISH_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const ENGLISH_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

function parseDay(day: string): { year: string; monthIndex: number; day: string } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(day);
  if (!match) return null;
  return {
    year: match[1]!,
    monthIndex: Number(match[2]) - 1,
    day: match[3]!,
  };
}

export function formatInsightDayEn(day: string): string {
  const parsed = parseDay(day);
  if (!parsed) return day;
  const month = ENGLISH_MONTHS[parsed.monthIndex] ?? String(parsed.monthIndex + 1);
  return `${Number(parsed.day)} ${month} ${parsed.year}`;
}

export function formatInsightShortDayEn(day: string): string {
  const parsed = parseDay(day);
  if (!parsed) return day;
  const month = ENGLISH_MONTHS[parsed.monthIndex] ?? String(parsed.monthIndex + 1);
  return `${Number(parsed.day)} ${month.slice(0, 3)}`;
}

export function formatInsightDayLongEn(day: string): string {
  const parsed = parseDay(day);
  if (!parsed) return day;
  const date = new Date(`${day}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return day;
  const weekday = ENGLISH_WEEKDAYS[date.getUTCDay()] ?? '';
  const month = ENGLISH_MONTHS[parsed.monthIndex] ?? String(parsed.monthIndex + 1);
  return `${weekday} ${Number(parsed.day)} ${month} ${parsed.year}`.trim();
}

export function formatInsightMonthEn(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/u.exec(monthKey);
  if (!match) return monthKey;
  const monthIndex = Number(match[2]) - 1;
  const month = ENGLISH_MONTHS[monthIndex] ?? match[2]!;
  return `${month} ${match[1]}`;
}

export function formatInsightMetricValueEn(
  value: number | null | undefined,
  unit: InsightMetricUnit
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'No data';
  }

  switch (unit) {
    case 'ratio':
      return `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`;
    case 'minutes':
      return `${formatInteger(Math.round(value), 'en')} min`;
    case 'hour':
      return `${String(Math.round(value)).padStart(2, '0')}:00`;
    case 'count':
    case 'index':
    default:
      return formatInteger(Math.round(value), 'en');
  }
}

export function formatInsightVariationEn(input: {
  variation: number | null | undefined;
  variationKind: InsightVariationKind;
  unit?: InsightMetricUnit;
}): string {
  const { variation, variationKind } = input;
  if (variation === null || variation === undefined || !Number.isFinite(variation)) {
    return 'No comparable reference';
  }

  const sign = variation >= 0 ? '+' : '-';
  switch (variationKind) {
    case 'percentage_points':
      return `${sign}${formatInteger(Math.round(Math.abs(variation) * 100), 'en')} pp`;
    case 'absolute':
      if (input.unit === 'hour') {
        return `${sign}${formatInteger(Math.round(Math.abs(variation)), 'en')} h`;
      }
      if (input.unit === 'minutes') {
        return `${sign}${formatInteger(Math.round(Math.abs(variation)), 'en')} min`;
      }
      return `${sign}${formatInteger(Math.round(Math.abs(variation)), 'en')}`;
    case 'ratio':
    default:
      return formatRatioDelta(variation);
  }
}

export function describeInsightVariationEn(input: {
  variation: number | null | undefined;
  variationKind: InsightVariationKind;
  unit?: InsightMetricUnit;
}): string {
  const { variation, variationKind } = input;
  if (variation === null || variation === undefined || !Number.isFinite(variation)) {
    return 'without a comparable reference with sufficient coverage';
  }

  const direction = variation >= 0 ? 'above' : 'below';
  if (variationKind === 'percentage_points') {
    const points = formatInteger(Math.round(Math.abs(variation) * 100), 'en');
    return `${points} percentage points ${direction}`;
  }

  if (variationKind === 'absolute') {
    if (input.unit === 'hour') {
      const hours = Math.abs(Math.round(variation));
      return variation >= 0
        ? `${hours} ${hours === 1 ? 'hour' : 'hours'} later`
        : `${hours} ${hours === 1 ? 'hour' : 'hours'} earlier`;
    }
    return `${formatInsightVariationEn(input)} ${direction}`;
  }

  return `${formatInsightRatioMagnitudeEn(variation)} ${direction}`;
}

export function formatCoverageSummaryEn(coverage: InsightCoverage): string {
  if (coverage.expectedDays <= 0) {
    return 'No reference period with available days.';
  }
  const ratio = Math.min(
    1,
    Math.max(0, coverage.coveredDays / coverage.expectedDays)
  );
  return `${coverage.coveredDays} of ${coverage.expectedDays} days with data (${Math.round(
    ratio * 100
  )}%). ${coverage.sampleCount.toLocaleString('en-US')} aggregated samples.`;
}

export function formatInsightPercentEn(
  fraction: number | null | undefined,
  decimals = 0
): string {
  if (fraction === null || fraction === undefined || !Number.isFinite(fraction)) {
    return 'No data';
  }
  const formatter = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  });
  return `${formatter.format(fraction * 100)}%`;
}

export function formatInsightIndexValueEn(
  value: number | null | undefined,
  decimals = 1
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'No data';
  }
  const formatter = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: 0,
  });
  return formatter.format(value);
}

export function formatInsightRatioMagnitudeEn(
  variation: number | null | undefined
): string {
  if (variation === null || variation === undefined || !Number.isFinite(variation)) {
    return 'no comparable variation';
  }
  return `${Math.round(Math.abs(variation) * 100)}%`;
}

export const INSIGHT_METHODOLOGY_NOTES_EN: Record<InsightType, string> = {
  station_improvement:
    'Compares the station’s average activity per active day with the previous month, using only stations present and active in both periods. It does not imply that the station causes more trips.',
  station_decline:
    'Compares the station’s average activity per active day with the previous month, using only stations present and active in both periods. It does not attribute the decline to a specific cause.',
  district_improvement:
    'Aggregates the average activity per active day of the district’s active stations and compares it with the previous month. New, removed or inactive stations are left out.',
  activity_record:
    'Looks for the daily maximum of activity within the available historical window with samples. A record is relative to that window, not an absolute mark.',
  availability_record:
    'Uses the daily balance index (0-100, higher the closer occupancy is to 50%) and compares it with the available historical window with samples.',
  longest_empty:
    'Uses the critical streaks already aggregated for the month (no available bikes) and shows the maximum duration at an active station. It does not reconstruct causes or trips.',
  longest_full:
    'Uses the critical streaks already aggregated for the month (no free docks) and shows the maximum duration at an active station. It does not reconstruct causes or trips.',
  peak_hour_change:
    'Compares the hour with the highest average occupancy in the month’s aggregated hourly profile with the previous month. The hour difference is circular (0–23) and is only published if both peaks are clear and the profile changes noticeably in the two hours. It is a historical average, not a prediction.',
  unusual_day:
    'Compares each day with the median for the same weekday using a robust measure (median and MAD). An unusual day does not by itself identify a cause.',
  weekend_pattern:
    'Compares the median daily activity of weekdays and weekends, excluding holidays from the configured calendar. Days with missing samples are not counted as zero.',
  night_activity:
    'Estimates the share of aggregated net movement (estimated departures and arrivals) between 22:00 and 05:59. It requires all 24 local hourly slots with samples to avoid biasing the daytime/night split. These are not individually observed trips.',
  seasonal_change:
    'Compares the month’s average daily activity with the same month in previous years, normalising by days in the month. It only uses months with sufficient data.',
  year_comparison:
    'Compares the month’s average daily activity with the same month of the previous year, normalising by days for months of different length. It does not imply causality.',
  event_impact:
    'Flags unusual days that coincide with dates in the configured service calendar. Temporal coincidence does not show that the event caused the change.',
};

export function buildInsightMethodologyNoteEn(
  type: InsightType,
  extra?: string | null
): string {
  const base = INSIGHT_METHODOLOGY_NOTES_EN[type];
  const note = extra?.trim();
  return `${base}${note ? ` ${note}` : ''} Days are calendar days in the instance time zone and clock changes do not create or remove days from the period. Days without samples are excluded and figures are aggregated estimates, not official trips.`;
}

const EVENT_KIND_LABELS_EN: Record<string, string> = {
  Festivo: 'Public holiday',
  Evento: 'Event',
  Huelga: 'Strike',
  Obras: 'Works',
  'Meteo adversa': 'Severe weather',
  'Fiesta y festival': 'Festival',
  Deporte: 'Sport',
  Cultura: 'Culture',
  Educación: 'Education',
  Tradición: 'Tradition',
  Servicio: 'Service',
};

export function translateEventKindLabelEn(kindLabel: string): string {
  return EVENT_KIND_LABELS_EN[kindLabel] ?? kindLabel;
}

export function buildEventImpactWindowLabelEn(entry: {
  label: string;
  from: string;
  to: string;
}): string {
  const range =
    entry.to && entry.to !== entry.from
      ? `${formatInsightDayEn(entry.from)}–${formatInsightDayEn(entry.to)}`
      : formatInsightDayEn(entry.from);
  return `${entry.label} (${range})`;
}
