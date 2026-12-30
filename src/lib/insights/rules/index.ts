import type { InsightCandidate, InsightType } from '../types';
import type { InsightsRuleContext } from './context';
import { districtImprovementRule } from './district-improvement';
import { longestEmptyRule, longestFullRule } from './episodes';
import { eventImpactRule } from './event-impact';
import { nightActivityRule } from './night-activity';
import { peakHourChangeRule } from './peak-hour-change';
import { activityRecordRule, availabilityRecordRule } from './records';
import { seasonalChangeRule } from './seasonal-change';
import { stationDeclineRule, stationImprovementRule } from './station-movement';
import { unusualDayRule } from './unusual-day';
import { weekendPatternRule } from './weekend-pattern';
import { yearComparisonRule } from './year-comparison';

export type InsightRule = (context: InsightsRuleContext) => InsightCandidate[];

/** Orden estable de tipos para desempates y presentación del catálogo. */
export const INSIGHT_TYPE_PRIORITY: readonly InsightType[] = [
  'station_improvement',
  'station_decline',
  'district_improvement',
  'activity_record',
  'availability_record',
  'longest_empty',
  'longest_full',
  'peak_hour_change',
  'unusual_day',
  'weekend_pattern',
  'night_activity',
  'seasonal_change',
  'year_comparison',
  'event_impact',
];

export const INSIGHT_RULES: Record<InsightType, InsightRule> = {
  station_improvement: stationImprovementRule,
  station_decline: stationDeclineRule,
  district_improvement: districtImprovementRule,
  activity_record: activityRecordRule,
  availability_record: availabilityRecordRule,
  longest_empty: longestEmptyRule,
  longest_full: longestFullRule,
  peak_hour_change: peakHourChangeRule,
  unusual_day: unusualDayRule,
  weekend_pattern: weekendPatternRule,
  night_activity: nightActivityRule,
  seasonal_change: seasonalChangeRule,
  year_comparison: yearComparisonRule,
  event_impact: eventImpactRule,
};

export function runInsightRule(
  type: InsightType,
  context: InsightsRuleContext
): InsightCandidate[] {
  const rule = INSIGHT_RULES[type];
  if (!rule) return [];
  try {
    const candidates = rule(context);
    return Array.isArray(candidates) ? candidates : [];
  } catch {
    // Una regla defectuosa no debe tumbar el resto del catálogo.
    return [];
  }
}
