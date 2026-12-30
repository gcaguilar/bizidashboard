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
import { lastDayOfMonth } from '../math';
import { coverageToInsightCoverage } from '../scoring';
import type { InsightCandidate } from '../types';
import { withCoverageSample, type InsightsRuleContext } from './context';
import {
  mergeDailyHistory,
  normalizeMonthlySeries,
  ratioMagnitude,
  summarizeMonthDemand,
  variationRatio,
} from './shared';

const MIN_SEASONAL_CHANGE_RATIO = 0.05;

export function seasonalChangeRule(context: InsightsRuleContext): InsightCandidate[] {
  const targetMonth = context.target.monthKey;
  const monthSuffix = targetMonth.slice(5, 7);
  const current = summarizeMonthDemand(context, targetMonth);
  if (!current || current.sampleCount < context.config.quality.minSamples) return [];

  const candidateKeys = new Set<string>();
  for (const row of normalizeMonthlySeries(context.dataset.monthlySeries)) {
    if (
      row.monthKey < targetMonth &&
      row.monthKey.slice(5, 7) === monthSuffix &&
      row.sampleCount >= context.config.quality.minSamples
    ) {
      candidateKeys.add(row.monthKey);
    }
  }
  for (const row of mergeDailyHistory(context.dataset)) {
    const key = row.day.slice(0, 7);
    if (key < targetMonth && key.slice(5, 7) === monthSuffix) {
      candidateKeys.add(key);
    }
  }

  const previousYears = Array.from(candidateKeys)
    .sort((left, right) => left.localeCompare(right))
    .map((monthKey) => summarizeMonthDemand(context, monthKey))
    .filter((summary): summary is NonNullable<typeof summary> => summary !== null)
    .filter((summary) => summary.sampleCount >= context.config.quality.minSamples);

  if (previousYears.length === 0) return [];
  const baselineAverage =
    previousYears.reduce((sum, summary) => sum + summary.demandPerDay, 0) /
    previousYears.length;
  const variation = variationRatio(
    current.demandPerDay,
    baselineAverage,
    context.config.quality.minBaselineDemand
  );
  if (variation === null) return [];
  if (
    Math.abs(variation) <
    Math.max(MIN_SEASONAL_CHANGE_RATIO, context.config.quality.repeatChangeThreshold)
  ) {
    return [];
  }

  const target = context.target;
  const sampleCount = current.sampleCount;
  const coverage = withCoverageSample(
    coverageToInsightCoverage({
      coveredDays: target.coveredDays,
      expectedDays: target.expectedDays,
      sampleCount,
      isComplete: target.isComplete,
    }),
    sampleCount
  );
  const years = previousYears.map((summary) => summary.monthKey.slice(0, 4));
  const windowLabel = `Mismo mes en ${years.join(', ')} (${previousYears.length} ${
    previousYears.length === 1 ? 'año' : 'años'
  } con datos suficientes).`;
  const windowLabelEn = `Same month in ${years.join(', ')} (${previousYears.length} ${
    previousYears.length === 1 ? 'year' : 'years'
  } with sufficient data).`;
  const percent = formatInsightRatioMagnitude(variation);
  const direction = variation >= 0 ? 'por encima' : 'por debajo';
  const percentEn = formatInsightRatioMagnitudeEn(variation);
  const directionEn = variation >= 0 ? 'above' : 'below';
  const firstPrevious = previousYears[0]?.monthKey ?? targetMonth;
  const lastPrevious = previousYears[previousYears.length - 1]?.monthKey ?? targetMonth;
  const lastDay = lastDayOfMonth(lastPrevious);

  return [
    {
      type: 'seasonal_change',
      entityType: 'network',
      entityId: context.dataset.cityId,
      entityName: context.dataset.cityId,
      title: `La actividad diaria de ${formatMonthLabel(
        targetMonth
      )} está un ${percent} ${direction} de la media histórica del mismo mes`,
      summary: `La actividad media diaria de ${formatMonthLabel(
        targetMonth
      )} es de ${formatInsightIndexValue(
        current.demandPerDay
      )}, frente a ${formatInsightIndexValue(
        baselineAverage
      )} de media en el mismo mes de ${years.join(
        ', '
      )} (${formatInsightVariation({
        variation,
        variationKind: 'ratio',
      })}). Los meses se normalizan por día con muestras.`,
      interpretation: `La diferencia estacional es del ${percent}. Se compara con la media de años anteriores con datos suficientes; la variación puede reflejar cambios de uso, meteorología o calendario y no demuestra una causa única.`,
      methodology: buildInsightMethodologyNote('seasonal_change', windowLabel),
      copyEn: {
        title: `Daily activity in ${formatInsightMonthEn(
          targetMonth
        )} is ${percentEn} ${directionEn} the historical average for the same month`,
        summary: `Average daily activity in ${formatInsightMonthEn(
          targetMonth
        )} is ${formatInsightIndexValueEn(
          current.demandPerDay
        )}, against an average of ${formatInsightIndexValueEn(
          baselineAverage
        )} in the same month in ${years.join(
          ', '
        )} (${formatInsightVariationEn({
          variation,
          variationKind: 'ratio',
        })}). Months are normalised by days with samples.`,
        interpretation: `The seasonal difference is ${percentEn}. The comparison uses the average of previous years with sufficient data; the variation may reflect changes in use, weather or calendar and does not demonstrate a single cause.`,
        methodology: buildInsightMethodologyNoteEn(
          'seasonal_change',
          windowLabelEn
        ),
        windowLabel: windowLabelEn,
      },
      metric: 'seasonal_daily_activity_index',
      value: Number(current.demandPerDay.toFixed(4)),
      baselineValue: Number(baselineAverage.toFixed(4)),
      variation,
      variationKind: 'ratio',
      unit: 'index',
      periodStart: target.startIso,
      periodEnd: target.endIso,
      comparisonStart: `${firstPrevious}-01T00:00:00.000Z`,
      comparisonEnd: lastDay ? `${lastDay}T23:59:59.999Z` : null,
      coverage,
      quality: {
        coveredDays: target.coveredDays,
        expectedDays: target.expectedDays,
        sampleCount,
        activeDays: target.coveredDays,
      },
      magnitudeScore: ratioMagnitude(variation),
      relevanceInput: 76,
      noveltyInput: 60,
      dedupeKey: `seasonal_change:${targetMonth}`,
      slugBase: `seasonal-change-${targetMonth}`,
      windowLabel,
      chart: {
        kind: 'bar',
        title: 'Actividad media diaria por año',
        titleEn: 'Average daily activity by year',
        unit: 'index',
        points: [
          ...previousYears.map((summary) => ({
            label: formatMonthLabel(summary.monthKey),
            labelEn: formatInsightMonthEn(summary.monthKey),
            value: Number(summary.demandPerDay.toFixed(2)),
          })),
          {
            label: formatMonthLabel(targetMonth),
            labelEn: formatInsightMonthEn(targetMonth),
            value: Number(current.demandPerDay.toFixed(2)),
          },
        ],
      },
    },
  ];
}
