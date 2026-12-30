import { INSIGHT_TYPES, isInsightType, type InsightType } from './types';

export type InsightWeights = {
  magnitude: number;
  relevance: number;
  quality: number;
  novelty: number;
  recency: number;
};

export type InsightQualityConfig = {
  /** Cobertura mínima del periodo (días con muestras / días esperados). */
  minCoverageRatio: number;
  minCoveredDays: number;
  minSamples: number;
  minActiveDays: number;
  minActiveStations: number;
  minEpisodeMinutes: number;
  /** Denominador mínimo para cambios relativos de demanda. */
  minBaselineDemand: number;
  minIndexScore: number;
  minPublishScore: number;
  /** Diferencia relativa mínima para considerar que un hallazgo cambió. */
  repeatChangeThreshold: number;
};

export type InsightsConfig = {
  weights: InsightWeights;
  disabledTypes: InsightType[];
  quality: InsightQualityConfig;
  methodologyVersion: string;
};

export const INSIGHTS_METHODOLOGY_VERSION = 'insights-v1';
export const INSIGHTS_SCHEMA_VERSION = 1;

export const DEFAULT_INSIGHT_WEIGHTS: InsightWeights = {
  magnitude: 30,
  relevance: 20,
  quality: 20,
  novelty: 15,
  recency: 15,
};

export const DEFAULT_INSIGHT_QUALITY: InsightQualityConfig = {
  minCoverageRatio: 0.7,
  minCoveredDays: 7,
  minSamples: 20,
  minActiveDays: 7,
  minActiveStations: 3,
  minEpisodeMinutes: 45,
  minBaselineDemand: 10,
  minIndexScore: 45,
  minPublishScore: 20,
  repeatChangeThreshold: 0.05,
};

export const DEFAULT_INSIGHTS_CONFIG: InsightsConfig = {
  weights: DEFAULT_INSIGHT_WEIGHTS,
  disabledTypes: [],
  quality: DEFAULT_INSIGHT_QUALITY,
  methodologyVersion: INSIGHTS_METHODOLOGY_VERSION,
};

