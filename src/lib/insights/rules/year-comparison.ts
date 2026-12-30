import {
  buildInsightMethodologyNote,
  formatInsightIndexValue,
  formatInsightMonth as formatMonthLabel,
  formatInsightRatioMagnitude,
  formatInsightVariation,
} from '../copy';
import {
  buildInsightMethodologyNoteEn,
  formatInsightIndexValueEn,
  formatInsightMonthEn,
  formatInsightRatioMagnitudeEn,
  formatInsightVariationEn,
} from '../copy-en';
import { roundTo } from '../math';
import { coverageToInsightCoverage } from '../scoring';
import type { InsightCandidate } from '../types';
import {
  getMonthPeriod,
  withCoverageSample,
  type InsightsRuleContext,
} from './context';
import {
  buildEquivalentMonthComparison,
  previousYearMonthKey,
  ratioMagnitude,
  summarizeMonthDemand,
  variationRatio,
} from './shared';

const MIN_YEAR_CHANGE_RATIO = 0.03;

type ComparisonValues = {
  targetPerDay: number;
  referencePerDay: number;
  targetSampleCount: number;
  referenceSampleCount: number;
  comparisonStart: string | null;
  comparisonEnd: string | null;
  modeLabel: string;
  modeLabelEn: string;
};

function resolveYearComparison(
  context: InsightsRuleContext,
  targetMonth: string,
  previousMonth: string
): ComparisonValues | null {
  const previousPeriod = getMonthPeriod(context.dataset, previousMonth, context.nowIso);
  if (previousPeriod.coveredDays > 0) {
    const compared = buildEquivalentMonthComparison(
      context.target,
      previousPeriod,
      context.config.quality
    );
    if (compared.comparable && compared.targetPerDay !== null && compared.referencePerDay !== null) {
      if (
        compared.targetSampleCount < context.config.quality.minSamples ||
        compared.referenceSampleCount < context.config.quality.minSamples
      ) {
        return null;
      }
      return {
        targetPerDay: compared.targetPerDay,
        referencePerDay: compared.referencePerDay,
        targetSampleCount: compared.targetSampleCount,
        referenceSampleCount: compared.referenceSampleCount,
        comparisonStart: compared.comparisonStart,
        comparisonEnd: compared.comparisonEnd,
        modeLabel:
          compared.mode === 'full-months'
            ? 'ambos meses completos normalizados por día con muestras'
            : 'mismos días del mes presentes en ambos periodos',
        modeLabelEn:
          compared.mode === 'full-months'
            ? 'both months complete and normalised by days with samples'
            : 'the same calendar days present in both periods',
      };
    }
    // Si el mes anterior tiene filas diarias pero no cobertura equivalente, no
    // se usa la serie mensual para evitar comparar periodos incomparables.
    return null;
  }

  const current = summarizeMonthDemand(context, targetMonth);
  const previous = summarizeMonthDemand(context, previousMonth);
  if (
    !current ||
    !previous ||
    current.sampleCount < context.config.quality.minSamples ||
    previous.sampleCount < context.config.quality.minSamples
  ) {
    return null;
  }
  const previousDays = previous.expectedDays;
  const previousEnd = String(previousDays).padStart(2, '0');
  return {
    targetPerDay: current.demandPerDay,
    referencePerDay: previous.demandPerDay,
    targetSampleCount: current.sampleCount,
    referenceSampleCount: previous.sampleCount,
    comparisonStart: `${previousMonth}-01T00:00:00.000Z`,
    comparisonEnd: `${previousMonth}-${previousEnd}T23:59:59.999Z`,
    modeLabel: `ambos meses normalizados por sus días (${previousMonth})`,
    modeLabelEn: `both months normalised by their days (${previousMonth})`,
  };
}

