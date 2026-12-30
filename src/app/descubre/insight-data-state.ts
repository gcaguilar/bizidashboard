import { resolveCoverageDataState, type DataState } from '@/lib/data-state';
import { DEFAULT_INSIGHT_QUALITY } from '@/lib/insights/config';
import type { Insight } from '@/lib/insights/types';

type InsightDataStateInput = Pick<Insight, 'coverage' | 'indexable'>;

/**
 * Traduce la cobertura almacenada de un descubrimiento a los estados
 * explícitos usando la misma puerta de calidad del motor de descubrimientos.
 * La cobertura incompleta por encima del mínimo es `partial`; un hallazgo con
 * cobertura completa pero no indexable se muestra como `provisional`.
 */
export function resolveInsightDataState(
  insight: InsightDataStateInput
): DataState {
  const { coverage } = insight;
  if (!Number.isFinite(coverage.expectedDays) || coverage.expectedDays <= 0) {
    return 'no_coverage';
  }
  if (
    !Number.isFinite(coverage.coveredDays) ||
    !Number.isFinite(coverage.sampleCount) ||
    coverage.coveredDays <= 0 ||
    coverage.sampleCount <= 0
  ) {
    return 'empty';
  }

  const state = resolveCoverageDataState({
    expectedDays: coverage.expectedDays,
    coveredDays: coverage.coveredDays,
    sampleCount: coverage.sampleCount,
    thresholds: {
      minCoverageRatio: DEFAULT_INSIGHT_QUALITY.minCoverageRatio,
      minCoveredDays: DEFAULT_INSIGHT_QUALITY.minCoveredDays,
      minSamples: DEFAULT_INSIGHT_QUALITY.minSamples,
      completeCoverageRatio: 1,
    },
    isClosed: true,
  });

  if (state !== 'ok' && state !== 'partial') {
    return state;
  }
  if (!coverage.isComplete) {
    return 'partial';
  }
  if (insight.indexable === false) {
    return 'provisional';
  }
  return state;
}
