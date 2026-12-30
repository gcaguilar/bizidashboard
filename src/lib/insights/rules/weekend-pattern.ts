import {
  buildInsightMethodologyNote,
  formatInsightDay,
  formatInsightIndexValue,
  formatInsightRatioMagnitude,
  formatInsightVariation,
} from '../copy';
import {
  buildInsightMethodologyNoteEn,
  formatInsightDayEn,
  formatInsightIndexValueEn,
  formatInsightRatioMagnitudeEn,
  formatInsightVariationEn,
} from '../copy-en';
import { dayOfWeek } from '../math';
import { coverageToInsightCoverage } from '../scoring';
import type { InsightCandidate, InsightDailyRow } from '../types';
import { withCoverageSample, type InsightsRuleContext } from './context';
import {
  isHolidayDay,
  medianOf,
  ratioMagnitude,
  variationRatio,
} from './shared';

const MIN_WEEKDAY_DAYS = 3;
const MIN_WEEKEND_DAYS = 2;
const MIN_PATTERN_CHANGE_RATIO = 0.1;

export function weekendPatternRule(context: InsightsRuleContext): InsightCandidate[] {
  const target = context.target;
  if (target.rows.length === 0) return [];

  const weekdays: InsightDailyRow[] = [];
  const weekend: InsightDailyRow[] = [];
  let excludedHolidays = 0;

  for (const row of target.rows) {
    if (isHolidayDay(row.day, context.dataset.serviceCalendar)) {
      excludedHolidays += 1;
      continue;
    }
    const weekday = dayOfWeek(row.day);
    if (weekday === null) continue;
    if (weekday === 0 || weekday === 6) weekend.push(row);
    else weekdays.push(row);
  }

  if (weekdays.length < MIN_WEEKDAY_DAYS || weekend.length < MIN_WEEKEND_DAYS) {
    return [];
  }

  const weekdayMedian = medianOf(weekdays.map((row) => row.demandScore));
  const weekendMedian = medianOf(weekend.map((row) => row.demandScore));
  const variation = variationRatio(
    weekendMedian,
    weekdayMedian,
    context.config.quality.minBaselineDemand
  );
  if (variation === null) return [];
  const minimumChange = Math.max(
    MIN_PATTERN_CHANGE_RATIO,
    context.config.quality.repeatChangeThreshold
  );
  if (Math.abs(variation) < minimumChange) return [];

  const usedRows = [...weekdays, ...weekend];
  const usedDays = usedRows.length;
  const sampleCount = usedRows.reduce((sum, row) => sum + row.sampleCount, 0);
  if (sampleCount < context.config.quality.minSamples) return [];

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
  const moreOrLess =
    variation > 0 ? 'más' : 'menos';
  const title = `El fin de semana tiene un ${percent} ${moreOrLess} de actividad diaria que los laborables`;
  const holidayNote =
    excludedHolidays > 0
      ? ` Se excluyeron ${excludedHolidays} ${
          excludedHolidays === 1 ? 'festivo' : 'festivos'
        } del calendario configurado.`
      : '';
  const holidayNoteEn =
    excludedHolidays > 0
      ? ` ${excludedHolidays} ${
          excludedHolidays === 1 ? 'holiday was' : 'holidays were'
        } excluded from the configured calendar.`
      : '';
  const moreOrLessEn = variation > 0 ? 'more' : 'less';
  const titleEn = `Weekends have ${formatInsightRatioMagnitudeEn(
    variation
  )} ${moreOrLessEn} daily activity than weekdays`;

  return [
    {
      type: 'weekend_pattern',
      entityType: 'network',
      entityId: context.dataset.cityId,
      entityName: context.dataset.cityId,
      title,
      summary: `La mediana de actividad diaria en fin de semana es de ${formatInsightIndexValue(
        weekendMedian
      )}, frente a ${formatInsightIndexValue(
        weekdayMedian
      )} en laborables (${formatInsightVariation({
        variation,
        variationKind: 'ratio',
      })}). La comparación usa la mediana diaria, no totales semanales, y ${formatInsightDay(
        target.startDay
      )}–${formatInsightDay(target.endDay)}.${holidayNote}`,
      interpretation: `El patrón muestra una actividad diaria un ${percent} ${moreOrLess} en fin de semana. La mediana reduce el efecto de días extremos; el resultado describe el patrón observado y no fija una causa.`,
      methodology: buildInsightMethodologyNote(
        'weekend_pattern',
        `Se usaron ${weekdays.length} días laborables y ${weekend.length} días de fin de semana.${holidayNote}`
      ),
      copyEn: {
        title: titleEn,
        summary: `The median daily activity at weekends is ${formatInsightIndexValueEn(
          weekendMedian
        )}, against ${formatInsightIndexValueEn(
          weekdayMedian
        )} on weekdays (${formatInsightVariationEn({
          variation,
          variationKind: 'ratio',
        })}). The comparison uses the daily median, not weekly totals, and ${formatInsightDayEn(
          target.startDay
        )}–${formatInsightDayEn(target.endDay)}.${holidayNoteEn}`,
        interpretation: `The pattern shows ${formatInsightRatioMagnitudeEn(
          variation
        )} ${moreOrLessEn} daily activity at weekends. The median reduces the effect of extreme days; the result describes the observed pattern and does not establish a cause.`,
        methodology: buildInsightMethodologyNoteEn(
          'weekend_pattern',
          `We used ${weekdays.length} weekdays and ${weekend.length} weekend days.${holidayNoteEn}`
        ),
      },
      metric: 'weekend_weekday_activity_gap',
      value: Number(weekendMedian.toFixed(2)),
      baselineValue: Number(weekdayMedian.toFixed(2)),
      variation,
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
        sampleCount,
        activeDays: usedDays,
      },
      magnitudeScore: ratioMagnitude(variation),
      relevanceInput: 74,
      noveltyInput: 62,
      dedupeKey: `weekend_pattern:${target.monthKey}`,
      slugBase: `weekend-pattern-${target.monthKey}`,
      chart: {
        kind: 'bar',
        title: 'Mediana de actividad diaria',
        titleEn: 'Median daily activity',
        unit: 'index',
        points: [
          {
            label: 'Laborables',
            labelEn: 'Weekdays',
            value: Number(weekdayMedian.toFixed(2)),
          },
          {
            label: 'Fin de semana',
            labelEn: 'Weekends',
            value: Number(weekendMedian.toFixed(2)),
          },
        ],
      },
    },
  ];
}
