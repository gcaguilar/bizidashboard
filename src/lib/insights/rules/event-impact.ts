import {
  buildInsightMethodologyNote,
  formatInsightDay,
  formatInsightDayLong,
  formatInsightIndexValue,
  formatInsightRatioMagnitude,
  formatInsightVariation,
} from '../copy';
import {
  buildEventImpactWindowLabelEn,
  buildInsightMethodologyNoteEn,
  formatInsightDayEn,
  formatInsightDayLongEn,
  formatInsightIndexValueEn,
  formatInsightRatioMagnitudeEn,
  formatInsightVariationEn,
  translateEventKindLabelEn,
} from '../copy-en';
import {
  buildEventImpactWindowLabel,
  collectEventImpactCalendar,
  findEventImpactEntryForDay,
} from '../event-links';
import { coverageToInsightCoverage } from '../scoring';
import type { InsightCandidate } from '../types';
import { withCoverageSample, type InsightsRuleContext } from './context';
import { detectWeekdayAnomalies, ratioMagnitude } from './shared';

const MAX_EVENT_IMPACTS = 3;

export function eventImpactRule(context: InsightsRuleContext): InsightCandidate[] {
  // El calendario de instancia manda; en Zaragoza se completa con el calendario
  // público solo en fechas verificadas y ya finalizadas, sin duplicar entradas.
  const calendarEntries = collectEventImpactCalendar({
    cityId: context.dataset.cityId,
    serviceCalendar: context.dataset.serviceCalendar,
    nowIso: context.nowIso,
  });
  if (calendarEntries.length === 0) return [];
  const target = context.target;
  if (target.rows.length === 0) return [];

  const candidates: InsightCandidate[] = [];
  const anomalies = detectWeekdayAnomalies(target.rows).filter(
    (anomaly) => anomaly.sampleCount >= context.config.quality.minSamples
  );

  for (const anomaly of anomalies) {
    if (candidates.length >= MAX_EVENT_IMPACTS) break;
    const event = findEventImpactEntryForDay(anomaly.day, calendarEntries);
    if (!event) continue;

    const label = formatInsightDayLong(anomaly.day);
    const percent = formatInsightRatioMagnitude(anomaly.deviationRatio);
    const direction = anomaly.direction === 'up' ? 'por encima' : 'por debajo';
    const coverage = withCoverageSample(
      coverageToInsightCoverage({
        coveredDays: target.coveredDays,
        expectedDays: target.expectedDays,
        sampleCount: anomaly.sampleCount,
        isComplete: target.isComplete,
      }),
      anomaly.sampleCount
    );
    const calendarLabel =
      event.source === 'public-city'
        ? 'calendario público verificado de Zaragoza'
        : 'calendario configurado';
    const eventRange =
      event.to !== event.from
        ? `del ${formatInsightDay(event.from)} al ${formatInsightDay(event.to)}`
        : `del ${formatInsightDay(event.from)}`;
    const methodologySource =
      event.source === 'public-city'
        ? 'Calendario público de Zaragoza (verificado y finalizado)'
        : 'Calendario configurado de la instancia';
    const labelEn = formatInsightDayLongEn(anomaly.day);
    const directionEn = anomaly.direction === 'up' ? 'above' : 'below';
    const calendarLabelEn =
      event.source === 'public-city'
        ? 'verified public calendar of Zaragoza'
        : 'configured calendar';
    const eventRangeEn =
      event.to !== event.from
        ? `from ${formatInsightDayEn(event.from)} to ${formatInsightDayEn(event.to)}`
        : `on ${formatInsightDayEn(event.from)}`;
    const methodologySourceEn =
      event.source === 'public-city'
        ? 'Verified and completed public calendar of Zaragoza'
        : 'Configured instance calendar';
    const kindLabelEn = translateEventKindLabelEn(event.kindLabel);

    candidates.push({
      type: 'event_impact',
      entityType: 'network',
      entityId: context.dataset.cityId,
      entityName: context.dataset.cityId,
      title: `El ${label} tuvo un uso ${percent} ${direction} de lo habitual en coincidencia con ${event.label}`,
      summary: `El índice de actividad del ${label} fue de ${formatInsightIndexValue(
        anomaly.demandScore
      )}, frente a una mediana de ${formatInsightIndexValue(
        anomaly.baseline
      )} para su mismo día de la semana (${formatInsightVariation({
        variation: anomaly.deviationRatio,
        variationKind: 'ratio',
      })}). La fecha coincide con «${event.label}» (${event.kindLabel}) del ${calendarLabel}.`,
      interpretation:
        'La coincidencia es temporal: el día es atípico frente a su día de la semana y coincide con una fecha del calendario, pero el dato no demuestra que el acontecimiento causara el cambio.',
      methodology: buildInsightMethodologyNote(
        'event_impact',
        `${methodologySource}: ${event.label} (${event.kindLabel}), ${eventRange}.`
      ),
      copyEn: {
        title: `Usage on ${labelEn} was ${formatInsightRatioMagnitudeEn(
          anomaly.deviationRatio
        )} ${directionEn} usual, coinciding with ${event.label}`,
        summary: `The activity index on ${labelEn} was ${formatInsightIndexValueEn(
          anomaly.demandScore
        )}, against a median of ${formatInsightIndexValueEn(
          anomaly.baseline
        )} for the same weekday (${formatInsightVariationEn({
          variation: anomaly.deviationRatio,
          variationKind: 'ratio',
        })}). The date matches “${event.label}” (${kindLabelEn}) from the ${calendarLabelEn}.`,
        interpretation:
          'The overlap is temporal: the day is unusual compared with its weekday and coincides with a calendar date, but the data does not show that the event caused the change.',
        methodology: buildInsightMethodologyNoteEn(
          'event_impact',
          `${methodologySourceEn}: ${event.label} (${kindLabelEn}), ${eventRangeEn}.`
        ),
        windowLabel: buildEventImpactWindowLabelEn(event),
      },
      metric: 'event_day_activity_anomaly',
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
      relevanceInput: 76,
      noveltyInput: 72,
      dedupeKey: `event_impact:${anomaly.day}`,
      slugBase: `event-impact-${anomaly.day}`,
      windowLabel: buildEventImpactWindowLabel(event),
    });
  }

  return candidates;
}
