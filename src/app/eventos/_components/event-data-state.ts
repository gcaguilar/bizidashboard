import type { CityEventAnalysis } from '@/lib/city-event-analysis';
import type { DataState } from '@/lib/data-state';
import {
  coverageEvaluationToDataState,
  evaluateMetricCoverage,
} from '@/lib/metric-registry';

type EventCoverageAnalysis = Pick<
  CityEventAnalysis,
  'kind' | 'eventDays' | 'coverage' | 'comparison' | 'reason'
>;

/**
 * Cobertura histórica de un acontecimiento con la puerta documentada de
 * `event_activity_comparison` (todos los días del evento, cobertura horaria ya
 * validada por el análisis y 4 días equivalentes por día de evento).
 */
export function resolveEventCoverageDataState(
  analysis: EventCoverageAnalysis
): DataState {
  if (analysis.kind === 'future' || analysis.kind === 'cancelled') {
    return 'no_coverage';
  }
  if (analysis.kind === 'ongoing') {
    return 'provisional';
  }

  const eventDays = analysis.eventDays.length;
  if (eventDays <= 0) {
    return 'no_coverage';
  }

  const coveredDays = analysis.coverage.coveredEventDays.length;
  if (coveredDays <= 0) {
    return 'empty';
  }

  if (
    analysis.comparison !== null &&
    !analysis.reason &&
    analysis.coverage.missingEventDays.length === 0
  ) {
    return 'ok';
  }

  const evaluation = evaluateMetricCoverage('event_activity_comparison', {
    expectedDays: eventDays,
    coveredDays,
    sampleCount: analysis.comparison?.eventSampleCount ?? coveredDays,
    activeDays: coveredDays,
    activeStations: analysis.comparison ? 1 : 0,
    baselineDaysPerEventDay: analysis.coverage.baselineDays.length / eventDays,
    isClosed: true,
  });
  const state = coverageEvaluationToDataState(evaluation);
  if (state === 'ok' && analysis.comparison === null) {
    return 'insufficient';
  }
  return state;
}
