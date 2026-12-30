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
  formatInsightDayEn,
  formatInsightDayLongEn,
  formatInsightIndexValueEn,
  formatInsightRatioMagnitudeEn,
  formatInsightShortDayEn,
  formatInsightVariationEn,
} from '../copy-en';
import { addDays, roundTo } from '../math';
import { coverageToInsightCoverage } from '../scoring';
import type { InsightCandidate, InsightDailyRow } from '../types';
import type { InsightsRuleContext } from './context';
import { mergeDailyHistory, variationRatio } from './shared';

const RECORD_WINDOW_DAYS = 365;
const MIN_PRIOR_DAYS = 14;

type RecordWindow = {
  windowRows: InsightDailyRow[];
  targetRows: InsightDailyRow[];
  previousRows: InsightDailyRow[];
  windowStartDay: string;
  windowEndDay: string;
};

function buildRecordWindow(context: InsightsRuleContext): RecordWindow | null {
  const target = context.target;
  if (!target.endDay || !target.startDay) return null;
  const windowEndDay = target.endDay;
  const windowStartDay = addDays(windowEndDay, -(RECORD_WINDOW_DAYS - 1));
  if (!windowStartDay) return null;

  const history = mergeDailyHistory(context.dataset).filter(
    (row) => row.day >= windowStartDay && row.day <= windowEndDay
  );
  const targetRows = history.filter(
    (row) => row.day >= target.startDay && row.day <= target.endDay
  );
  const previousRows = history.filter((row) => row.day < target.startDay);

  if (targetRows.length === 0 || previousRows.length < MIN_PRIOR_DAYS) {
    return null;
  }

  return {
    windowRows: history,
    targetRows,
    previousRows,
    windowStartDay,
    windowEndDay,
  };
}

function windowLabelFor(window: RecordWindow): string {
  return `Ventana de ${RECORD_WINDOW_DAYS} días: ${formatInsightDay(
    window.windowStartDay
  )} a ${formatInsightDay(window.windowEndDay)} (${window.windowRows.length} días con datos).`;
}

function windowLabelForEn(window: RecordWindow): string {
  return `Window of ${RECORD_WINDOW_DAYS} days: ${formatInsightDayEn(
    window.windowStartDay
  )} to ${formatInsightDayEn(window.windowEndDay)} (${window.windowRows.length} days with data).`;
}

function maxRow(rows: readonly InsightDailyRow[]): InsightDailyRow | null {
  let best: InsightDailyRow | null = null;
  for (const row of rows) {
    if (!best || row.demandScore > best.demandScore) best = row;
    else if (best && row.demandScore === best.demandScore && row.day < best.day) best = row;
  }
  return best;
}

