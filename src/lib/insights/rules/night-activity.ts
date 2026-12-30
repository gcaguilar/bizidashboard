import {
  buildInsightMethodologyNote,
  describeInsightVariation,
  formatInsightPercent,
  formatInsightVariation,
} from '../copy';
import {
  buildInsightMethodologyNoteEn,
  describeInsightVariationEn,
  formatInsightPercentEn,
  formatInsightVariationEn,
} from '../copy-en';
import { clamp } from '../math';
import { coverageToInsightCoverage } from '../scoring';
import type { InsightCandidate, InsightHourlySignalRow } from '../types';
import { periodCoveragePasses, type InsightsRuleContext } from './context';
import { absoluteMagnitude, formatHour, normalizeHourlySignals } from './shared';

// El reparto nocturno solo es interpretable si están representadas todas las
// franjas locales del día; con menos horas un hueco de noche falsearía el share.
const MIN_SIGNAL_HOURS = 24;
const NIGHT_START_HOUR = 22;
const NIGHT_END_HOUR = 6;

function isNightHour(hour: number): boolean {
  return hour >= NIGHT_START_HOUR || hour < NIGHT_END_HOUR;
}

function summarizeSignals(rows: readonly InsightHourlySignalRow[]): {
  total: number;
  night: number;
  sampleCount: number;
  share: number;
} | null {
  const representedHours = new Set(rows.map((row) => row.hour));
  if (
    rows.length < MIN_SIGNAL_HOURS ||
    representedHours.size < MIN_SIGNAL_HOURS
  ) {
    return null;
  }
  let total = 0;
  let night = 0;
  let sampleCount = 0;
  for (const row of rows) {
    const movement = Math.max(0, row.departures) + Math.max(0, row.arrivals);
    total += movement;
    if (isNightHour(row.hour)) night += movement;
    sampleCount += row.sampleCount;
  }
  if (total <= 0) return null;
  return { total, night, sampleCount, share: night / total };
}

export function nightActivityRule(context: InsightsRuleContext): InsightCandidate[] {
  const currentRows = normalizeHourlySignals(context.dataset.hourlySignalsCurrent);
  const current = summarizeSignals(currentRows);
  if (!current || current.sampleCount < context.config.quality.minSamples) {
    return [];
  }
  const referenceRows = normalizeHourlySignals(context.dataset.hourlySignalsReference);
  const reference = summarizeSignals(referenceRows);
  const comparableReference =
    reference &&
    reference.sampleCount >= context.config.quality.minSamples &&
    context.reference &&
    periodCoveragePasses(context.reference, context.config)
      ? reference
      : null;
  const shareVariation = comparableReference
    ? Number((current.share - comparableReference.share).toFixed(4))
    : null;
  const target = context.target;
  const coverage = coverageToInsightCoverage({
    coveredDays: target.coveredDays,
    expectedDays: target.expectedDays,
    sampleCount: current.sampleCount,
    isComplete: target.isComplete,
  });

  const shareText = formatInsightPercent(current.share);
  const variationText =
    shareVariation !== null
      ? ` (${formatInsightVariation({
          variation: shareVariation,
          variationKind: 'percentage_points',
        })} frente al mes anterior)`
      : '';
  const title =
    shareVariation !== null && Math.abs(shareVariation) >= 0.01
      ? `La actividad nocturna supone el ${shareText} del movimiento estimado (${describeInsightVariation(
          { variation: shareVariation, variationKind: 'percentage_points' }
        )} que el mes anterior)`
      : `La actividad nocturna supone el ${shareText} del movimiento estimado de la red`;
  const shareTextEn = formatInsightPercentEn(current.share);
  const variationTextEn =
    shareVariation !== null
      ? ` (${formatInsightVariationEn({
          variation: shareVariation,
          variationKind: 'percentage_points',
        })} compared with the previous month)`
      : '';
  const titleEn =
    shareVariation !== null && Math.abs(shareVariation) >= 0.01
      ? `Night activity accounts for ${shareTextEn} of estimated movement (${describeInsightVariationEn(
          { variation: shareVariation, variationKind: 'percentage_points' }
        )} the previous month)`
      : `Night activity accounts for ${shareTextEn} of the network’s estimated movement`;
  const referenceChart = new Map(referenceRows.map((row) => [row.hour, row]));
  const magnitude =
    shareVariation !== null
      ? absoluteMagnitude(shareVariation, 0.15)
      : clamp(35 + current.share * 200, 30, 80);

  return [
    {
      type: 'night_activity',
      entityType: 'network',
      entityId: context.dataset.cityId,
      entityName: context.dataset.cityId,
      title,
      summary: `Entre las 22:00 y las 05:59 se concentra el ${shareText} del movimiento neto estimado de la red (${current.night.toLocaleString(
        'es-ES'
      )} de ${current.total.toLocaleString(
        'es-ES'
      )} unidades agregadas de salidas y llegadas)${variationText}. Se excluyen las horas sin muestras.`,
      interpretation:
        'La actividad nocturna es una proporción del movimiento estimado a partir de cambios agregados de bicis y anclajes; no representa viajes individuales observados. Una variación en puntos porcentuales no identifica por sí sola una causa.',
      methodology: buildInsightMethodologyNote('night_activity'),
      copyEn: {
        title: titleEn,
        summary: `Between 22:00 and 05:59, ${shareTextEn} of the network’s estimated net movement is concentrated (${current.night.toLocaleString(
          'en-US'
        )} of ${current.total.toLocaleString(
          'en-US'
        )} aggregated departure and arrival units)${variationTextEn}. Hours without samples are excluded.`,
        interpretation:
          'Night activity is a share of estimated movement derived from aggregated bike and dock changes; it does not represent individually observed trips. A change in percentage points does not on its own identify a cause.',
        methodology: buildInsightMethodologyNoteEn('night_activity'),
      },
      metric: 'night_activity_share',
      value: Number(current.share.toFixed(4)),
      baselineValue:
        comparableReference !== null ? Number(comparableReference.share.toFixed(4)) : null,
      variation: shareVariation,
      variationKind: 'percentage_points',
      unit: 'ratio',
      periodStart: target.startIso,
      periodEnd: target.endIso,
      comparisonStart: comparableReference ? context.reference?.startIso ?? null : null,
      comparisonEnd: comparableReference ? context.reference?.endIso ?? null : null,
      coverage,
      quality: {
        coveredDays: target.coveredDays,
        expectedDays: target.expectedDays,
        sampleCount: current.sampleCount,
        activeDays: target.coveredDays,
      },
      magnitudeScore: magnitude,
      relevanceInput: 70,
      noveltyInput: shareVariation !== null ? 55 + magnitude * 0.3 : 55,
      dedupeKey: `night_activity:${target.monthKey}`,
      slugBase: `night-activity-${target.monthKey}`,
      chart: {
        kind: 'bar',
        title: 'Movimiento neto estimado por hora (salidas + llegadas)',
        titleEn: 'Estimated net movement per hour (departures + arrivals)',
        unit: 'count',
        points: currentRows.map((row) => {
          const movement = Math.round(Math.max(0, row.departures) + Math.max(0, row.arrivals));
          const ref = referenceChart.get(row.hour);
          return {
            label: formatHour(row.hour),
            value: movement,
            baseline: ref
              ? Math.round(Math.max(0, ref.departures) + Math.max(0, ref.arrivals))
              : null,
          };
        }),
      },
    },
  ];
}
