import { formatInteger, formatRatioDelta, formatRatioMagnitude, roundTo } from '@/lib/format';
import type {
  Insight,
  InsightCoverage,
  InsightMetricUnit,
  InsightType,
  InsightVariationKind,
} from './types';

export const INSIGHT_TYPE_LABELS: Record<InsightType, string> = {
  station_improvement: 'Mejora en estación',
  station_decline: 'Caída en estación',
  district_improvement: 'Mejora en barrio',
  activity_record: 'Récord de actividad',
  availability_record: 'Récord de disponibilidad',
  longest_empty: 'Más tiempo sin bicis',
  longest_full: 'Más tiempo sin huecos',
  peak_hour_change: 'Cambio de hora punta',
  unusual_day: 'Día atípico',
  weekend_pattern: 'Patrón de fin de semana',
  night_activity: 'Actividad nocturna',
  seasonal_change: 'Cambio estacional',
  year_comparison: 'Comparación interanual',
  event_impact: 'Coincidencia con evento',
};

export const INSIGHT_TYPE_DESCRIPTIONS: Record<InsightType, string> = {
  station_improvement: 'Estaciones que ganan actividad frente a un periodo equivalente.',
  station_decline: 'Estaciones que pierden actividad frente a un periodo equivalente.',
  district_improvement: 'Barrios con un cambio de actividad comparable en el tiempo.',
  activity_record: 'Máximos de actividad diaria dentro de la ventana histórica disponible.',
  availability_record: 'Días con mejor equilibrio de disponibilidad en la ventana histórica.',
  longest_empty: 'Rachas más largas sin bicicletas disponibles en una estación.',
  longest_full: 'Rachas más largas sin anclajes libres en una estación.',
  peak_hour_change: 'Desplazamientos de la hora de mayor ocupación de la red.',
  unusual_day: 'Días con un uso atípico frente a sus días equivalentes.',
  weekend_pattern: 'Diferencia de actividad entre laborables y fin de semana.',
  night_activity: 'Peso de la actividad nocturna sobre el total de movimientos.',
  seasonal_change: 'Comparación con la media histórica del mismo mes.',
  year_comparison: 'Comparación con el mismo mes del año anterior.',
  event_impact: 'Días con uso atípico que coinciden con una fecha del calendario.',
};

export function formatInsightMetricValue(
  value: number | null | undefined,
  unit: InsightMetricUnit
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'Sin datos';
  }

  switch (unit) {
    case 'ratio':
      return `${Math.round(clampRatio(value) * 100)}%`;
    case 'minutes':
      return `${formatInteger(Math.round(value))} min`;
    case 'hour':
      return `${String(Math.round(value)).padStart(2, '0')}:00`;
    case 'count':
    case 'index':
    default:
      return formatInteger(Math.round(value));
  }
}

function clampRatio(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function formatInsightVariation(input: {
  variation: number | null | undefined;
  variationKind: InsightVariationKind;
  unit?: InsightMetricUnit;
}): string {
  const { variation, variationKind } = input;
  if (variation === null || variation === undefined || !Number.isFinite(variation)) {
    return 'Sin referencia equivalente';
  }

  const sign = variation >= 0 ? '+' : '-';
  switch (variationKind) {
    case 'percentage_points':
      return `${sign}${formatInteger(Math.round(Math.abs(variation) * 100))} pp`;
    case 'absolute':
      if (input.unit === 'hour') {
        return `${sign}${formatInteger(Math.round(Math.abs(variation)))} h`;
      }
      if (input.unit === 'minutes') {
        return `${sign}${formatInteger(Math.round(Math.abs(variation)))} min`;
      }
      return `${sign}${formatInteger(Math.round(Math.abs(variation)))}`;
    case 'ratio':
    default:
      return formatRatioDelta(variation);
  }
}

export function describeInsightVariation(input: {
  variation: number | null | undefined;
  variationKind: InsightVariationKind;
  unit?: InsightMetricUnit;
}): string {
  const { variation, variationKind } = input;
  if (variation === null || variation === undefined || !Number.isFinite(variation)) {
    return 'sin una referencia equivalente con cobertura suficiente';
  }

  const direction = variation >= 0 ? 'por encima' : 'por debajo';
  if (variationKind === 'percentage_points') {
    const points = formatInteger(Math.round(Math.abs(variation) * 100));
    return `${points} puntos porcentuales ${direction}`;
  }

  if (variationKind === 'absolute') {
    if (input.unit === 'hour') {
      const hours = Math.abs(Math.round(variation));
      return variation >= 0
        ? `${hours} ${hours === 1 ? 'hora' : 'horas'} más tarde`
        : `${hours} ${hours === 1 ? 'hora' : 'horas'} antes`;
    }
    return `${formatInsightVariation(input)} ${direction}`;
  }

  return `un ${formatRatioMagnitude(variation)} ${direction}`;
}

export function formatCoverageSummary(coverage: InsightCoverage): string {
  if (coverage.expectedDays <= 0) {
    return 'Sin periodo de referencia con días disponibles.';
  }
  return `${coverage.coveredDays} de ${coverage.expectedDays} días con datos (${Math.round(
    clampRatio(coverage.coveredDays / coverage.expectedDays) * 100
  )}%). ${coverage.sampleCount.toLocaleString('es-ES')} muestras agregadas.`;
}

export function formatSignedPercentRatio(variation: number | null): string {
  if (variation === null || !Number.isFinite(variation)) return 'Sin variación comparable';
  return `${variation >= 0 ? '+' : '-'}${Math.round(Math.abs(variation) * 100)}%`;
}

export function truncateText(text: string, maxLength = 155): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

const SPANISH_MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

const SPANISH_WEEKDAYS = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
] as const;