export function activityRecordRule(context: InsightsRuleContext): InsightCandidate[] {
  const window = buildRecordWindow(context);
  if (!window) return [];

  const targetBest = maxRow(window.targetRows);
  const previousBest = maxRow(window.previousRows);
  if (!targetBest || !previousBest) return [];
  // Un récord exige superar el máximo anterior de la ventana; un empate no es
  // un récord nuevo.
  if (targetBest.demandScore <= previousBest.demandScore) return [];

  const target = context.target;
  const variation = variationRatio(targetBest.demandScore, previousBest.demandScore, 0);
  if (variation === null) return [];

  const coverage = coverageToInsightCoverage({
    coveredDays: target.coveredDays,
    expectedDays: target.expectedDays,
    sampleCount: targetBest.sampleCount,
    isComplete: target.isComplete,
  });

  const label = formatInsightDayLong(targetBest.day);
  const percent = formatInsightRatioMagnitude(variation);
  const windowLabel = windowLabelFor(window);
  const labelEn = formatInsightDayLongEn(targetBest.day);
  const windowLabelEn = windowLabelForEn(window);

  return [
    {
      type: 'activity_record',
      entityType: 'network',
      entityId: context.dataset.cityId,
      entityName: context.dataset.cityId,
      title: `Récord de actividad: el ${label} fue el día de mayor movimiento de la ventana`,
      summary: `El ${label} se registró un índice de actividad de ${formatInsightIndexValue(
        targetBest.demandScore
      )}, frente al máximo anterior de ${formatInsightIndexValue(
        previousBest.demandScore
      )} del ${formatInsightDayLong(previousBest.day)} (${formatInsightVariation({
        variation,
        variationKind: 'ratio',
      })}). ${windowLabel}`,
      interpretation: `El día supera en un ${percent} el mejor registro previo de la ventana analizada. La comparación se limita a los días con muestras disponibles y no identifica por sí sola la causa del pico.`,
      methodology: buildInsightMethodologyNote('activity_record', windowLabel),
      copyEn: {
        title: `Activity record: ${labelEn} was the busiest day of the window`,
        summary: `On ${labelEn}, the activity index was ${formatInsightIndexValueEn(
          targetBest.demandScore
        )}, against the previous maximum of ${formatInsightIndexValueEn(
          previousBest.demandScore
        )} on ${formatInsightDayLongEn(
          previousBest.day
        )} (${formatInsightVariationEn({
          variation,
          variationKind: 'ratio',
        })}). ${windowLabelEn}`,
        interpretation: `The day is ${formatInsightRatioMagnitudeEn(
          variation
        )} above the best previous record in the analysed window. The comparison is limited to days with available samples and does not on its own identify the cause of the peak.`,
        methodology: buildInsightMethodologyNoteEn('activity_record', windowLabelEn),
        windowLabel: windowLabelEn,
      },
      metric: 'daily_activity_record',
      value: roundTo(targetBest.demandScore, 2),
      baselineValue: roundTo(previousBest.demandScore, 2),
      variation,
      variationKind: 'ratio',
      unit: 'index',
      periodStart: target.startIso,
      periodEnd: target.endIso,
      comparisonStart: context.reference?.startIso ?? null,
      comparisonEnd: context.reference?.endIso ?? null,
      coverage,
      quality: {
        coveredDays: target.coveredDays,
        expectedDays: target.expectedDays,
        sampleCount: targetBest.sampleCount,
        activeDays: target.coveredDays,
      },
      magnitudeScore: Math.max(45, Math.min(100, 40 + Math.abs(variation) * 100)),
      relevanceInput: 85,
      noveltyInput: 90,
      dedupeKey: `activity_record:${target.monthKey}`,
      slugBase: `activity-record-${targetBest.day}`,
      windowLabel,
      chart: {
        kind: 'line',
        title: 'Índice de actividad diario del mes',
        titleEn: 'Daily activity index for the month',
        unit: 'index',
        points: window.targetRows.map((row) => ({
          label: formatInsightDay(row.day).slice(0, 5),
          labelEn: formatInsightShortDayEn(row.day),
          value: roundTo(row.demandScore, 1),
        })),
      },
    },
  ];
}

