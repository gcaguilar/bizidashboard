import { getCachedJson, deleteCachedJson, setCachedJson, withCache } from '@/lib/cache/cache';
import { uncached } from '@/lib/cache/transient';
import { getInstanceConfig } from '@/lib/instance-config';
import {
  isMonthWithinReportWindow,
  isReportMonthSealable,
  isValidMonthKey,
  previousMonthKey,
} from '@/lib/months';
import {
  DEFAULT_INSIGHTS_CONFIG,
  INSIGHTS_METHODOLOGY_VERSION,
  INSIGHTS_SCHEMA_VERSION,
  isInsightTypeEnabled,
  parseInsightsConfig,
  type InsightsConfig,
} from './config';
import {
  getArchivedInsight,
  getRetiredInsightSlugs,
  listArchivedInsights,
  publishInsightsToArchive,
} from './archive';
import { buildInsightMethodologyNote, formatInsightMonth } from './copy';
import { formatInsightMonthEn } from './copy-en';
import { clamp, hashString, roundTo } from './math';
import { createRuleContext } from './rules/context';
import { INSIGHT_TYPE_PRIORITY, runInsightRule } from './rules/index';
import {
  computeRelevanceScore,
  evaluateInsightQuality,
  recencyScore,
  type InsightQualityEvaluation,
} from './scoring';
import { ensureUniqueSlug } from './slug';
import {
  defaultInsightsMonthKey,
  loadInsightsDataset,
  type InsightsDatasetLoader,
} from './source';
import type {
  Insight,
  InsightCandidate,
  InsightsCatalog,
  InsightsCatalogStats,
  InsightsDataset,
  InsightType,
} from './types';

export const MAX_INSIGHTS_PER_TYPE = 8;
export const MAX_INSIGHTS_TOTAL = 48;
export const INSIGHTS_CATALOG_CACHE_VERSION = 'v1';
const CLOSED_MONTH_CACHE_TTL_SECONDS = 24 * 60 * 60;
const LIVE_MONTH_CACHE_TTL_SECONDS = 30 * 60;
const REPEAT_EXEMPT_TYPES = new Set<InsightType>([
  'activity_record',
  'availability_record',
  'unusual_day',
  'event_impact',
]);

export type BuildInsightsCatalogOptions = {
  nowIso?: string;
  previous?: InsightsCatalog | null;
  previousSameMonth?: InsightsCatalog | null;
};

export type CatalogRegenerationOptions = {
  monthKey?: string | null;
  nowIso?: string;
  config?: InsightsConfig;
  cityId?: string;
  loadDataset?: InsightsDatasetLoader;
};

export type CatalogReadOptions = CatalogRegenerationOptions & {
  /** Solo lee catálogo cacheado/archivo; nunca regenera ni publica en frío. */
  readOnly?: boolean;
};

export type CatalogLookupOptions = CatalogReadOptions & {
  slug: string;
};

export type InsightsCatalogLookup = {
  catalog: InsightsCatalog;
  insight: Insight;
};

type PreparedCandidate = {
  candidate: InsightCandidate;
  evaluation: InsightQualityEvaluation;
  magnitudeScore: number;
  qualityScore: number;
  noveltyScore: number;
  relevanceInput: number;
  recency: number;
  score: number;
  slug: string;
  id: string;
  signature: string;
  priority: number;
};