export function yearComparisonRule(context: InsightsRuleContext): InsightCandidate[] {
  const targetMonth = context.target.monthKey;
  const previousMonth = previousYearMonthKey(targetMonth);
  if (!previousMonth) return [];

  const compared = resolveYearComparison(context, targetMonth, previousMonth);
  if (!compared) return [];
  const variation = variationRatio(
    compared.targetPerDay,
    compared.referencePerDay,
    context.config.quality.minBaselineDemand
  );
  if (variation === null) return [];
  if (
    Math.abs(variation) <
    Math.max(MIN_YEAR_CHANGE_RATIO, context.config.quality.repeatChangeThreshold)
  ) {
    return [];
  }

  const target = context.target;
  const sampleCount = compared.targetSampleCount;
  const coverage = withCoverageSample(
    coverageToInsightCoverage({
      coveredDays: target.coveredDays,
      expectedDays: target.expectedDays,
      sampleCount,
      isComplete: target.isComplete,
    }),
    sampleCount
  );
  const percent = formatInsightRatioMagnitude(variation);
  const moreOrLess = variation >= 0 ? 'más' : 'menos';
  const windowLabel = `Mismo mes del año anterior (${formatMonthLabel(previousMonth)})`;
  const targetLabel = formatMonthLabel(targetMonth);
  const previousLabel = formatMonthLabel(previousMonth);
  const percentEn = formatInsightRatioMagnitudeEn(variation);
  const higherOrLower = variation >= 0 ? 'higher' : 'lower';
  const windowLabelEn = `Same month of the previous year (${formatInsightMonthEn(
    previousMonth
  )})`;
  const targetLabelEn = formatInsightMonthEn(targetMonth);
  const previousLabelEn = formatInsightMonthEn(previousMonth);

  return [
    {
      type: 'year_comparison',
      entityType: 'network',
      entityId: context.dataset.cityId,
      entityName: context.dataset.cityId,
      title: `La actividad diaria de ${targetLabel} es un ${percent} ${moreOrLess} que en ${previousLabel}`,
      summary: `La actividad media diaria de ${targetLabel} es de ${formatInsightIndexValue(
        compared.targetPerDay
      )}, frente a ${formatInsightIndexValue(
        compared.referencePerDay
      )} en ${previousLabel} (${formatInsightVariation({
        variation,
        variationKind: 'ratio',
      })}). La comparación se normaliza por días con muestras para no mezclar meses de distinta duración.`,
      interpretation: `La diferencia interanual es del ${percent}. El cálculo ajusta por duración del mes y excluye días sin muestras; la variación puede deberse a múltiples factores y no demuestra una causa concreta.`,
      methodology: buildInsightMethodologyNote(
        'year_comparison',
        `Modo de comparación: ${compared.modeLabel}.`
      ),
      copyEn: {
        title: `Daily activity in ${targetLabelEn} is ${percentEn} ${higherOrLower} than in ${previousLabelEn}`,
        summary: `Average daily activity in ${targetLabelEn} is ${formatInsightIndexValueEn(
          compared.targetPerDay
        )}, against ${formatInsightIndexValueEn(
          compared.referencePerDay
        )} in ${previousLabelEn} (${formatInsightVariationEn({
          variation,
          variationKind: 'ratio',
        })}). The comparison is normalised by days with samples so that months of different length are not mixed.`,
        interpretation: `The year-on-year difference is ${percentEn}. The calculation adjusts for month length and excludes days without samples; the variation may be due to multiple factors and does not prove a specific cause.`,
        methodology: buildInsightMethodologyNoteEn(
          'year_comparison',
          `Comparison mode: ${compared.modeLabelEn}.`
        ),
        windowLabel: windowLabelEn,
      },
      metric: 'year_over_year_daily_activity_index',
      value: roundTo(compared.targetPerDay, 4),
      baselineValue: roundTo(compared.referencePerDay, 4),
      variation,
      variationKind: 'ratio',
      unit: 'index',
      periodStart: target.startIso,
      periodEnd: target.endIso,
      comparisonStart: compared.comparisonStart,
      comparisonEnd: compared.comparisonEnd,
      coverage,
      quality: {
        coveredDays: target.coveredDays,
        expectedDays: target.expectedDays,
        sampleCount,
        activeDays: target.coveredDays,
      },
      magnitudeScore: ratioMagnitude(variation),
      relevanceInput: 74,
      noveltyInput: 58,
      dedupeKey: `year_comparison:${targetMonth}`,
      slugBase: `year-comparison-${targetMonth}`,
      windowLabel,
      chart: {
        kind: 'bar',
        title: 'Actividad media diaria interanual',
        titleEn: 'Year-on-year average daily activity',
        unit: 'index',
        points: [
          {
            label: previousLabel,
            labelEn: previousLabelEn,
            value: Number(compared.referencePerDay.toFixed(2)),
          },
          {
            label: targetLabel,
            labelEn: targetLabelEn,
            value: Number(compared.targetPerDay.toFixed(2)),
          },
        ],
      },
    },
  ];
}
