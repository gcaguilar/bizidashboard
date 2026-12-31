import type { Insight, InsightType } from '@/lib/insights/types';
import { appRoutes } from '@/lib/routes';

export const INSIGHT_CATEGORIES = [
  'estaciones',
  'barrios',
  'red',
  'calendario',
] as const;

export type InsightCategory = (typeof INSIGHT_CATEGORIES)[number];

const CATEGORY_BY_TYPE: Record<InsightType, InsightCategory> = {
  station_improvement: 'estaciones',
  station_decline: 'estaciones',
  longest_empty: 'estaciones',
  longest_full: 'estaciones',
  district_improvement: 'barrios',
  activity_record: 'red',
  availability_record: 'red',
  peak_hour_change: 'red',
  unusual_day: 'red',
  weekend_pattern: 'red',
  night_activity: 'red',
  seasonal_change: 'red',
  year_comparison: 'red',
  event_impact: 'calendario',
};

export type InsightIndexFilters = {
  type?: InsightType | null;
  category?: InsightCategory | null;
  period?: string | null;
};

const MONTH_PREFIX = /^(\d{4})-(0[1-9]|1[0-2])/u;

export function isInsightCategory(value: unknown): value is InsightCategory {
  return (
    typeof value === 'string' &&
    (INSIGHT_CATEGORIES as readonly string[]).includes(value)
  );
}

export function getInsightCategory(type: InsightType): InsightCategory {
  return CATEGORY_BY_TYPE[type] ?? 'red';
}

export function insightPeriodMonth(
  insight: Pick<Insight, 'periodStart'>
): string | null {
  const match = MONTH_PREFIX.exec(insight.periodStart ?? '');
  return match ? `${match[1]}-${match[2]}` : null;
}

function sameInsight(left: Insight, right: Insight): boolean {
  return left.id === right.id || left.slug === right.slug;
}

function entityKey(insight: Insight): string {
  return `${insight.entityType}:${insight.entityId}`;
}

/**
 * Filtra por tipo, categoría y periodo, y elimina duplicados por id o slug.
 * Mantiene el orden de relevancia recibido del catálogo.
 */
export function filterInsightList(
  insights: readonly Insight[],
  filters: InsightIndexFilters = {}
): Insight[] {
  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();
  const filtered: Insight[] = [];

  for (const insight of insights) {
    if (seenIds.has(insight.id) || seenSlugs.has(insight.slug)) continue;
    if (filters.type && insight.type !== filters.type) continue;
    if (
      filters.category &&
      getInsightCategory(insight.type) !== filters.category
    ) {
      continue;
    }
    if (filters.period && insightPeriodMonth(insight) !== filters.period) {
      continue;
    }
    seenIds.add(insight.id);
    seenSlugs.add(insight.slug);
    filtered.push(insight);
  }

  return filtered;
}

/**
 * Ordena de forma determinista buscando diversidad: evita repetir tipo o
 * entidad en posiciones consecutivas cuando existe alternativa disponible.
 */
export function orderDiverseInsightList(insights: readonly Insight[]): Insight[] {
  const remaining = [...insights];
  const ordered: Insight[] = [];
  let previous: Insight | null = null;

  while (remaining.length > 0) {
    let index = remaining.findIndex(
      (item) =>
        !previous ||
        (item.type !== previous.type && entityKey(item) !== entityKey(previous))
    );
    if (index === -1) {
      index = remaining.findIndex(
        (item) => !previous || item.type !== previous.type
      );
    }
    if (index === -1) index = 0;
    const [next] = remaining.splice(index, 1);
    if (!next) break;
    ordered.push(next);
    previous = next;
  }

  return ordered;
}

export function selectFeaturedInsight(
  insights: readonly Insight[],
  preferred?: Insight | null
): Insight | null {
  if (preferred) {
    const match = insights.find(
      (insight) => sameInsight(insight, preferred) && insight.indexable
    );
    if (match) return match;
  }
  return insights.find((insight) => insight.indexable) ?? null;
}

/** Devuelve el listado sin repetir el destacado (por id o slug). */
export function excludeFeaturedInsight(
  insights: readonly Insight[],
  featured: Insight | null
): Insight[] {
  if (!featured) return [...insights];
  return insights.filter((insight) => !sameInsight(insight, featured));
}

export function getInsightPeriodMonths(insights: readonly Insight[]): string[] {
  const months = new Set<string>();
  for (const insight of insights) {
    const month = insightPeriodMonth(insight);
    if (month) months.add(month);
  }
  return [...months].sort((left, right) => right.localeCompare(left));
}

export function countInsightsByCategory(
  insights: readonly Insight[]
): Record<InsightCategory, number> {
  const counts: Record<InsightCategory, number> = {
    estaciones: 0,
    barrios: 0,
    red: 0,
    calendario: 0,
  };
  for (const insight of insights) {
    counts[getInsightCategory(insight.type)] += 1;
  }
  return counts;
}

/** Construye la URL del índice conservando solo filtros con valor. */
export function buildInsightsIndexHref(
  filters: InsightIndexFilters = {}
): string {
  const params = new URLSearchParams();
  if (filters.type) params.set('tipo', filters.type);
  if (filters.category) params.set('categoria', filters.category);
  if (filters.period) params.set('periodo', filters.period);
  const query = params.toString();
  const base = appRoutes.insights();
  return query ? `${base}?${query}` : base;
}
