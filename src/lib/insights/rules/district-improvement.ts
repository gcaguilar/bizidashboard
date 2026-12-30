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
import type { InsightCandidate, InsightStationMetric } from '../types';
import {
  periodCoveragePasses,
  stationDistrict,
  stationQualityStats,
  type InsightsRuleContext,
} from './context';
import {
  activeStationMetric,
  ratioMagnitude,
  stationIdName,
  variationRatio,
} from './shared';

type DistrictAccumulator = {
  slug: string;
  name: string;
  stationIds: string[];
  currentDemand: number;
  currentActiveDays: number;
  referenceDemand: number;
  referenceActiveDays: number;
  sampleCount: number;
};

const MIN_DISTRICT_CHANGE_RATIO = 0.1;

function accumulateDistrict(
  context: InsightsRuleContext,
  map: Map<string, DistrictAccumulator>,
  stationId: string,
  metric: InsightStationMetric,
  side: 'current' | 'reference',
  sampleCount: number
): void {
  const station = context.stationsById.get(stationId);
  const district = stationDistrict(station);
  if (!district) return;

  const entry = map.get(district.slug) ?? {
    slug: district.slug,
    name: district.name,
    stationIds: [],
    currentDemand: 0,
    currentActiveDays: 0,
    referenceDemand: 0,
    referenceActiveDays: 0,
    sampleCount: 0,
  };

  if (!entry.stationIds.includes(stationId)) entry.stationIds.push(stationId);
  entry.sampleCount += sampleCount;
  if (side === 'current') {
    entry.currentDemand += metric.demandScore;
    entry.currentActiveDays += metric.activeDays;
  } else {
    entry.referenceDemand += metric.demandScore;
    entry.referenceActiveDays += metric.activeDays;
  }
  map.set(district.slug, entry);
}

