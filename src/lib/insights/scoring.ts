import type { InsightQualityConfig, InsightWeights } from './config';
import { clamp, daysBetweenIso, safeShare, weightAverage } from './math';
import type { InsightCoverage } from './types';

export type InsightQualityEvaluation = {
  passed: boolean;
  score: number;
  coverageRatio: number;
  reasons: string[];
};

export type InsightQualityInput = {
  coveredDays: number;
  expectedDays: number;
  sampleCount: number;
  activeDays?: number;
  activeStations?: number;
};

/**
 * Puerta de calidad previa a cualquier puntuación o publicación. Un hallazgo
 * sin cobertura suficiente, sin muestras o con estaciones insuficientes no se
 * convierte en insight, por mucho que su variación sea llamativa.
 */
export function evaluateInsightQuality(
  input: InsightQualityInput,
  config: InsightQualityConfig
): InsightQualityEvaluation {
  const reasons: string[] = [];
  const expectedDays = Number.isFinite(input.expectedDays) ? input.expectedDays : 0;
  const coveredDays = Number.isFinite(input.coveredDays) ? input.coveredDays : 0;
  const sampleCount = Number.isFinite(input.sampleCount) ? input.sampleCount : 0;
  const coverageRatio = expectedDays > 0 ? clamp(coveredDays / expectedDays, 0, 1) : 0;

  if (expectedDays <= 0) reasons.push('periodo_sin_dias_esperados');
  if (coverageRatio < config.minCoverageRatio) reasons.push('cobertura_insuficiente');
  if (coveredDays < config.minCoveredDays) reasons.push('dias_insuficientes');
  if (sampleCount < config.minSamples) reasons.push('muestras_insuficientes');
  if (
    input.activeDays !== undefined &&
    (!Number.isFinite(input.activeDays) || input.activeDays < config.minActiveDays)
  ) {
    reasons.push('dias_activos_insuficientes');
  }
  if (
    input.activeStations !== undefined &&
    (!Number.isFinite(input.activeStations) || input.activeStations < config.minActiveStations)
  ) {
    reasons.push('estaciones_insuficientes');
  }

  const coveragePart = coverageRatio * 60;
  const sampleReference = Math.max(config.minSamples * 4, 1);
  const samplePart = clamp(sampleCount / sampleReference, 0, 1) * 25;
  let structuralPart = 15;
  if (input.activeDays !== undefined) {
    structuralPart =
      clamp(input.activeDays / Math.max(config.minActiveDays * 2, 1), 0, 1) * 15;
  } else if (input.activeStations !== undefined) {
    structuralPart =
      clamp(input.activeStations / Math.max(config.minActiveStations * 2, 1), 0, 1) * 15;
  }

  return {
    passed: reasons.length === 0,
    score: clamp(coveragePart + samplePart + structuralPart, 0, 100),
    coverageRatio,
    reasons,
  };
}

export function recencyScore(periodEndIso: string, nowIso: string): number {
  const elapsedDays = Math.max(0, daysBetweenIso(periodEndIso, nowIso));
  if (elapsedDays <= 2) return 100;
  if (elapsedDays <= 7) return 85;
  if (elapsedDays <= 30) return 65;
  if (elapsedDays <= 90) return 40;
  if (elapsedDays <= 365) return 20;
  return 10;
}

export type InsightScoreInput = {
  magnitude: number;
  relevance: number;
  quality: number;
  novelty: number;
  recency: number;
};

export function computeRelevanceScore(
  input: InsightScoreInput,
  weights: InsightWeights
): number {
  const score = weightAverage([
    { value: input.magnitude, weight: weights.magnitude },
    { value: input.relevance, weight: weights.relevance },
    { value: input.quality, weight: weights.quality },
    { value: input.novelty, weight: weights.novelty },
    { value: input.recency, weight: weights.recency },
  ]);

  return Math.round(clamp(score, 0, 100));
}

export function coverageToInsightCoverage(input: {
  coveredDays: number;
  expectedDays: number;
  sampleCount: number;
  isComplete: boolean;
}): InsightCoverage {
  return {
    coveredDays: input.coveredDays,
    expectedDays: input.expectedDays,
    sampleCount: input.sampleCount,
    isComplete: input.isComplete,
    label: input.isComplete
      ? 'periodo completo'
      : input.coveredDays >= input.expectedDays * 0.9
        ? 'periodo casi completo'
        : 'periodo parcial',
    labelEn: input.isComplete
      ? 'complete period'
      : input.coveredDays >= input.expectedDays * 0.9
        ? 'almost complete period'
        : 'partial period',
  };
}

export function magnitudeFromVariation(variation: number | null, scale = 0.5): number {
  if (variation === null || !Number.isFinite(variation)) return 30;
  return clamp((Math.abs(variation) / Math.max(scale, 0.0001)) * 100, 20, 100);
}

export function shareOrZero(part: number, total: number): number {
  return safeShare(part, total) ?? 0;
}
