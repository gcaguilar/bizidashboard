import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  INSIGHT_TYPE_DESCRIPTIONS,
  INSIGHT_TYPE_LABELS,
} from '@/lib/insights/copy';
import {
  buildInsightFallbackCopyEn,
  localizeInsightCoverageLabel,
} from '@/lib/insights/fallback-copy';
import type { Insight, InsightType } from '@/lib/insights/types';

const INSIGHT_TYPE_LABELS_EN: Record<InsightType, string> = {
  station_improvement: 'Station improvement',
  station_decline: 'Station decline',
  district_improvement: 'District improvement',
  activity_record: 'Activity record',
  availability_record: 'Availability record',
  longest_empty: 'Longest time without bikes',
  longest_full: 'Longest time without free docks',
  peak_hour_change: 'Peak hour change',
  unusual_day: 'Unusual day',
  weekend_pattern: 'Weekend pattern',
  night_activity: 'Night activity',
  seasonal_change: 'Seasonal change',
  year_comparison: 'Year-on-year comparison',
  event_impact: 'Event overlap',
};

const INSIGHT_TYPE_DESCRIPTIONS_EN: Record<InsightType, string> = {
  station_improvement:
    'Stations gaining activity compared with an equivalent period.',
  station_decline:
    'Stations losing activity compared with an equivalent period.',
  district_improvement:
    'Districts with a comparable change in activity over time.',
  activity_record:
    'Daily activity highs within the available historical window.',
  availability_record:
    'Days with the best availability balance in the historical window.',
  longest_empty:
    'Longest streaks without available bikes at a station.',
  longest_full:
    'Longest streaks without free docks at a station.',
  peak_hour_change:
    'Shifts in the network’s busiest occupancy hour.',
  unusual_day:
    'Days with unusual usage compared with equivalent days.',
  weekend_pattern:
    'Difference in activity between weekdays and weekends.',
  night_activity:
    'Share of night activity in total movements.',
  seasonal_change:
    'Comparison with the historical average for the same month.',
  year_comparison:
    'Comparison with the same month of the previous year.',
  event_impact:
    'Unusual-use days that coincide with a calendar date.',
};

export function getInsightTypeLabel(
  locale: Locale,
  type: InsightType
): string {
  if (locale === DEFAULT_LOCALE) {
    return INSIGHT_TYPE_LABELS[type];
  }
  return INSIGHT_TYPE_LABELS_EN[type] ?? INSIGHT_TYPE_LABELS[type];
}

export function getInsightTypeDescription(
  locale: Locale,
  type: InsightType
): string {
  if (locale === DEFAULT_LOCALE) {
    return INSIGHT_TYPE_DESCRIPTIONS[type];
  }
  return INSIGHT_TYPE_DESCRIPTIONS_EN[type] ?? INSIGHT_TYPE_DESCRIPTIONS[type];
}

/**
 * Localized public copy of an insight. Spanish returns the stored fields
 * untouched. English prefers the bilingual fields generated with the
 * catalogue; snapshots archived before those fields existed are rebuilt
 * deterministically from their structured fields instead of leaking Spanish.
 */
export function localizeInsight(
  insight: Insight,
  locale: Locale
): {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
  coverageLabel: string;
  typeLabel: string;
  typeDescription: string;
} {
  const typeLabel = getInsightTypeLabel(locale, insight.type);
  const typeDescription = getInsightTypeDescription(locale, insight.type);
  if (locale === DEFAULT_LOCALE) {
    return {
      title: insight.title,
      summary: insight.summary,
      interpretation: insight.interpretation,
      methodology: insight.methodology,
      coverageLabel: insight.coverage.label,
      typeLabel,
      typeDescription,
    };
  }
  const copy = insight.copyEn;
  const fallback = buildInsightFallbackCopyEn(insight);
  return {
    title: copy?.title?.trim() ? copy.title : fallback.title,
    summary: copy?.summary?.trim() ? copy.summary : fallback.summary,
    interpretation: copy?.interpretation?.trim()
      ? copy.interpretation
      : fallback.interpretation,
    methodology: copy?.methodology?.trim()
      ? copy.methodology
      : fallback.methodology,
    coverageLabel: localizeInsightCoverageLabel(insight.coverage),
    typeLabel,
    typeDescription,
  };
}