export function availabilityRecordRule(context: InsightsRuleContext): InsightCandidate[] {
  const window = buildRecordWindow(context);
  if (!window) return [];

  const withBalance = (rows: readonly InsightDailyRow[]) =>
    rows.filter(
      (row) =>
        Number.isFinite(row.balanceIndex) &&
        row.balanceIndex !== undefined &&
        row.sampleCount > 0
    );
  const targetRows = withBalance(window.targetRows);
  const previousRows = withBalance(window.previousRows);
  if (targetRows.length === 0 || previousRows.length < MIN_PRIOR_DAYS) return [];

  let targetBest: InsightDailyRow | null = null;
  for (const row of targetRows) {
    if (!targetBest || (row.balanceIndex ?? 0) > (targetBest.balanceIndex ?? 0)) {
      targetBest = row;
    } else if (
      row.balanceIndex === targetBest.balanceIndex &&
      row.day < targetBest.day
    ) {
      targetBest = row;
    }
  }
  let previousBest: InsightDailyRow | null = null;
  for (const row of previousRows) {
    if (!previousBest || (row.balanceIndex ?? 0) > (previousBest.balanceIndex ?? 0)) {
      previousBest = row;
    }
  }
  if (!targetBest || !previousBest) return [];

  const targetValue = roundTo((targetBest.balanceIndex ?? 0) * 100, 2);
  const baselineValue = roundTo((previousBest.balanceIndex ?? 0) * 100, 2);
  if (targetValue <= baselineValue) return [];

  const target = context.target;
  const difference = roundTo(targetValue - baselineValue, 2);
  const coverage = coverageToInsightCoverage({
    coveredDays: target.coveredDays,
    expectedDays: target.expectedDays,
    sampleCount: targetBest.sampleCount,
    isComplete: target.isComplete,
  });
  const label = formatInsightDayLong(targetBest.day);
  const windowLabel = windowLabelFor(window);
  const labelEn = formatInsightDayLongEn(targetBest.day);
  const windowLabelEn = windowLabelForEn(window);
  const chartPoints = window.targetRows
    .filter((row) => Number.isFinite(row.balanceIndex) && row.balanceIndex !== undefined)
    .map((row) => ({
      label: formatInsightDay(row.day).slice(0, 5),
      labelEn: formatInsightShortDayEn(row.day),
      value: roundTo((row.balanceIndex ?? 0) * 100, 1),
    }));

  return [
    {
      type: 'availability_record',
      entityType: 'network',
      entityId: context.dataset.cityId,
      entityName: context.dataset.cityId,
      title: `Mejor equilibrio de disponibilidad: el ${label} encabeza la ventana analizada`,
      summary: `El ${label} alcanzó un índice de equilibrio de ${formatInsightIndexValue(
        targetValue
      )} sobre 100, frente al máximo anterior de ${formatInsightIndexValue(
        baselineValue
      )} del ${formatInsightDayLong(
        previousBest.day
      )} (+${formatInsightIndexValue(difference)} puntos de índice). ${windowLabel}`,
      interpretation:
        'El índice de equilibrio resume cuánto se acerca la ocupación media diaria al 50% (ni vacía ni llena). Un valor más alto indica un reparto más equilibrado ese día, no que cada estación tuviera bicis y huecos en todo momento.',
      methodology: buildInsightMethodologyNote('availability_record', windowLabel),
      copyEn: {
        title: `Best availability balance: ${labelEn} leads the analysed window`,
        summary: `On ${labelEn}, the balance index reached ${formatInsightIndexValueEn(
          targetValue
        )} out of 100, against the previous maximum of ${formatInsightIndexValueEn(
          baselineValue
        )} on ${formatInsightDayLongEn(
          previousBest.day
        )} (+${formatInsightIndexValueEn(difference)} index points). ${windowLabelEn}`,
        interpretation:
          'The balance index summarises how close average daily occupancy is to 50% (neither empty nor full). A higher value indicates a more balanced distribution on that day, not that every station had bikes and free docks at all times.',
        methodology: buildInsightMethodologyNoteEn(
          'availability_record',
          windowLabelEn
        ),
        windowLabel: windowLabelEn,
      },
      metric: 'balance_index_record_100',
      value: targetValue,
      baselineValue,
      variation: difference,
      variationKind: 'absolute',
      unit: 'index',
      periodStart: target.startIso,
      periodEnd: target.endIso,
      comparisonStart: context.reference?.startIso ?? null,
      comparisonEnd: context.reference?.endIso ?? null,
      coverage,
      quality: {
        coveredDays: target.coveredDays,
        expectedDays: target.expectedDays,
        sampleCount: targetBest.sampleCount,
        activeDays: target.coveredDays,
      },
      magnitudeScore: Math.max(45, Math.min(100, 40 + Math.abs(difference) * 4)),
      relevanceInput: 80,
      noveltyInput: 85,
      dedupeKey: `availability_record:${target.monthKey}`,
      slugBase: `availability-record-${targetBest.day}`,
      windowLabel,
      chart:
        chartPoints.length > 0
          ? {
              kind: 'line',
              title: 'Índice de equilibrio diario (0-100)',
              titleEn: 'Daily balance index (0-100)',
              unit: 'index',
              points: chartPoints,
            }
          : null,
    },
  ];
}
