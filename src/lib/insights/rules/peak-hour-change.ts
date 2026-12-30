import {
  buildInsightMethodologyNote,
  formatInsightMonth as formatMonthLabel,
  formatInsightPercent,
} from '../copy';
import {
  buildInsightMethodologyNoteEn,
  formatInsightMonthEn,
  formatInsightPercentEn,
} from '../copy-en';
import { circularHourDifference, clamp } from '../math';
import { coverageToInsightCoverage } from '../scoring';
import type { InsightCandidate, InsightHourlyRow } from '../types';
import { periodCoveragePasses, type InsightsRuleContext } from './context';
import {
  absoluteMagnitude,
  formatHour,
  normalizeHourlyProfile,
} from './shared';

const MIN_PROFILE_HOURS = 12;
/** Salto mínimo de ocupación (en proporción 0–1) para considerar un pico real. */
const MIN_PEAK_OCCUPANCY_DELTA = 0.02;

/**
 * Diferencia entre el pico y la segunda ocupación más alta. Evita publicar
 * cambios de hora cuando el perfil es prácticamente plano y el "pico" solo
 * depende del redondeo o del desempate.
 */
function peakProminence(
  rows: readonly InsightHourlyRow[],
  peak: InsightHourlyRow
): number {
  let second: number | null = null;
  for (const row of rows) {
    if (row.hour === peak.hour) continue;
    if (second === null || row.avgOccupancy > second) second = row.avgOccupancy;
  }
  if (second === null) return peak.avgOccupancy;
  return peak.avgOccupancy - second;
}

function peakHour(rows: readonly InsightHourlyRow[]): InsightHourlyRow | null {
  let best: InsightHourlyRow | null = null;
  for (const row of rows) {
    if (!best || row.avgOccupancy > best.avgOccupancy) best = row;
    else if (
      row.avgOccupancy === best.avgOccupancy &&
      row.hour < best.hour
    ) {
      best = row;
    }
  }
  return best;
}

