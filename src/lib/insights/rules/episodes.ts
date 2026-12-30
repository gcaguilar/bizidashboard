import {
  buildInsightMethodologyNote,
  formatInsightDay,
  formatInsightMetricValue,
  formatInsightMonth as formatMonthLabel,
} from '../copy';
import {
  buildInsightMethodologyNoteEn,
  formatInsightMetricValueEn,
  formatInsightMonthEn,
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
  absoluteMagnitude,
  activeStationMetric,
  medianOf,
  stationIdName,
  variationRatio,
} from './shared';

function buildEpisodeRule(
  context: InsightsRuleContext,
  type: 'longest_empty' | 'longest_full'
): InsightCandidate[] {
  const target = context.target;
  const episodes = context.dataset.episodesCurrent ?? [];
  if (episodes.length === 0 || !periodCoveragePasses(target, context.config)) return [];
  const kind = type === 'longest_empty' ? 'empty' : 'full';
  const minimumMinutes = context.config.quality.minEpisodeMinutes;

  const rows = episodes
    .map((episode) => {
      const stationId = episode.stationId;
      const metric = activeStationMetric(context, context.currentMetricsById, stationId);
      if (!metric) return null;
      const maxMinutes =
        kind === 'empty'
          ? episode.maxEmptyEpisodeMinutes
          : episode.maxFullEpisodeMinutes;
      if (!Number.isFinite(maxMinutes) || maxMinutes < minimumMinutes) return null;
      const stats = stationQualityStats(context, stationId, target.monthKey, metric);
      const sampleCount = stats.sampleCount;
      if (sampleCount < context.config.quality.minSamples) return null;
      const activeDays = Math.max(stats.activeDays, metric.activeDays);
      const coveredDays = Math.min(target.expectedDays, activeDays);
      return {
        stationId,
        metric,
        maxMinutes,
        activeDays,
        coveredDays,
        sampleCount,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  if (rows.length === 0) return [];
  const medianMax = medianOf(rows.map((row) => row.maxMinutes));

  return rows.map((row) => {
    const name = stationIdName(context.stationsById, row.stationId);
    const station = context.stationsById.get(row.stationId);
    const district = stationDistrict(station);
    const coverage = withCoverageSample(
      coverageToInsightCoverage({
        coveredDays: row.coveredDays,
        expectedDays: target.expectedDays,
        sampleCount: row.sampleCount,
        isComplete: target.isComplete && row.coveredDays >= target.expectedDays,
      }),
      row.sampleCount
    );
    const variation =
      medianMax > 0 ? variationRatio(row.maxMinutes, medianMax, 0) : null;
    const minutesText = formatInsightMetricValue(row.maxMinutes, 'minutes');
    const title =
      type === 'longest_empty'
        ? `${name} estuvo ${minutesText} seguidos sin bicis disponibles`
        : `${name} estuvo ${minutesText} seguidos sin huecos libres`;
    const summary =
      type === 'longest_empty'
        ? `La racha más larga registrada en ${name} durante ${formatMonthLabel(
            target.monthKey
          )} fue de ${minutesText} sin bicicletas disponibles. La mediana de las estaciones activas con rachas destacadas es de ${formatInsightMetricValue(
            medianMax,
            'minutes'
          )}.`
        : `La racha más larga registrada en ${name} durante ${formatMonthLabel(
            target.monthKey
          )} fue de ${minutesText} sin anclajes libres. La mediana de las estaciones activas con rachas destacadas es de ${formatInsightMetricValue(
            medianMax,
            'minutes'
          )}.`;
    const minutesTextEn = formatInsightMetricValueEn(row.maxMinutes, 'minutes');
    const medianTextEn = formatInsightMetricValueEn(medianMax, 'minutes');
    const titleEn =
      type === 'longest_empty'
        ? `${name} went ${minutesTextEn} in a row without available bikes`
        : `${name} went ${minutesTextEn} in a row without free docks`;
    const summaryEn =
      type === 'longest_empty'
        ? `The longest streak recorded at ${name} during ${formatInsightMonthEn(
            target.monthKey
          )} was ${minutesTextEn} without available bikes. The median for active stations with notable streaks is ${medianTextEn}.`
        : `The longest streak recorded at ${name} during ${formatInsightMonthEn(
            target.monthKey
          )} was ${minutesTextEn} without free docks. The median for active stations with notable streaks is ${medianTextEn}.`;

    const topPoints = [...rows]
      .sort(
        (left, right) =>
          right.maxMinutes - left.maxMinutes || left.stationId.localeCompare(right.stationId)
      )
      .slice(0, 5)
      .map((entry) => ({
        label: stationIdName(context.stationsById, entry.stationId),
        value: Math.round(entry.maxMinutes),
      }));

    return {
      type,
      entityType: 'station' as const,
      entityId: row.stationId,
      entityName: name,
      districtSlug: district?.slug ?? null,
      title,
      summary,
      interpretation:
        type === 'longest_empty'
          ? `La estación acumuló una racha continua de ${minutesText} sin bicis. La duración se calcula con las marcas de tiempo agregadas de episodios críticos; no indica por sí sola la causa ni si había estaciones alternativas cerca.`
          : `La estación acumuló una racha continua de ${minutesText} sin huecos. La duración se calcula con las marcas de tiempo agregadas de episodios críticos; no indica por sí sola la causa ni si había estaciones alternativas cerca.`,
      copyEn: {
        title: titleEn,
        summary: summaryEn,
        interpretation:
          type === 'longest_empty'
            ? `The station accumulated a continuous streak of ${minutesTextEn} without bikes. Duration is calculated from the aggregated timestamps of critical episodes; it does not on its own indicate the cause or whether alternative stations were nearby.`
            : `The station accumulated a continuous streak of ${minutesTextEn} without free docks. Duration is calculated from the aggregated timestamps of critical episodes; it does not on its own indicate the cause or whether alternative stations were nearby.`,
        methodology: buildInsightMethodologyNoteEn(
          type,
          `Only streaks of at least ${minimumMinutes} minutes at active stations in ${formatInsightMonthEn(
            target.monthKey
          )} are included.`
        ),
      },
      methodology: buildInsightMethodologyNote(
        type,
        `Solo se incluyen rachas de al menos ${minimumMinutes} minutos en estaciones activas de ${formatMonthLabel(
          target.monthKey
        )}.`
      ),
      metric:
        type === 'longest_empty'
          ? 'max_empty_episode_minutes'
          : 'max_full_episode_minutes',
      value: Math.round(row.maxMinutes),
      baselineValue: medianMax > 0 ? Math.round(medianMax) : null,
      variation,
      variationKind: 'ratio',
      unit: 'minutes',
      periodStart: target.startIso,
      periodEnd: target.endIso,
      comparisonStart: null,
      comparisonEnd: null,
      coverage,
      quality: {
        coveredDays: row.coveredDays,
        expectedDays: target.expectedDays,
        sampleCount: row.sampleCount,
        activeDays: row.activeDays,
      },
      magnitudeScore: absoluteMagnitude(row.maxMinutes, 720),
      relevanceInput: 82,
      noveltyInput: 70,
      dedupeKey: `${type}:${row.stationId}`,
      slugBase: `${type}-${name}-${formatInsightDay(target.startDay)}`,
      chart: {
        kind: 'bar',
        title:
          type === 'longest_empty'
            ? 'Rachas más largas sin bicis'
            : 'Rachas más largas sin huecos',
        titleEn:
          type === 'longest_empty'
            ? 'Longest streaks without bikes'
            : 'Longest streaks without free docks',
        unit: 'minutes',
        points: topPoints,
      },
      related: district
        ? [{ kind: 'district', id: district.slug, label: district.name }]
        : [],
    } satisfies InsightCandidate;
  });
}

export function longestEmptyRule(context: InsightsRuleContext): InsightCandidate[] {
  return buildEpisodeRule(context, 'longest_empty');
}

export function longestFullRule(context: InsightsRuleContext): InsightCandidate[] {
  return buildEpisodeRule(context, 'longest_full');
}