export function districtImprovementRule(context: InsightsRuleContext): InsightCandidate[] {
  const target = context.target;
  const reference = context.reference;
  if (
    !reference ||
    !periodCoveragePasses(target, context.config) ||
    !periodCoveragePasses(reference, context.config)
  ) {
    return [];
  }

  const districts = new Map<string, DistrictAccumulator>();
  const activeInBoth: string[] = [];

  for (const stationId of context.currentMetricsById.keys()) {
    const current = activeStationMetric(context, context.currentMetricsById, stationId);
    const previous = activeStationMetric(context, context.referenceMetricsById, stationId);
    if (!current || !previous) continue;
    if (!stationDistrict(context.stationsById.get(stationId))) continue;
    if (!context.activeStationsById.has(stationId)) continue;

    activeInBoth.push(stationId);
    accumulateDistrict(
      context,
      districts,
      stationId,
      current,
      'current',
      stationQualityStats(context, stationId, target.monthKey, current).sampleCount
    );
    accumulateDistrict(
      context,
      districts,
      stationId,
      previous,
      'reference',
      stationQualityStats(context, stationId, reference.monthKey, previous).sampleCount
    );
  }

  const minimumChange = Math.max(
    MIN_DISTRICT_CHANGE_RATIO,
    context.config.quality.repeatChangeThreshold
  );
  const candidates: InsightCandidate[] = [];

  for (const district of districts.values()) {
    // Cuenta solo estaciones con actividad suficiente en ambos meses: las
    // nuevas, retiradas o inactivas no alteran la comparación del barrio.
    const stationCount = district.stationIds.filter((stationId) =>
      activeInBoth.includes(stationId)
    ).length;
    if (stationCount < context.config.quality.minActiveStations) continue;
    if (district.currentActiveDays <= 0 || district.referenceActiveDays <= 0) continue;

    const currentPerActiveDay = district.currentDemand / district.currentActiveDays;
    const referencePerActiveDay = district.referenceDemand / district.referenceActiveDays;
    const variation = variationRatio(
      currentPerActiveDay,
      referencePerActiveDay,
      context.config.quality.minBaselineDemand
    );
    if (variation === null || variation < minimumChange) continue;

    const coverage = coverageToInsightCoverage({
      coveredDays: target.coveredDays,
      expectedDays: target.expectedDays,
      sampleCount: district.sampleCount,
      isComplete: target.isComplete,
    });

    const name = district.name;
    const topStations = district.stationIds
      .map((stationId) => ({
        id: stationId,
        name: stationIdName(context.stationsById, stationId),
        demand: context.currentMetricsById.get(stationId)?.demandScore ?? 0,
      }))
      .sort((left, right) => right.demand - left.demand || left.id.localeCompare(right.id))
      .slice(0, 3);

    const percent = formatInsightRatioMagnitude(variation);
    const title = `El barrio ${name} gana un ${percent} de actividad diaria frente a ${formatMonthLabel(
      reference.monthKey
    )}`;
    const summary = `En ${name} hay ${stationCount} estaciones activas comparables. Su actividad media por día activo pasó de ${formatInsightIndexValue(
      referencePerActiveDay
    )} a ${formatInsightIndexValue(currentPerActiveDay)} (${formatInsightVariation({
      variation,
      variationKind: 'ratio',
    })}). La comparación excluye estaciones nuevas, retiradas o con actividad insuficiente.`;
    const percentEn = formatInsightRatioMagnitudeEn(variation);
    const titleEn = `The ${name} district gains ${percentEn} in daily activity compared with ${formatInsightMonthEn(
      reference.monthKey
    )}`;
    const summaryEn = `In ${name} there are ${stationCount} comparable active stations. Their average activity per active day moved from ${formatInsightIndexValueEn(
      referencePerActiveDay
    )} to ${formatInsightIndexValueEn(currentPerActiveDay)} (${formatInsightVariationEn({
      variation,
      variationKind: 'ratio',
    })}). The comparison excludes new, removed or low-activity stations.`;

    candidates.push({
      type: 'district_improvement',
      entityType: 'district',
      entityId: district.slug,
      entityName: name,
      districtSlug: district.slug,
      title,
      summary,
      interpretation: `El barrio gana un ${percent} de actividad media por día activo. El dato resume las estaciones activas comparables del barrio y no identifica por sí solo causas ni cambios de demanda de viajes concretos.`,
      methodology: buildInsightMethodologyNote(
        'district_improvement',
        `Se agregan ${stationCount} estaciones activas en ambos meses (${formatMonthLabel(
          reference.monthKey
        )}: ${district.referenceActiveDays} días-estación; ${formatMonthLabel(
          target.monthKey
        )}: ${district.currentActiveDays} días-estación).`
      ),
      copyEn: {
        title: titleEn,
        summary: summaryEn,
        interpretation: `The district gains ${percentEn} in average activity per active day. The figure summarises the district’s comparable active stations and does not on its own identify causes or specific changes in trip demand.`,
        methodology: buildInsightMethodologyNoteEn(
          'district_improvement',
          `${stationCount} active stations in both months are aggregated (${formatInsightMonthEn(
            reference.monthKey
          )}: ${district.referenceActiveDays} station-days; ${formatInsightMonthEn(
            target.monthKey
          )}: ${district.currentActiveDays} station-days).`
        ),
      },
      metric: 'district_daily_activity_index',
      value: Number(currentPerActiveDay.toFixed(4)),
      baselineValue: Number(referencePerActiveDay.toFixed(4)),
      variation,
      variationKind: 'ratio',
      unit: 'index',
      periodStart: target.startIso,
      periodEnd: target.endIso,
      comparisonStart: reference.startIso,
      comparisonEnd: reference.endIso,
      coverage,
      quality: {
        coveredDays: target.coveredDays,
        expectedDays: target.expectedDays,
        sampleCount: district.sampleCount,
        activeStations: stationCount,
      },
      magnitudeScore: ratioMagnitude(variation),
      relevanceInput: 78,
      noveltyInput: Math.min(100, 55 + ratioMagnitude(variation) * 0.35),
      dedupeKey: `district_improvement:${district.slug}`,
      slugBase: `district-improvement-${district.slug}-${formatInsightDay(target.startDay)}`,
      chart: {
        kind: 'bar',
        title: 'Actividad media por día-estación activo',
        titleEn: 'Average activity per active station-day',
        unit: 'index',
        points: [
          {
            label: formatMonthLabel(reference.monthKey),
            labelEn: formatInsightMonthEn(reference.monthKey),
            value: Number(referencePerActiveDay.toFixed(2)),
          },
          {
            label: formatMonthLabel(target.monthKey),
            labelEn: formatInsightMonthEn(target.monthKey),
            value: Number(currentPerActiveDay.toFixed(2)),
          },
        ],
      },
      related: topStations.map((station) => ({
        kind: 'station' as const,
        id: station.id,
        label: station.name,
      })),
    });
  }

  return candidates.sort(
    (left, right) =>
      Math.abs(right.variation ?? 0) - Math.abs(left.variation ?? 0) ||
      left.entityName.localeCompare(right.entityName, 'es') ||
      left.entityId.localeCompare(right.entityId)
  );
}