/** Etiqueta de día estable para copy y SSR (sin depender de la zona local). */
export function formatInsightDay(day: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(day);
  if (!match) return day;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** Etiqueta larga de día con día de la semana, en UTC y en español. */
export function formatInsightDayLong(day: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(day);
  if (!match) return day;
  const date = new Date(`${day}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return day;
  const monthName = SPANISH_MONTHS[Number(match[2]) - 1] ?? match[2];
  const weekday = SPANISH_WEEKDAYS[date.getUTCDay()] ?? '';
  return `${weekday} ${Number(match[3])} de ${monthName} de ${match[1]}`;
}

/** `2026-03` -> `marzo de 2026`. */
export function formatInsightMonth(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/u.exec(monthKey);
  if (!match) return monthKey;
  const monthName = SPANISH_MONTHS[Number(match[2]) - 1] ?? match[2];
  return `${monthName} de ${match[1]}`;
}

export function formatInsightPercent(
  fraction: number | null | undefined,
  decimals = 0
): string {
  if (fraction === null || fraction === undefined || !Number.isFinite(fraction)) {
    return 'Sin datos';
  }
  const value = fraction * 100;
  const formatter = new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  });
  return `${formatter.format(value)}%`;
}

export function formatInsightIndexValue(
  value: number | null | undefined,
  decimals = 1
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'Sin datos';
  }
  const formatter = new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: 0,
  });
  return formatter.format(value);
}

export function formatInsightRatioMagnitude(variation: number | null | undefined): string {
  if (variation === null || variation === undefined || !Number.isFinite(variation)) {
    return 'sin variación comparable';
  }
  return `${Math.round(Math.abs(variation) * 100)}%`;
}

export const INSIGHT_METHODOLOGY_NOTES: Record<InsightType, string> = {
  station_improvement:
    'Compara la actividad media por día activo de la estación frente al mes anterior, usando solo estaciones presentes y activas en ambos periodos. No implica que la estación cause más viajes.',
  station_decline:
    'Compara la actividad media por día activo de la estación frente al mes anterior, usando solo estaciones presentes y activas en ambos periodos. No atribuye la caída a una causa concreta.',
  district_improvement:
    'Agrega la actividad media por día activo de las estaciones activas del barrio y la compara con el mes anterior. Las estaciones nuevas, retiradas o inactivas quedan fuera.',
  activity_record:
    'Busca el máximo diario de actividad dentro de la ventana histórica disponible con muestras. Un récord es relativo a esa ventana, no una marca absoluta.',
  availability_record:
    'Usa el índice de equilibrio diario (0-100, más alto cuanto más cerca está la ocupación del 50%) y lo compara con la ventana histórica disponible con muestras.',
  longest_empty:
    'Usa las rachas críticas ya agregadas del mes (sin bicis disponibles) y muestra la duración máxima de una estación activa. No reconstruye causas ni viajes.',
  longest_full:
    'Usa las rachas críticas ya agregadas del mes (sin huecos libres) y muestra la duración máxima de una estación activa. No reconstruye causas ni viajes.',
  peak_hour_change:
    'Compara la hora con mayor ocupación media del perfil horario agregado del mes frente al mes anterior. La diferencia de horas es circular (0–23) y solo se publica si ambos picos son claros y el perfil cambia de forma apreciable en las dos horas. Es una media histórica, no una predicción.',
  unusual_day:
    'Compara cada día con la mediana de su mismo día de la semana mediante una medida robusta (mediana y MAD). Un día atípico no identifica por sí solo una causa.',
  weekend_pattern:
    'Compara la mediana de actividad diaria de laborables y fin de semana, excluyendo festivos del calendario configurado. Los días con muestras faltantes no se cuentan como cero.',
  night_activity:
    'Estima la proporción de movimiento neto agregado (salidas y llegadas estimadas) entre las 22:00 y las 05:59. Exige las 24 franjas horarias locales con muestras para no sesgar el reparto diurno/nocturno. No son viajes individuales observados.',
  seasonal_change:
    'Compara la actividad media diaria del mes con el mismo mes de años anteriores, normalizando por días del mes. Solo usa meses con datos suficientes.',
  year_comparison:
    'Compara la actividad media diaria del mes con el mismo mes del año anterior, normalizando por días para meses de distinta duración. No implica causalidad.',
  event_impact:
    'Señala días atípicos que coinciden con fechas del calendario de servicio configurado. La coincidencia temporal no demuestra que el acontecimiento causara el cambio.',
};

export function buildInsightMethodologyNote(
  type: InsightType,
  extra?: string | null
): string {
  const base = INSIGHT_METHODOLOGY_NOTES[type];
  const note = extra?.trim();
  return `${base}${note ? ` ${note}` : ''} Los días son días naturales de la zona horaria de la instancia y los cambios de hora no crean ni eliminan días del periodo. Se excluyen días sin muestras y las cifras son estimaciones agregadas, no viajes oficiales.`;
}

export function formatInsightPeriod(insight: Pick<Insight, 'periodStart' | 'periodEnd'>): string {
  const start = new Date(insight.periodStart);
  const end = new Date(insight.periodEnd);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '';
  const startDay = insight.periodStart.slice(0, 10);
  const endDay = insight.periodEnd.slice(0, 10);
  return startDay === endDay ? startDay : `${startDay} a ${endDay}`;
}

export function roundVariation(value: number | null): number | null {
  return value === null || !Number.isFinite(value) ? null : roundTo(value, 4);
}