function typePriority(type: InsightType): number {
  const index = INSIGHT_TYPE_PRIORITY.indexOf(type);
  return index === -1 ? INSIGHT_TYPE_PRIORITY.length : index;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(',')}}`;
}

function sanitizeChart(chart: InsightCandidate['chart']): Insight['chart'] {
  if (!chart) return null;
  const points = chart.points
    .filter(
      (point) =>
        point &&
        Number.isFinite(point.value) &&
        (point.baseline === undefined ||
          point.baseline === null ||
          Number.isFinite(point.baseline))
    )
    .map((point) => ({
      label: String(point.label ?? ''),
      ...(typeof point.labelEn === 'string' ? { labelEn: point.labelEn } : {}),
      value: Number(point.value),
      ...(point.baseline === undefined || point.baseline === null
        ? {}
        : { baseline: Number(point.baseline) }),
    }));
  if (points.length === 0) return null;
  return {
    kind: chart.kind,
    title: chart.title,
    ...(typeof chart.titleEn === 'string' ? { titleEn: chart.titleEn } : {}),
    ...(chart.unit ? { unit: chart.unit } : {}),
    points,
  };
}

function candidateSignature(candidate: InsightCandidate): string {
  return `${candidate.type}:${candidate.entityType}:${candidate.entityId}:${candidate.metric}`;
}

function candidateRelated(candidate: InsightCandidate, targetMonthKey: string): Insight['related'] {
  const related = [...(candidate.related ?? [])];
  if (
    isValidMonthKey(targetMonthKey) &&
    !related.some((entry) => entry.kind === 'report' && entry.id === targetMonthKey)
  ) {
    related.push({
      kind: 'report',
      id: targetMonthKey,
      label: `Informe de ${formatInsightMonth(targetMonthKey)}`,
      labelEn: `Report for ${formatInsightMonthEn(targetMonthKey)}`,
    });
  }
  return related;
}

function isRelevantRepeatChange(
  candidate: InsightCandidate,
  previous: { value: number; baselineValue: number | null },
  threshold: number
): boolean {
  if (REPEAT_EXEMPT_TYPES.has(candidate.type)) return true;
  const denominator = Math.abs(previous.value) > 0 ? Math.abs(previous.value) : 1;
  const change = Math.abs(candidate.value - previous.value) / denominator;
  return change >= threshold;
}

function buildCatalogStats(insights: readonly Insight[]): InsightsCatalogStats {
  const byType: Partial<Record<InsightType, number>> = {};
  for (const insight of insights) {
    byType[insight.type] = (byType[insight.type] ?? 0) + 1;
  }
  return {
    total: insights.length,
    indexable: insights.filter((insight) => insight.indexable).length,
    byType,
  };
}

/**
 * Construye el catálogo de descubrimientos de forma pura y determinista para un
 * `nowIso` dado. La puerta de calidad se aplica antes de puntuar; después se
 * deduplica, se evita repetir sin cambio relevante frente al catálogo anterior
 * y se seleccionan los publicables.
 */
function isUnsealedClosedMonth(monthKey: string, nowIso: string): boolean {
  if (!isValidMonthKey(monthKey) || Number.isNaN(Date.parse(nowIso))) return false;
  if (monthKey >= nowIso.slice(0, 7)) return false;
  return !isReportMonthSealable(monthKey, nowIso);
}

export function buildInsightsCatalog(
  dataset: InsightsDataset,
  config: InsightsConfig = DEFAULT_INSIGHTS_CONFIG,
  options: BuildInsightsCatalogOptions = {}
): InsightsCatalog {
  const nowIso = options.nowIso ?? dataset.nowIso ?? new Date().toISOString();
  const targetMonthKey = dataset.targetMonthKey;
  const context = createRuleContext(dataset, config, nowIso);

  const previousBySignature = new Map<string, Insight>();
  const previousBySlug = new Map<string, Insight>();
  const previousSameMonthBySlug = new Map<string, Insight>();
  if (options.previous && options.previous.targetMonthKey !== targetMonthKey) {
    for (const insight of options.previous.insights) {
      previousBySignature.set(
        `${insight.type}:${insight.entityType}:${insight.entityId}:${insight.metric}`,
        insight
      );
    }
  }
  if (options.previous) {
    for (const insight of options.previous.insights) {
      previousBySlug.set(insight.slug, insight);
      if (options.previous.targetMonthKey === targetMonthKey) {
        previousSameMonthBySlug.set(insight.slug, insight);
      }
    }
  }
  if (options.previousSameMonth) {
    for (const insight of options.previousSameMonth.insights) {
      if (!previousSameMonthBySlug.has(insight.slug)) {
        previousSameMonthBySlug.set(insight.slug, insight);
      }
    }
  }

  const candidateByKey = new Map<string, { candidate: InsightCandidate; evaluation: InsightQualityEvaluation }>();

  for (const type of INSIGHT_TYPE_PRIORITY) {
    if (!isInsightTypeEnabled(type, config)) continue;
    const candidates = runInsightRule(type, context);
    for (const candidate of candidates) {
      if (!candidate || candidate.trivial) continue;
      const evaluation = evaluateInsightQuality(candidate.quality, config.quality);
      if (!evaluation.passed) continue;
      const dedupeKey =
        candidate.dedupeKey ?? candidateSignature(candidate);
      const existing = candidateByKey.get(dedupeKey);
      if (!existing) {
        candidateByKey.set(dedupeKey, { candidate, evaluation });
        continue;
      }
      const existingStrength =
        existing.candidate.magnitudeScore + existing.candidate.relevanceInput;
      const nextStrength = candidate.magnitudeScore + candidate.relevanceInput;
      if (
        nextStrength > existingStrength ||
        (nextStrength === existingStrength &&
          candidate.title.localeCompare(existing.candidate.title, 'es') < 0)
      ) {
        candidateByKey.set(dedupeKey, { candidate, evaluation });
      }
    }
  }

  const prepared: PreparedCandidate[] = [];
  for (const { candidate, evaluation } of candidateByKey.values()) {
    const signature = candidateSignature(candidate);
    const previous = previousBySignature.get(signature);
    if (
      previous &&
      !isRelevantRepeatChange(candidate, previous, config.quality.repeatChangeThreshold)
    ) {
      continue;
    }
    const magnitudeScore = clamp(candidate.magnitudeScore, 0, 100);
    const relevanceInput = clamp(candidate.relevanceInput, 0, 100);
    const noveltyScore = clamp(candidate.noveltyInput, 0, 100);
    const recency = recencyScore(candidate.periodEnd, nowIso);
    const score = computeRelevanceScore(
      {
        magnitude: magnitudeScore,
        relevance: relevanceInput,
        quality: evaluation.score,
        novelty: noveltyScore,
        recency,
      },
      config.weights
    );
    if (score < config.quality.minPublishScore) continue;
    prepared.push({
      candidate,
      evaluation,
      magnitudeScore,
      qualityScore: evaluation.score,
      noveltyScore,
      relevanceInput,
      recency,
      score,
      slug: '',
      id: '',
      signature,
      priority: typePriority(candidate.type),
    });
  }

  // Cap por tipo y global tras puntuar, con desempate determinista.
  const byType = new Map<InsightType, PreparedCandidate[]>();
  for (const entry of prepared) {
    const bucket = byType.get(entry.candidate.type) ?? [];
    bucket.push(entry);
    byType.set(entry.candidate.type, bucket);
  }
  const capped: PreparedCandidate[] = [];
  for (const bucket of byType.values()) {
    bucket.sort(
      (left, right) =>
        right.score - left.score ||
        left.candidate.entityId.localeCompare(right.candidate.entityId) ||
        left.candidate.title.localeCompare(right.candidate.title, 'es') ||
        left.candidate.metric.localeCompare(right.candidate.metric)
    );
    capped.push(...bucket.slice(0, MAX_INSIGHTS_PER_TYPE));
  }
  capped.sort(
    (left, right) =>
      right.score - left.score ||
      left.priority - right.priority ||
      left.candidate.entityId.localeCompare(right.candidate.entityId) ||
      left.candidate.title.localeCompare(right.candidate.title, 'es')
  );
  const selected = capped.slice(0, MAX_INSIGHTS_TOTAL);

  // Slugs estables: se asignan en orden independiente de la puntuación.
  const usedSlugs = new Set<string>();
  const slugOrdered = [...selected].sort(
    (left, right) =>
      left.candidate.slugBase.localeCompare(right.candidate.slugBase) ||
      left.candidate.entityId.localeCompare(right.candidate.entityId) ||
      left.candidate.title.localeCompare(right.candidate.title, 'es')
  );
  for (const entry of slugOrdered) {
    entry.slug = ensureUniqueSlug(
      entry.candidate.slugBase || `${entry.candidate.type}-${entry.candidate.entityName}`,
      usedSlugs
    );
    entry.id = `${dataset.cityId}:${targetMonthKey}:${entry.slug}`;
  }

  const insights: Insight[] = selected.map((entry) => {
    const { candidate, evaluation, slug, id } = entry;
    const previousSameSlug = previousSameMonthBySlug.get(slug) ?? previousBySlug.get(slug);
    const publishedAt =
      previousSameSlug && previousSameSlug.id === id
        ? previousSameSlug.publishedAt
        : nowIso;
    const indexable =
      evaluation.passed &&
      !candidate.trivial &&
      entry.score >= config.quality.minIndexScore &&
      evaluation.coverageRatio >= config.quality.minCoverageRatio &&
      candidate.coverage.coveredDays >= config.quality.minCoveredDays;

    return {
      id,
      cityId: dataset.cityId,
      slug,
      type: candidate.type,
      title: candidate.title,
      summary: candidate.summary,
      interpretation: candidate.interpretation,
      methodology:
        candidate.methodology || buildInsightMethodologyNote(candidate.type),
      entityType: candidate.entityType,
      entityId: candidate.entityId,
      entityName: candidate.entityName,
      districtSlug: candidate.districtSlug ?? null,
      metric: candidate.metric,
      value: Number.isFinite(candidate.value) ? candidate.value : 0,
      baselineValue:
        candidate.baselineValue === null || !Number.isFinite(candidate.baselineValue)
          ? null
          : candidate.baselineValue,
      variation:
        candidate.variation === null || !Number.isFinite(candidate.variation)
          ? null
          : roundTo(candidate.variation, 4),
      variationKind: candidate.variationKind,
      unit: candidate.unit,
      periodStart: candidate.periodStart,
      periodEnd: candidate.periodEnd,
      comparisonStart: candidate.comparisonStart ?? null,
      comparisonEnd: candidate.comparisonEnd ?? null,
      coverage: candidate.coverage,
      relevanceScore: entry.score,
      noveltyScore: entry.noveltyScore,
      magnitudeScore: entry.magnitudeScore,
      methodologyVersion: config.methodologyVersion || INSIGHTS_METHODOLOGY_VERSION,
      dataVersion: '',
      status: 'published',
      generatedAt: nowIso,
      publishedAt,
      updatedAt: nowIso,
      indexable,
      chart: sanitizeChart(candidate.chart),
      related: candidateRelated(candidate, targetMonthKey),
      windowLabel: candidate.windowLabel ?? null,
      ...(candidate.copyEn ? { copyEn: candidate.copyEn } : {}),
    };
  });

  insights.sort(
    (left, right) =>
      right.relevanceScore - left.relevanceScore ||
      typePriority(left.type) - typePriority(right.type) ||
      left.entityName.localeCompare(right.entityName, 'es') ||
      left.slug.localeCompare(right.slug)
  );

  const dataVersion = hashString(
    stableStringify(
      insights.map((insight) => ({
        type: insight.type,
        entityId: insight.entityId,
        metric: insight.metric,
        value: insight.value,
        baselineValue: insight.baselineValue,
        variation: insight.variation,
        periodStart: insight.periodStart,
        periodEnd: insight.periodEnd,
        coveredDays: insight.coverage.coveredDays,
        sampleCount: insight.coverage.sampleCount,
      }))
    )
  );
  for (const insight of insights) {
    insight.dataVersion = dataVersion;
  }

  const degraded =
    Boolean(dataset.degraded) ||
    isUnsealedClosedMonth(targetMonthKey, nowIso) ||
    (insights.length === 0 &&
      dataset.stationMetricsCurrent.length === 0 &&
      dataset.dailySystem.length === 0 &&
      (dataset.monthlySeries?.length ?? 0) === 0);

  return {
    schemaVersion: INSIGHTS_SCHEMA_VERSION,
    cityId: dataset.cityId,
    targetMonthKey,
    generatedAt: nowIso,
    dataVersion,
    methodologyVersion: config.methodologyVersion || INSIGHTS_METHODOLOGY_VERSION,
    insights,
    stats: buildCatalogStats(insights),
    ...(degraded ? { degraded: true } : {}),
  };
}

// ── Caché y regeneración ──────────────────────────────────────────────────

function resolveCityId(explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim();
  try {
    return getInstanceConfig().id;
  } catch {
    return process.env.CITY?.trim() || 'default';
  }
}

function normalizeMonthOrNull(monthKey: string | null | undefined): string | null {
  return monthKey && isValidMonthKey(monthKey) ? monthKey : null;
}

function effectiveInsightsConfigFingerprint(config: InsightsConfig): string {
  const normalized = {
    weights: config.weights ?? DEFAULT_INSIGHTS_CONFIG.weights,
    quality: config.quality ?? DEFAULT_INSIGHTS_CONFIG.quality,
    disabledTypes: [...new Set(config.disabledTypes ?? [])].sort(),
    methodologyVersion: config.methodologyVersion || INSIGHTS_METHODOLOGY_VERSION,
  };
  return hashString(stableStringify(normalized));
}

export function insightsCatalogCacheKey(
  cityId: string,
  monthKey: string,
  config: InsightsConfig = DEFAULT_INSIGHTS_CONFIG
): string {
  return `insights:catalog:${INSIGHTS_CATALOG_CACHE_VERSION}:${INSIGHTS_SCHEMA_VERSION}:${
    config.methodologyVersion || INSIGHTS_METHODOLOGY_VERSION
  }:${cityId}:${monthKey}:config=${effectiveInsightsConfigFingerprint(config)}`;
}

export function insightsCatalogTtlSeconds(monthKey: string, nowIso: string): number {
  return monthKey >= nowIso.slice(0, 7)
    ? LIVE_MONTH_CACHE_TTL_SECONDS
    : CLOSED_MONTH_CACHE_TTL_SECONDS;
}

function isValidCatalogFor(
  value: unknown,
  cityId: string,
  monthKey: string
): value is InsightsCatalog {
  if (!value || typeof value !== 'object') return false;
  const catalog = value as Partial<InsightsCatalog>;
  return (
    catalog.schemaVersion === INSIGHTS_SCHEMA_VERSION &&
    catalog.cityId === cityId &&
    catalog.targetMonthKey === monthKey &&
    Array.isArray(catalog.insights) &&
    typeof catalog.stats === 'object' &&
    catalog.stats !== null
  );
}

function createEmptyCatalog(
  cityId: string,
  monthKey: string,
  config: InsightsConfig,
  nowIso: string,
  degraded: boolean
): InsightsCatalog {
  const catalog: InsightsCatalog = {
    schemaVersion: INSIGHTS_SCHEMA_VERSION,
    cityId,
    targetMonthKey: monthKey,
    generatedAt: nowIso,
    dataVersion: '',
    methodologyVersion: config.methodologyVersion || INSIGHTS_METHODOLOGY_VERSION,
    insights: [],
    stats: { total: 0, indexable: 0, byType: {} },
  };
  return degraded ? { ...catalog, degraded: true } : catalog;
}

function isMonthPubliclyReadable(monthKey: string, nowIso: string): boolean {
  return (
    isMonthWithinReportWindow(monthKey, nowIso) &&
    !isUnsealedClosedMonth(monthKey, nowIso)
  );
}

/**
 * Lee solo el catálogo público ya cacheado para el mes por defecto. Nunca
 * regenera ni escribe en caché; devuelve `null` si falta, está degradado o no
 * contiene discoverables indexables.
 */
export async function getCachedPublicInsights(): Promise<InsightsCatalog | null> {
  const nowIso = new Date().toISOString();
  const config = parseInsightsConfig();
  const cityId = resolveCityId();
  const monthKey = defaultInsightsMonthKey(nowIso);
  if (!isMonthPubliclyReadable(monthKey, nowIso)) return null;
  const cached = await getCachedJson<unknown>(
    insightsCatalogCacheKey(cityId, monthKey, config)
  );
  if (!isValidCatalogFor(cached, cityId, monthKey) || cached.degraded) {
    return null;
  }
  const publicCatalog = await applyRetiredFilter(cached, cityId, monthKey);
  const insights = publicCatalog.insights.filter((insight) => insight.indexable);
  if (insights.length === 0) return null;
  return {
    ...publicCatalog,
    insights,
    stats: buildCatalogStats(insights),
  };
}

async function readPreviousCatalogFromArchive(
  cityId: string,
  previousMonth: string,
  config: InsightsConfig
): Promise<InsightsCatalog | null> {
  try {
    const archived = await listArchivedInsights({
      cityId,
      monthKey: previousMonth,
      config,
    });
    if (archived.status !== 'ok' || archived.insights.length === 0) return null;
    const generatedAt =
      archived.insights
        .map((insight) => insight.updatedAt)
        .sort((left, right) => right.localeCompare(left))[0] ??
      new Date().toISOString();
    return {
      schemaVersion: INSIGHTS_SCHEMA_VERSION,
      cityId,
      targetMonthKey: previousMonth,
      generatedAt,
      dataVersion: 'archive',
      methodologyVersion: config.methodologyVersion || INSIGHTS_METHODOLOGY_VERSION,
      insights: archived.insights,
      stats: buildCatalogStats(archived.insights),
    };
  } catch {
    return null;
  }
}

async function readPreviousCatalog(
  cityId: string,
  monthKey: string,
  config: InsightsConfig
): Promise<InsightsCatalog | null> {
  const previousMonth = previousMonthKey(monthKey);
  if (!previousMonth) return null;
  const cached = await getCachedJson<unknown>(
    insightsCatalogCacheKey(cityId, previousMonth, config)
  );
  if (isValidCatalogFor(cached, cityId, previousMonth)) {
    return applyRetiredFilter(cached, cityId, previousMonth);
  }
  return readPreviousCatalogFromArchive(cityId, previousMonth, config);
}

function withoutRetiredInsights(
  catalog: InsightsCatalog,
  retiredSlugs: readonly string[]
): InsightsCatalog {
  if (retiredSlugs.length === 0) return catalog;
  const retired = new Set(retiredSlugs);
  const insights = catalog.insights.filter((insight) => !retired.has(insight.slug));
  if (insights.length === catalog.insights.length) return catalog;
  return {
    ...catalog,
    insights,
    stats: buildCatalogStats(insights),
  };
}

async function applyRetiredFilter(
  catalog: InsightsCatalog,
  cityId: string,
  monthKey: string
): Promise<InsightsCatalog> {
  try {
    const retired = await getRetiredInsightSlugs({ cityId, monthKey });
    if (retired.status === 'ok' && retired.slugs.length > 0) {
      return withoutRetiredInsights(catalog, retired.slugs);
    }
  } catch {
    // La retirada se apoya además en la limpieza activa de la caché.
  }
  return catalog;
}

async function readSameMonthPublishedCatalog(
  cityId: string,
  monthKey: string,
  config: InsightsConfig
): Promise<InsightsCatalog | null> {
  const bySlug = new Map<string, Insight>();
  const merge = (insights: readonly Insight[]) => {
    for (const insight of insights) {
      const existing = bySlug.get(insight.slug);
      if (
        !existing ||
        (existing.id === insight.id && insight.publishedAt < existing.publishedAt)
      ) {
        bySlug.set(insight.slug, insight);
      }
    }
  };
  try {
    const archived = await listArchivedInsights({ cityId, monthKey, config });
    if (archived.status === 'ok') merge(archived.insights);
  } catch {
    // El catálogo cacheado puede seguir preservando publishedAt.
  }
  try {
    const cached = await getCachedJson<unknown>(
      insightsCatalogCacheKey(cityId, monthKey, config)
    );
    if (isValidCatalogFor(cached, cityId, monthKey) && !cached.degraded) {
      const filtered = await applyRetiredFilter(cached, cityId, monthKey);
      merge(filtered.insights);
    }
  } catch {
    // Sin caché seguimos con lo recuperado del archivo.
  }
  if (bySlug.size === 0) return null;
  const insights = [...bySlug.values()];
  const generatedAt =
    insights
      .map((insight) => insight.updatedAt)
      .sort((left, right) => right.localeCompare(left))[0] ?? new Date().toISOString();
  return {
    schemaVersion: INSIGHTS_SCHEMA_VERSION,
    cityId,
    targetMonthKey: monthKey,
    generatedAt,
    dataVersion: 'archive',
    methodologyVersion: config.methodologyVersion || INSIGHTS_METHODOLOGY_VERSION,
    insights,
    stats: buildCatalogStats(insights),
  };
}

async function persistPublishedCatalog(
  catalog: InsightsCatalog,
  config: InsightsConfig,
  nowIso: string
): Promise<InsightsCatalog> {
  if (catalog.degraded) return catalog;
  try {
    const result = await publishInsightsToArchive(catalog, { config, nowIso });
    if (result.retiredSlugs.length > 0) {
      return withoutRetiredInsights(catalog, result.retiredSlugs);
    }
  } catch {
    // El archivo es una capa de permanencia best-effort sobre Redis: un fallo
    // no debe tumbar la publicación del catálogo actual.
  }
  return catalog;
}

export async function regenerateInsightsCatalog(
  options: CatalogRegenerationOptions = {}
): Promise<InsightsCatalog> {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const config = options.config ?? parseInsightsConfig();
  const cityId = resolveCityId(options.cityId);
  const monthKey =
    normalizeMonthOrNull(options.monthKey) ?? defaultInsightsMonthKey(nowIso);
  if (isUnsealedClosedMonth(monthKey, nowIso)) {
    return createEmptyCatalog(cityId, monthKey, config, nowIso, true);
  }
  const dataset = await (
    options.loadDataset ?? loadInsightsDataset
  )({ monthKey, nowIso, cityId });
  const [previous, previousSameMonth] = await Promise.all([
    readPreviousCatalog(cityId, monthKey, config),
    readSameMonthPublishedCatalog(cityId, monthKey, config),
  ]);
  const built = buildInsightsCatalog(dataset, config, {
    nowIso,
    previous,
    previousSameMonth,
  });
  const catalog = await persistPublishedCatalog(built, config, nowIso);
  if (!catalog.degraded) {
    await setCachedJson(
      insightsCatalogCacheKey(cityId, monthKey, config),
      catalog,
      insightsCatalogTtlSeconds(monthKey, nowIso)
    );
  }
  return catalog;
}

export async function getInsightsCatalog(
  options: CatalogReadOptions = {}
): Promise<InsightsCatalog> {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const config = options.config ?? parseInsightsConfig();
  const cityId = resolveCityId(options.cityId);
  const requestedMonth = normalizeMonthOrNull(options.monthKey);
  const monthKey = requestedMonth ?? defaultInsightsMonthKey(nowIso);

  if (!requestedMonth && options.monthKey) {
    return createEmptyCatalog(cityId, monthKey, config, nowIso, true);
  }
  if (requestedMonth && !isMonthWithinReportWindow(requestedMonth, nowIso)) {
    return createEmptyCatalog(cityId, monthKey, config, nowIso, true);
  }

  const cacheKey = insightsCatalogCacheKey(cityId, monthKey, config);
  if (options.readOnly) {
    if (isUnsealedClosedMonth(monthKey, nowIso)) {
      return createEmptyCatalog(cityId, monthKey, config, nowIso, false);
    }
    const cached = await getCachedJson<unknown>(cacheKey);
    if (!isValidCatalogFor(cached, cityId, monthKey)) {
      return createEmptyCatalog(cityId, monthKey, config, nowIso, false);
    }
    if (cached.degraded) return cached;
    return applyRetiredFilter(cached, cityId, monthKey);
  }

  if (isUnsealedClosedMonth(monthKey, nowIso)) {
    return createEmptyCatalog(cityId, monthKey, config, nowIso, true);
  }

  const catalog = await withCache(
    cacheKey,
    insightsCatalogTtlSeconds(monthKey, nowIso),
    async () => {
      const dataset = await (
        options.loadDataset ?? loadInsightsDataset
      )({ monthKey, nowIso, cityId });
      const [previous, previousSameMonth] = await Promise.all([
        readPreviousCatalog(cityId, monthKey, config),
        readSameMonthPublishedCatalog(cityId, monthKey, config),
      ]);
      const built = buildInsightsCatalog(dataset, config, {
        nowIso,
        previous,
        previousSameMonth,
      });
      if (built.degraded) return uncached(built);
      return persistPublishedCatalog(built, config, nowIso);
    },
    (value) => isValidCatalogFor(value, cityId, monthKey)
  );

  if (!catalog) {
    return createEmptyCatalog(cityId, monthKey, config, nowIso, true);
  }
  return applyRetiredFilter(catalog, cityId, monthKey);
}

export async function getInsightBySlug(
  options: CatalogLookupOptions
): Promise<InsightsCatalogLookup | null> {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const config = options.config ?? parseInsightsConfig();
  const cityId = resolveCityId(options.cityId);
  const requestedMonth = normalizeMonthOrNull(options.monthKey);
  if (options.monthKey && !requestedMonth) return null;
  if (requestedMonth && !isMonthPubliclyReadable(requestedMonth, nowIso)) return null;
  const monthKey = requestedMonth ?? defaultInsightsMonthKey(nowIso);
  const defaultMonthKey = defaultInsightsMonthKey(nowIso);
  const readOnly = options.readOnly ?? monthKey !== defaultMonthKey;

  const catalog = await getInsightsCatalog({ ...options, readOnly });
  // Un catálogo degradado puede contener hallazgos parciales: no son publicables.
  const insight = catalog.degraded
    ? null
    : catalog.insights.find((item) => item.slug === options.slug) ?? null;

  const archived = await getArchivedInsight({
    cityId,
    monthKey,
    slug: options.slug,
    config,
  });
  if (archived.status === 'retired' || archived.status === 'disabled') return null;
  if (insight) return { catalog, insight };
  if (archived.status !== 'found') return null;
  const snapshotCatalog: InsightsCatalog = {
    schemaVersion: INSIGHTS_SCHEMA_VERSION,
    cityId,
    targetMonthKey: monthKey,
    generatedAt: archived.insight.updatedAt,
    dataVersion: archived.insight.dataVersion,
    methodologyVersion: archived.insight.methodologyVersion,
    insights: [archived.insight],
    stats: buildCatalogStats([archived.insight]),
  };
  return { catalog: snapshotCatalog, insight: archived.insight };
}

export async function getFeaturedInsight(
  options: Omit<CatalogReadOptions, 'monthKey'> & { monthKey?: string | null } = {}
): Promise<Insight | null> {
  const catalog = await getInsightsCatalog(options);
  if (catalog.degraded) return null;
  return catalog.insights.find((insight) => insight.indexable) ?? null;
}

export async function invalidateInsightsCatalog(
  monthKey?: string | null,
  options: { cityId?: string; config?: InsightsConfig; nowIso?: string } = {}
): Promise<void> {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const config = options.config ?? parseInsightsConfig();
  const cityId = resolveCityId(options.cityId);
  const month = normalizeMonthOrNull(monthKey) ?? defaultInsightsMonthKey(nowIso);
  await deleteCachedJson(insightsCatalogCacheKey(cityId, month, config));
}

export type { InsightsDataset };
