import {
  buildInsightMethodologyNote,
  formatInsightDay,
  formatInsightDayLong,
  formatInsightIndexValue,
  formatInsightRatioMagnitude,
  formatInsightVariation,
} from '../copy';
import {
  buildInsightMethodologyNoteEn,
  formatInsightDayLongEn,
  formatInsightIndexValueEn,
  formatInsightRatioMagnitudeEn,
  formatInsightShortDayEn,
  formatInsightVariationEn,
} from '../copy-en';
import { coverageToInsightCoverage } from '../scoring';
import type { InsightCandidate } from '../types';
import type { InsightsRuleContext } from './context';
import { detectWeekdayAnomalies, ratioMagnitude } from './shared';

const MAX_ANOMALIES = 4;

export function unusualDayRule(context: InsightsRuleContext): InsightCandidate[] {
  const target = context.target;
  if (target.rows.length === 0) return [];
  const anomalies = detectWeekdayAnomalies(target.rows)
    .filter((anomaly) => anomaly.sampleCount >= context.config.quality.minSamples)
    .slice(0, MAX_ANOMALIES);

  return anomalies.map((anomaly) => {
    const label = formatInsightDayLong(anomaly.day);
    const percent = formatInsightRatioMagnitude(anomaly.deviationRatio);
    const directionLabel =
      anomaly.direction === 'up' ? 'por encima' : 'por debajo';
    const coverage = coverageToInsightCoverage({
      coveredDays: target.coveredDays,
      expectedDays: target.expectedDays,
      sampleCount: anomaly.sampleCount,
      isComplete: target.isComplete,
    });
    const zText =
      anomaly.zScore !== null
        ? ` El z-score robusto es ${anomaly.zScore.toFixed(2)} (umbral 2,5).`
        : ' La dispersión del día de la semana era cero, así que se aplica el umbral alternativo del 35%.';
    const labelEn = formatInsightDayLongEn(anomaly.day);
    const directionLabelEn = anomaly.direction === 'up' ? 'above' : 'below';
    const zTextEn =
      anomaly.zScore !== null
        ? ` The robust z-score is ${anomaly.zScore.toFixed(2)} (threshold 2.5).`
        : ' The weekday dispersion was zero, so the alternative 35% threshold is applied.';

    return {
      type: 'unusual_day',
      entityType: 'network',
      entityId: context.dataset.cityId,
      entityName: context.dataset.cityId,
      title: `El ${label} tuvo un uso ${percent} ${directionLabel} de lo habitual`,
      summary: `El índice de actividad del ${label} fue de ${formatInsightIndexValue(
        anomaly.demandScore
      )}, frente a una mediana de ${formatInsightIndexValue(
        anomaly.baseline
      )} para su mismo día de la semana (${formatInsightVariation({
        variation: anomaly.deviationRatio,
        variationKind: 'ratio',
      })}). La comparación usa días con muestras del mes.`,
      interpretation: `El día se aleja de la mediana de su día de la semana en un ${percent}. Es una señal estadística de atipicidad; no identifica por sí sola la causa del cambio.${zText}`,
      methodology: buildInsightMethodologyNote('unusual_day'),
      copyEn: {
        title: `Usage on ${labelEn} was ${formatInsightRatioMagnitudeEn(
          anomaly.deviationRatio
        )} ${directionLabelEn} usual`,
        summary: `The activity index on ${labelEn} was ${formatInsightIndexValueEn(
          anomaly.demandScore
        )}, against a median of ${formatInsightIndexValueEn(
          anomaly.baseline
        )} for the same weekday (${formatInsightVariationEn({
          variation: anomaly.deviationRatio,
          variationKind: 'ratio',
        })}). The comparison uses days with samples in the month.`,
        interpretation: `The day deviates from the median for its weekday by ${formatInsightRatioMagnitudeEn(
          anomaly.deviationRatio
        )}. This is a statistical signal of unusualness; it does not on its own identify the cause of the change.${zTextEn}`,
        methodology: buildInsightMethodologyNoteEn('unusual_day'),
      },
      metric: 'daily_activity_anomaly',
      value: Number(anomaly.demandScore.toFixed(2)),
      baselineValue: anomaly.baseline,
      variation: anomaly.deviationRatio,
      variationKind: 'ratio',
      unit: 'index',
      periodStart: target.startIso,
      periodEnd: target.endIso,
      comparisonStart: null,
      comparisonEnd: null,
      coverage,
      quality: {
        coveredDays: target.coveredDays,
        expectedDays: target.expectedDays,
        sampleCount: anomaly.sampleCount,
        activeDays: target.coveredDays,
      },
      magnitudeScore: ratioMagnitude(anomaly.deviationRatio),
      relevanceInput: 80,
      noveltyInput: 78,
      dedupeKey: `unusual_day:${anomaly.day}`,
      slugBase: `unusual-day-${anomaly.day}`,
      chart: {
        kind: 'line',
        title: 'Índice de actividad diario del mes',
        titleEn: 'Daily activity index for the month',
        unit: 'index',
        points: target.rows.map((row) => ({
          label: formatInsightDay(row.day).slice(0, 5),
          labelEn: formatInsightShortDayEn(row.day),
          value: Number(row.demandScore.toFixed(1)),
        })),
      },
    } satisfies InsightCandidate;
  });
}
