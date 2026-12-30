import {
  buildInsightMethodologyNote,
  formatInsightDay,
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
import { coverageToInsightCoverage } from '../scoring';
import type { InsightCandidate } from '../types';
import {
  periodCoveragePasses,
  stationDistrict,
  stationQualityStats,
  withCoverageSample,
  type InsightsRuleContext,
} from './context';
import {
  activeStationMetric,
  ratioMagnitude,
  stationIdName,
  variationRatio,
} from './shared';

const MIN_STATION_CHANGE_RATIO = 0.1;

function buildStationCandidates(
  context: InsightsRuleContext,
  type: 'station_improvement' | 'station_decline'
): InsightCandidate[] {
  const target = context.target;
  const reference = context.reference;
  if (
    !reference ||
    !periodCoveragePasses(target, context.config) ||
    !periodCoveragePasses(reference, context.config)
  ) {
    return [];
  }

  const minimumChange = Math.max(
    MIN_STATION_CHANGE_RATIO,
    context.config.quality.repeatChangeThreshold
  );
  const candidates: InsightCandidate[] = [];

  for (const [stationId, currentMetric] of context.currentMetricsById) {
    const current = activeStationMetric(context, context.currentMetricsById, stationId);
    const previous = activeStationMetric(context, context.referenceMetricsById, stationId);
    if (!current || !previous) continue;
    // El denominador es la actividad media por día activo, no el total bruto:
    // así un mes de 28 días y otro de 31 compiten en igualdad de condiciones.
    const currentPerDay = current.demandScore / Math.max(1, current.activeDays);
    const referencePerDay = previous.demandScore / Math.max(1, previous.activeDays);
    const variation = variationRatio(
      currentPerDay,
      referencePerDay,
      context.config.quality.minBaselineDemand
    );
    if (variation === null) continue;

    if (type === 'station_improvement' && variation < minimumChange) continue;
    if (type === 'station_decline' && variation > -minimumChange) continue;

    const stats = stationQualityStats(context, stationId, target.monthKey, currentMetric);
    const sampleCount = stats.sampleCount;
    const activeDays = Math.max(stats.activeDays, current.activeDays);
    const coveredDays = Math.min(target.expectedDays, activeDays);
    const coverage = withCoverageSample(
      coverageToInsightCoverage({
        coveredDays,
        expectedDays: target.expectedDays,
        sampleCount,
        isComplete: target.isComplete && coveredDays >= target.expectedDays,
      }),
      sampleCount
    );

    const station = context.stationsById.get(stationId);
    const district = stationDistrict(station);
    const name = stationIdName(context.stationsById, stationId);
    const direction = variation >= 0 ? 'gana' : 'pierde';
    const percent = formatInsightRatioMagnitude(variation);
    const title = `${name} ${direction} un ${percent} de actividad diaria frente a ${formatMonthLabel(reference.monthKey)}`;
    const summary = `La actividad media por día activo de ${name} pasó de ${formatInsightIndexValue(
      referencePerDay
    )} a ${formatInsightIndexValue(currentPerDay)} entre ${formatMonthLabel(
      reference.monthKey
    )} y ${formatMonthLabel(target.monthKey)} (${formatInsightVariation({
      variation,
      variationKind: 'ratio',
    })}). La comparación usa ${activeDays} días activos y ${Math.round(
      sampleCount
    ).toLocaleString('es-ES')} muestras agregadas.`;
    const titleEn = `${name} ${variation >= 0 ? 'gains' : 'loses'} ${formatInsightRatioMagnitudeEn(
      variation
    )} in daily activity compared with ${formatInsightMonthEn(reference.monthKey)}`;
    const summaryEn = `Average activity per active day at ${name} moved from ${formatInsightIndexValueEn(
      referencePerDay
    )} to ${formatInsightIndexValueEn(currentPerDay)} between ${formatInsightMonthEn(
      reference.monthKey
    )} and ${formatInsightMonthEn(target.monthKey)} (${formatInsightVariationEn({
      variation,
      variationKind: 'ratio',
    })}). The comparison uses ${activeDays} active days and ${Math.round(
      sampleCount
    ).toLocaleString('en-US')} aggregated samples.`;

    candidates.push({
      type,
      entityType: 'station',
      entityId: stationId,
      entityName: name,
      districtSlug: district?.slug ?? null,
      title,
      summary,
      interpretation: `La variación es de ${percent} en actividad media diaria. Es una lectura descriptiva de los agregados de la estación; no permite atribuir la subida o bajada a un acontecimiento concreto.`,
      methodology: buildInsightMethodologyNote(
        type,
        `Se comparan actividades medias por día activo de ${formatMonthLabel(
          target.monthKey
        )} y ${formatMonthLabel(reference.monthKey)} (${current.activeDays} y ${
          previous.activeDays
        } días activos).`
      ),
      copyEn: {
        title: titleEn,
        summary: summaryEn,
        interpretation: `The change is ${formatInsightRatioMagnitudeEn(
          variation
        )} in average daily activity. This is a descriptive reading of the station’s aggregates; it does not attribute the rise or fall to a specific event.`,
        methodology: buildInsightMethodologyNoteEn(
          type,
          `Average activity per active day is compared for ${formatInsightMonthEn(
            target.monthKey
          )} and ${formatInsightMonthEn(reference.monthKey)} (${
            current.activeDays
          } and ${previous.activeDays} active days).`
        ),
      },
      metric: 'station_daily_activity_index',
      value: Number(currentPerDay.toFixed(4)),
      baselineValue: Number(referencePerDay.toFixed(4)),
      variation,
      variationKind: 'ratio',
      unit: 'index',
      periodStart: target.startIso,
      periodEnd: target.endIso,
      comparisonStart: reference.startIso,
      comparisonEnd: reference.endIso,
      coverage,
      quality: {
        coveredDays,
        expectedDays: target.expectedDays,
        sampleCount,
        activeDays,
      },
      magnitudeScore: ratioMagnitude(variation),
      relevanceInput: 75,
      noveltyInput: Math.min(100, 55 + ratioMagnitude(variation) * 0.35),
      dedupeKey: `${type}:${stationId}`,
      slugBase: `${type}-${name}-${formatInsightDay(target.startDay)}`,
      chart: {
        kind: 'bar',
        title: 'Actividad media por día activo',
        titleEn: 'Average activity per active day',
        unit: 'index',
        points: [
          {
            label: formatMonthLabel(reference.monthKey),
            labelEn: formatInsightMonthEn(reference.monthKey),
            value: Number(referencePerDay.toFixed(2)),
          },
          {
            label: formatMonthLabel(target.monthKey),
            labelEn: formatInsightMonthEn(target.monthKey),
            value: Number(currentPerDay.toFixed(2)),
          },
        ],
      },
      related: district
        ? [{ kind: 'district', id: district.slug, label: district.name }]
        : [],
    });
  }

  return candidates.sort(
    (left, right) =>
      Math.abs(right.variation ?? 0) - Math.abs(left.variation ?? 0) ||
      left.entityName.localeCompare(right.entityName, 'es') ||
      left.entityId.localeCompare(right.entityId)
  );
}

export function stationImprovementRule(context: InsightsRuleContext): InsightCandidate[] {
  return buildStationCandidates(context, 'station_improvement');
}

export function stationDeclineRule(context: InsightsRuleContext): InsightCandidate[] {
  return buildStationCandidates(context, 'station_decline');
}