function readNumber(
  env: Record<string, string | undefined>,
  key: string,
  fallback: number,
  { min, max }: { min: number; max: number }
): number {
  const raw = env[key]?.trim();
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function parseDisabledTypes(raw: string | undefined): InsightType[] {
  if (!raw) return [];
  const parts = raw
    .split(/[,\s;]+/u)
    .map((part) => part.trim())
    .filter(Boolean);
  const seen = new Set<InsightType>();
  for (const part of parts) {
    if (isInsightType(part)) {
      seen.add(part);
    }
  }
  return Array.from(seen);
}

export function resolveInsightWeights(weights?: Partial<InsightWeights> | null): InsightWeights {
  const candidate: InsightWeights = {
    magnitude: weights?.magnitude ?? DEFAULT_INSIGHT_WEIGHTS.magnitude,
    relevance: weights?.relevance ?? DEFAULT_INSIGHT_WEIGHTS.relevance,
    quality: weights?.quality ?? DEFAULT_INSIGHT_WEIGHTS.quality,
    novelty: weights?.novelty ?? DEFAULT_INSIGHT_WEIGHTS.novelty,
    recency: weights?.recency ?? DEFAULT_INSIGHT_WEIGHTS.recency,
  };

  const sanitized = Object.fromEntries(
    Object.entries(candidate).map(([key, value]) => [
      key,
      Number.isFinite(value) && value > 0 ? value : 0,
    ])
  ) as InsightWeights;

  const total = Object.values(sanitized).reduce((sum, value) => sum + value, 0);
  if (total <= 0) {
    return { ...DEFAULT_INSIGHT_WEIGHTS };
  }

  return sanitized;
}

export function parseInsightsConfig(
  env: Record<string, string | undefined> = process.env
): InsightsConfig {
  const weights = resolveInsightWeights({
    magnitude: readNumber(env, 'INSIGHTS_WEIGHT_MAGNITUDE', DEFAULT_INSIGHT_WEIGHTS.magnitude, {
      min: 0,
      max: 1000,
    }),
    relevance: readNumber(env, 'INSIGHTS_WEIGHT_RELEVANCE', DEFAULT_INSIGHT_WEIGHTS.relevance, {
      min: 0,
      max: 1000,
    }),
    quality: readNumber(env, 'INSIGHTS_WEIGHT_QUALITY', DEFAULT_INSIGHT_WEIGHTS.quality, {
      min: 0,
      max: 1000,
    }),
    novelty: readNumber(env, 'INSIGHTS_WEIGHT_NOVELTY', DEFAULT_INSIGHT_WEIGHTS.novelty, {
      min: 0,
      max: 1000,
    }),
    recency: readNumber(env, 'INSIGHTS_WEIGHT_RECENCY', DEFAULT_INSIGHT_WEIGHTS.recency, {
      min: 0,
      max: 1000,
    }),
  });

  const quality: InsightQualityConfig = {
    minCoverageRatio: readNumber(
      env,
      'INSIGHTS_MIN_COVERAGE_RATIO',
      DEFAULT_INSIGHT_QUALITY.minCoverageRatio,
      { min: 0, max: 1 }
    ),
    minCoveredDays: readNumber(
      env,
      'INSIGHTS_MIN_COVERED_DAYS',
      DEFAULT_INSIGHT_QUALITY.minCoveredDays,
      { min: 1, max: 366 }
    ),
    minSamples: readNumber(env, 'INSIGHTS_MIN_SAMPLES', DEFAULT_INSIGHT_QUALITY.minSamples, {
      min: 0,
      max: 1_000_000_000,
    }),
    minActiveDays: readNumber(
      env,
      'INSIGHTS_MIN_ACTIVE_DAYS',
      DEFAULT_INSIGHT_QUALITY.minActiveDays,
      { min: 1, max: 366 }
    ),
    minActiveStations: readNumber(
      env,
      'INSIGHTS_MIN_ACTIVE_STATIONS',
      DEFAULT_INSIGHT_QUALITY.minActiveStations,
      { min: 1, max: 10_000 }
    ),
    minEpisodeMinutes: readNumber(
      env,
      'INSIGHTS_MIN_EPISODE_MINUTES',
      DEFAULT_INSIGHT_QUALITY.minEpisodeMinutes,
      { min: 0, max: 100_000 }
    ),
    minBaselineDemand: readNumber(
      env,
      'INSIGHTS_MIN_BASELINE_DEMAND',
      DEFAULT_INSIGHT_QUALITY.minBaselineDemand,
      { min: 0, max: 1_000_000_000 }
    ),
    minIndexScore: readNumber(
      env,
      'INSIGHTS_MIN_INDEX_SCORE',
      DEFAULT_INSIGHT_QUALITY.minIndexScore,
      { min: 0, max: 100 }
    ),
    minPublishScore: readNumber(
      env,
      'INSIGHTS_MIN_PUBLISH_SCORE',
      DEFAULT_INSIGHT_QUALITY.minPublishScore,
      { min: 0, max: 100 }
    ),
    repeatChangeThreshold: readNumber(
      env,
      'INSIGHTS_REPEAT_CHANGE_THRESHOLD',
      DEFAULT_INSIGHT_QUALITY.repeatChangeThreshold,
      { min: 0, max: 1 }
    ),
  };

  return {
    weights,
    disabledTypes: parseDisabledTypes(env.INSIGHTS_DISABLED_TYPES),
    quality,
    methodologyVersion: INSIGHTS_METHODOLOGY_VERSION,
  };
}

export function isInsightTypeEnabled(
  type: InsightType,
  config: Pick<InsightsConfig, 'disabledTypes'>
): boolean {
  return !config.disabledTypes.includes(type);
}

export function withInsightsConfig(
  overrides: Partial<Omit<InsightsConfig, 'weights' | 'quality'>> & {
    weights?: Partial<InsightWeights>;
    quality?: Partial<InsightQualityConfig>;
  } = {}
): InsightsConfig {
  return {
    weights: resolveInsightWeights(overrides.weights ?? DEFAULT_INSIGHT_WEIGHTS),
    disabledTypes: (overrides.disabledTypes ?? []).filter(isInsightType),
    quality: { ...DEFAULT_INSIGHT_QUALITY, ...overrides.quality },
    methodologyVersion: overrides.methodologyVersion ?? INSIGHTS_METHODOLOGY_VERSION,
  };
}

export { INSIGHT_TYPES };