export function peakHourChangeRule(context: InsightsRuleContext): InsightCandidate[] {
  if (
    !context.reference ||
    !periodCoveragePasses(context.target, context.config) ||
    !periodCoveragePasses(context.reference, context.config)
  ) {
    return [];
  }
  const current = normalizeHourlyProfile(context.dataset.hourlyProfileCurrent);
  const reference = normalizeHourlyProfile(context.dataset.hourlyProfileReference);
  if (current.length < MIN_PROFILE_HOURS || reference.length < MIN_PROFILE_HOURS) {
    return [];
  }

  const currentSamples = current.reduce((sum, row) => sum + row.sampleCount, 0);
  const referenceSamples = reference.reduce((sum, row) => sum + row.sampleCount, 0);
  if (
    currentSamples < context.config.quality.minSamples ||
    referenceSamples < context.config.quality.minSamples
  ) {
    return [];
  }

  const currentPeak = peakHour(current);
  const referencePeak = peakHour(reference);
  if (!currentPeak || !referencePeak) return [];
  if (
    peakProminence(current, currentPeak) < MIN_PEAK_OCCUPANCY_DELTA ||
    peakProminence(reference, referencePeak) < MIN_PEAK_OCCUPANCY_DELTA
  ) {
    return [];
  }
  const currentByHour = new Map(current.map((row) => [row.hour, row]));
  const referenceByHour = new Map(reference.map((row) => [row.hour, row]));
  // El cambio debe ser un intercambio real de picos: en la hora nueva el mes
  // actual supera al de referencia y en la hora antigua ocurre lo contrario.
  const currentAtReferencePeak = currentByHour.get(referencePeak.hour);
  const referenceAtCurrentPeak = referenceByHour.get(currentPeak.hour);
  if (!currentAtReferencePeak || !referenceAtCurrentPeak) return [];
  if (
    currentPeak.avgOccupancy - referenceAtCurrentPeak.avgOccupancy <
      MIN_PEAK_OCCUPANCY_DELTA ||
    referencePeak.avgOccupancy - currentAtReferencePeak.avgOccupancy <
      MIN_PEAK_OCCUPANCY_DELTA
  ) {
    return [];
  }
  const difference = circularHourDifference(referencePeak.hour, currentPeak.hour);
  if (difference === 0) return [];

  const target = context.target;
  const coverage = coverageToInsightCoverage({
    coveredDays: target.coveredDays,
    expectedDays: target.expectedDays,
    sampleCount: currentSamples,
    isComplete: target.isComplete,
  });
  const direction = difference > 0 ? 'se retrasa' : 'se adelanta';
  const hours = Math.abs(difference);
  const title = `La hora punta de ocupación ${direction} ${hours} ${
    hours === 1 ? 'hora' : 'horas'
  }: de ${formatHour(referencePeak.hour)} a ${formatHour(currentPeak.hour)}`;
  const summary = `En ${formatMonthLabel(
    target.monthKey
  )} la ocupación media más alta se sitúa a las ${formatHour(
    currentPeak.hour
  )} (${formatInsightPercent(currentPeak.avgOccupancy)}), frente a las ${formatHour(
    referencePeak.hour
  )} (${formatInsightPercent(
    referencePeak.avgOccupancy
  )}) de ${formatMonthLabel(
    context.reference?.monthKey ?? target.monthKey
  )}. El cálculo usa el perfil horario agregado de la red.`;
  const referenceMonthKey = context.reference?.monthKey ?? target.monthKey;
  const titleEn = `The peak occupancy hour moves ${hours} ${
    hours === 1 ? 'hour' : 'hours'
  } ${difference > 0 ? 'later' : 'earlier'}: from ${formatHour(
    referencePeak.hour
  )} to ${formatHour(currentPeak.hour)}`;
  const summaryEn = `In ${formatInsightMonthEn(
    target.monthKey
  )} the highest average occupancy is at ${formatHour(
    currentPeak.hour
  )} (${formatInsightPercentEn(
    currentPeak.avgOccupancy
  )}), compared with ${formatHour(
    referencePeak.hour
  )} (${formatInsightPercentEn(
    referencePeak.avgOccupancy
  )}) in ${formatInsightMonthEn(referenceMonthKey)}. The calculation uses the network’s aggregated hourly profile.`;

  return [
    {
      type: 'peak_hour_change',
      entityType: 'network',
      entityId: context.dataset.cityId,
      entityName: context.dataset.cityId,
      title,
      summary,
      interpretation: `La franja de mayor ocupación media ${difference > 0 ? 'se desplaza hacia más tarde' : 'se adelanta'} respecto al mes anterior. Es un cambio en el perfil agregado y no permite atribuirlo a una causa concreta.`,
      methodology: buildInsightMethodologyNote(
        'peak_hour_change',
        `Se comparan perfiles horarios de ${formatMonthLabel(
          target.monthKey
        )} y ${formatMonthLabel(
          context.reference?.monthKey ?? target.monthKey
        )} con al menos ${MIN_PROFILE_HOURS} horas representadas. La diferencia de horas es circular (0–23) y exige picos claros con un salto mínimo de ocupación de ${Math.round(
          MIN_PEAK_OCCUPANCY_DELTA * 100
        )} puntos porcentuales.`
      ),
      copyEn: {
        title: titleEn,
        summary: summaryEn,
        interpretation: `The highest average occupancy slot ${
          difference > 0 ? 'moves later' : 'moves earlier'
        } compared with the previous month. This is a change in the aggregated profile and cannot be attributed to a specific cause.`,
        methodology: buildInsightMethodologyNoteEn(
          'peak_hour_change',
          `Hourly profiles for ${formatInsightMonthEn(
            target.monthKey
          )} and ${formatInsightMonthEn(
            referenceMonthKey
          )} are compared with at least ${MIN_PROFILE_HOURS} represented hours. The hour difference is circular (0–23) and requires clear peaks with a minimum occupancy jump of ${Math.round(
            MIN_PEAK_OCCUPANCY_DELTA * 100
          )} percentage points.`
        ),
      },
      metric: 'peak_occupancy_hour',
      value: currentPeak.hour,
      baselineValue: referencePeak.hour,
      variation: difference,
      variationKind: 'absolute',
      unit: 'hour',
      periodStart: target.startIso,
      periodEnd: target.endIso,
      comparisonStart: context.reference?.startIso ?? null,
      comparisonEnd: context.reference?.endIso ?? null,
      coverage,
      quality: {
        coveredDays: target.coveredDays,
        expectedDays: target.expectedDays,
        sampleCount: currentSamples,
        activeDays: target.coveredDays,
      },
      magnitudeScore: Math.max(25, absoluteMagnitude(difference, 6)),
      relevanceInput: 72,
      noveltyInput: 65,
      dedupeKey: `peak_hour_change:${target.monthKey}`,
      slugBase: `peak-hour-change-${target.monthKey}`,
      chart: {
        kind: 'line',
        title: 'Ocupación media por hora',
        titleEn: 'Average occupancy by hour',
        unit: 'ratio',
        points: current.map((row) => ({
          label: formatHour(row.hour),
          value: Number(clamp(row.avgOccupancy, 0, 1).toFixed(4)),
          baseline: referenceByHour.has(row.hour)
            ? Number(clamp(referenceByHour.get(row.hour)?.avgOccupancy ?? 0, 0, 1).toFixed(4))
            : null,
        })),
      },
    },
  ];
}
