import { getInstanceTimezone } from '@/lib/instance-config';
import { DAY_MS, dayKeyInTimeZone, parseDayKey } from './math';
import type { Insight } from './types';

const GOOD_COVERAGE_RATIO = 0.7;

function isPublishedInsight(insight: Insight | null | undefined): insight is Insight {
  return Boolean(
    insight &&
      typeof insight.id === 'string' &&
      insight.id.trim().length > 0 &&
      typeof insight.slug === 'string' &&
      insight.slug.trim().length > 0 &&
      typeof insight.title === 'string' &&
      insight.title.trim().length > 0 &&
      insight.status === 'published'
  );
}

function coverageRatio(insight: Insight): number {
  const coverage = insight.coverage;
  if (!coverage || !Number.isFinite(coverage.expectedDays) || coverage.expectedDays <= 0) {
    return 0;
  }
  if (!Number.isFinite(coverage.coveredDays) || coverage.coveredDays <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(1, coverage.coveredDays / coverage.expectedDays));
}

function hasGoodCoverage(insight: Insight): boolean {
  const coverage = insight.coverage;
  return Boolean(
    coverage &&
      coverage.expectedDays > 0 &&
      coverage.coveredDays > 0 &&
      coverage.sampleCount > 0 &&
      (coverage.isComplete || coverageRatio(insight) >= GOOD_COVERAGE_RATIO)
  );
}

function compareInsights(left: Insight, right: Insight): number {
  const ratioDiff = coverageRatio(right) - coverageRatio(left);
  if (ratioDiff !== 0) return ratioDiff;

  const completeDiff = Number(Boolean(right.coverage?.isComplete)) - Number(Boolean(left.coverage?.isComplete));
  if (completeDiff !== 0) return completeDiff;

  const relevanceLeft = Number.isFinite(left.relevanceScore) ? left.relevanceScore : 0;
  const relevanceRight = Number.isFinite(right.relevanceScore) ? right.relevanceScore : 0;
  if (relevanceRight !== relevanceLeft) return relevanceRight - relevanceLeft;

  const idDiff = left.id.localeCompare(right.id);
  if (idDiff !== 0) return idDiff;
  return left.slug.localeCompare(right.slug);
}

function localDayKey(now: Date): string | null {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) return null;
  try {
    return dayKeyInTimeZone(now, getInstanceTimezone());
  } catch {
    return dayKeyInTimeZone(now, 'UTC');
  }
}

/**
 * Elige el descubrimiento destacado de la portada para el día natural local.
 *
 * - Estable durante todo el día en la zona horaria de la instancia.
 * - Prioriza hallazgos publicados, indexables y con buena cobertura; si no hay,
 *   cae a un hallazgo publicado válido (nunca borradores ni archivados).
 * - Rota por el conjunto ordenado de forma determinista: con más de un
 *   candidato no repite en días consecutivos y recorre todos con el tiempo.
 */
export function selectDailyInsight(
  insights: readonly Insight[],
  now: Date
): Insight | null {
  if (!Array.isArray(insights) || insights.length === 0) return null;

  const published = insights.filter(isPublishedInsight);
  if (published.length === 0) return null;

  // El catálogo público ya filtra por indexable, pero la función también se
  // puede llamar con un catálogo completo: preferimos indexables y, si no hay,
  // usamos cualquier publicado válido como fallback.
  const indexable = published.filter((insight) => insight.indexable === true);
  const preferredPool = indexable.length > 0 ? indexable : published;
  const goodCoverage = preferredPool.filter(hasGoodCoverage);
  const pool = goodCoverage.length > 0 ? goodCoverage : preferredPool;
  const ordered = [...pool].sort(compareInsights);

  const dayKey = localDayKey(now);
  if (!dayKey) return ordered[0] ?? null;

  const parsedDay = parseDayKey(dayKey);
  if (!parsedDay) return ordered[0] ?? null;

  const dayNumber = Math.floor(parsedDay.getTime() / DAY_MS);
  const index = ((dayNumber % ordered.length) + ordered.length) % ordered.length;
  return ordered[index] ?? null;
}
