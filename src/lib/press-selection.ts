import type { Insight } from './insights/types';
import type { MonthlyReport } from './monthly-report-types';

export function validatePressInsight(
  i: Insight,
  at: string,
  report?: MonthlyReport,
) {
  const c = i.coverage;
  const coverage = c.expectedDays > 0 ? c.coveredDays / c.expectedDays : 0;
  const issues: { code: string; severity: 'error'; message: string }[] = [];
  function reject(code: string, message: string) {
    issues.push({ code, severity: 'error', message });
  }
  if (
    !Number.isFinite(c.sampleCount) ||
    !c.isComplete ||
    coverage !== 1 ||
    !(c.sampleCount > 0)
  )
    reject('coverage', 'Cobertura insuficiente');
  if (
    !i.slug.trim() ||
    !i.cityId ||
    !i.title.trim() ||
    !i.summary.trim() ||
    !i.methodologyVersion ||
    !i.methodology ||
    !i.indexable ||
    i.status !== 'published'
  )
    reject('source', 'Falta una ficha pública documentada');
  const start = Date.parse(i.periodStart),
    end = Date.parse(i.periodEnd);
  if (!(start <= end && end < Date.parse(at)))
    reject('period', 'Periodo inválido o abierto');
  if (i.comparisonStart || i.comparisonEnd) {
    const a = Date.parse(i.comparisonStart ?? ''),
      b = Date.parse(i.comparisonEnd ?? '');
    const dailyAverage =
      i.metric.includes('daily_activity_index') || i.metric === 'activity';
    if (
      !(a <= b && b < start) ||
      (!dailyAverage && Math.abs(b - a - (end - start)) >= 86400000)
    )
      reject('comparison', 'Ventanas incompatibles');
  }
  if (
    !Number.isFinite(i.value) ||
    !Number.isFinite(i.baselineValue) ||
    !(Number(i.baselineValue) > 0)
  )
    reject('baseline', 'Referencia inválida');
  if (
    (i.chart?.unit && i.chart.unit !== i.unit) ||
    (i.variationKind === 'percentage_points' && i.unit !== 'ratio') ||
    (i.metric.includes('activity_index') && i.unit !== 'index')
  )
    reject('units', 'Unidades incompatibles');
  if (
    i.variationKind === 'ratio' &&
    i.variation !== null &&
    (!Number.isFinite(i.variation) ||
      Math.abs(i.variation - (i.value / Number(i.baselineValue) - 1)) > 0.01)
  )
    reject('ratio', 'La variación no coincide con la referencia');
  if (i.type === 'unusual_day' || i.type === 'event_impact') {
    const day = i.slug.match(/\d{4}-\d{2}-\d{2}/)?.[0];
    if (
      !report?.coverage.isComplete ||
      !report.anomalies?.some(
        (a) =>
          a.day === day &&
          a.demandScore === i.value &&
          a.baseline === i.baselineValue,
      )
    )
      reject('discrepancy', 'Sin confirmación del informe mensual');
  }
  return {
    isValid: !issues.length,
    canPublishInPress: !issues.length,
    metricId: i.metric,
    methodologyVersion: i.methodologyVersion,
    coverage,
    validatedAt: at,
    issues,
  };
}

export const weights = {
  publicInterest: 0.3,
  statisticalRelevance: 0.2,
  freshness: 0.2,
  readability: 0.15,
  novelty: 0.15,
};
export function selectStories(
  items: Insight[],
  at: string,
  report?: MonthlyReport,
  {
    featured = '',
    excluded = [] as string[],
    scoring = weights,
    stableHours = 24,
  } = {},
) {
  const epoch =
    Math.floor(Date.parse(at) / (stableHours * 3600000)) *
    stableHours *
    3600000;
  function score(i: Insight) {
    return (
      Number(i.slug === featured) * 1000 +
      scoring.publicInterest * i.relevanceScore +
      scoring.statisticalRelevance * i.magnitudeScore +
      scoring.novelty * i.noveltyScore +
      scoring.freshness *
        Math.max(
          0,
          100 - Math.max(0, epoch - Date.parse(i.periodEnd)) / 86400000,
        ) +
      scoring.readability * Math.min(100, 8000 / Math.max(1, i.title.length))
    );
  }
  const sorted = items
    .filter(
      (i) =>
        !excluded.includes(i.slug) &&
        validatePressInsight(i, at, report).canPublishInPress,
    )
    .sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
  const result: Insight[] = [];
  for (const i of sorted) {
    if (
      result.some(
        (x) =>
          x.slug === i.slug ||
          x.id === i.id ||
          x.title === i.title ||
          (i.entityType === 'station' &&
            x.entityType === 'station' &&
            x.entityId === i.entityId),
      )
    )
      continue;
    if (result.filter((x) => x.type === i.type).length < 2) result.push(i);
    if (result.length === 4) break;
  }
  return result;
}
