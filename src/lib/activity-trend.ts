import { median } from '@/lib/stats';

/**
 * Modelo puro de la actividad diaria estimada de la portada.
 *
 * La fuente son los agregados diarios de red (`DailySystemStat` vía
 * `getHistorySeries`): cada día es un índice de actividad, no un número de
 * viajes. Las ausencias se representan como `null` (nunca como cero) y los días
 * incompletos se marcan para no mezclarlos con días cerrados en las métricas.
 */

export const ACTIVITY_TREND_RANGES = ['7', '30', '90', 'all'] as const;
export type ActivityTrendRange = (typeof ACTIVITY_TREND_RANGES)[number];

export const DEFAULT_ACTIVITY_TREND_RANGE: ActivityTrendRange = '30';
export const ACTIVITY_TREND_MAX_DAYS = 365;

/** Un día se considera incompleto si tiene menos de la mitad de muestras habituales. */
const INCOMPLETE_SAMPLE_RATIO = 0.5;
const SAMPLE_REFERENCE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type ActivityTrendInputRow = {
  day: string;
  demandScore: number;
  sampleCount: number;
};

export type ActivityTrendDayStatus = 'complete' | 'incomplete' | 'missing';

export type ActivityTrendDay = {
  day: string;
  demandScore: number;
  sampleCount: number;
  incomplete: boolean;
};

export type ActivityTrendPayload = {
  status: 'ok' | 'empty' | 'error';
  generatedAt: string;
  today: string;
  firstDay: string | null;
  lastDay: string | null;
  medianSampleCount: number | null;
  days: ActivityTrendDay[];
};

export type ActivityTrendPoint = {
  day: string;
  demandScore: number | null;
  sampleCount: number;
  status: ActivityTrendDayStatus;
};

export type ActivityTrendStats = {
  average: number | null;
  max: number | null;
  min: number | null;
  maxDay: string | null;
  minDay: string | null;
  previousAverage: number | null;
  equivalentVariation: number | null;
  coveredDays: number;
  completeDays: number;
  incompleteDays: number;
  missingDays: number;
  expectedDays: number;
};

export type ActivityTrendView = {
  range: ActivityTrendRange;
  startDay: string;
  endDay: string;
  hasData: boolean;
  points: ActivityTrendPoint[];
  stats: ActivityTrendStats;
};

function parseDay(day: string): Date | null {
  if (!DAY_PATTERN.test(day)) {
    return null;
  }

  const date = new Date(`${day}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    return null;
  }

  return date;
}

function normalizeDay(day: string | null | undefined): string | null {
  if (typeof day !== 'string') {
    return null;
  }

  return parseDay(day) ? day : null;
}

function resolveToday(nowIso: string): string {
  const today = normalizeDay(nowIso.slice(0, 10));
  if (today) {
    return today;
  }

  return new Date().toISOString().slice(0, 10);
}

export function shiftActivityTrendDay(day: string, offsetDays: number): string {
  const date = parseDay(day);
  if (!date) {
    return day;
  }

  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function daysBetween(startDay: string, endDay: string): number {
  const start = parseDay(startDay);
  const end = parseDay(endDay);
  if (!start || !end) {
    return 0;
  }

  return Math.round((end.getTime() - start.getTime()) / DAY_MS);
}

function emptyStats(): ActivityTrendStats {
  return {
    average: null,
    max: null,
    min: null,
    maxDay: null,
    minDay: null,
    previousAverage: null,
    equivalentVariation: null,
    coveredDays: 0,
    completeDays: 0,
    incompleteDays: 0,
    missingDays: 0,
    expectedDays: 0,
  };
}

export function createEmptyActivityTrendPayload(
  nowIso: string,
  status: 'empty' | 'error' = 'empty',
): ActivityTrendPayload {
  return {
    status,
    generatedAt: nowIso,
    today: resolveToday(nowIso),
    firstDay: null,
    lastDay: null,
    medianSampleCount: null,
    days: [],
  };
}

function isFiniteNonNegative(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

/**
 * Normaliza filas ya agregadas. Descarta días futuros, inválidos o sin
 * muestras (una fila con `sampleCount = 0` es una ausencia, no un cero) y
 * marca como incompletos el día en curso y los días con cobertura parcial.
 */
export function buildActivityTrendPayload(
  rows: readonly ActivityTrendInputRow[],
  nowIso: string,
): ActivityTrendPayload {
  const today = resolveToday(nowIso);
  const byDay = new Map<string, ActivityTrendInputRow>();

  for (const raw of rows) {
    const day = normalizeDay(raw?.day);
    if (!day || day > today) {
      continue;
    }

    const demandScore = Number(raw.demandScore);
    const sampleCount = Number(raw.sampleCount);
    if (!isFiniteNonNegative(demandScore) || !Number.isFinite(sampleCount) || sampleCount <= 0) {
      continue;
    }

    const existing = byDay.get(day);
    if (!existing || sampleCount >= existing.sampleCount) {
      byDay.set(day, { day, demandScore, sampleCount });
    }
  }

  const normalized = [...byDay.values()]
    .sort((left, right) => left.day.localeCompare(right.day))
    .slice(-ACTIVITY_TREND_MAX_DAYS);

  if (normalized.length === 0) {
    return createEmptyActivityTrendPayload(nowIso, 'empty');
  }

  const referenceSamples = normalized
    .filter((row) => row.day < today)
    .slice(-SAMPLE_REFERENCE_DAYS)
    .map((row) => row.sampleCount);
  const medianSampleCount = referenceSamples.length > 0 ? median(referenceSamples) : null;
  const incompleteThreshold =
    medianSampleCount !== null && medianSampleCount > 0
      ? medianSampleCount * INCOMPLETE_SAMPLE_RATIO
      : 0;

  const days: ActivityTrendDay[] = normalized.map((row) => ({
    day: row.day,
    demandScore: row.demandScore,
    sampleCount: row.sampleCount,
    incomplete:
      row.day === today ||
      (incompleteThreshold > 0 && row.sampleCount < incompleteThreshold),
  }));

  return {
    status: 'ok',
    generatedAt: nowIso,
    today,
    firstDay: days[0]?.day ?? null,
    lastDay: days[days.length - 1]?.day ?? null,
    medianSampleCount,
    days,
  };
}

function emptyView(range: ActivityTrendRange, day: string): ActivityTrendView {
  return {
    range,
    startDay: day,
    endDay: day,
    hasData: false,
    points: [],
    stats: emptyStats(),
  };
}

function averageOf(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Construye la ventana visible para un rango. La secuencia es calendario real:
 * los huecos existen como puntos `missing` con valor `null`, no como ceros.
 */
export function buildActivityTrendView(
  payload: ActivityTrendPayload,
  range: ActivityTrendRange,
): ActivityTrendView {
  if (payload.status !== 'ok' || payload.days.length === 0) {
    return emptyView(range, payload.today);
  }

  const endDay = payload.today;
  let startDay: string;

  if (range === 'all') {
    const earliestAllowed = shiftActivityTrendDay(endDay, -(ACTIVITY_TREND_MAX_DAYS - 1));
    const firstObserved = payload.firstDay ?? endDay;
    startDay = firstObserved < earliestAllowed ? earliestAllowed : firstObserved;
  } else {
    const days = Number(range);
    startDay = shiftActivityTrendDay(endDay, -(days - 1));
  }

  const observedByDay = new Map(
    payload.days
      .filter((day) => day.day >= startDay && day.day <= endDay)
      .map((day) => [day.day, day]),
  );

  const totalDays = Math.max(0, daysBetween(startDay, endDay) + 1);
  const points: ActivityTrendPoint[] = Array.from({ length: totalDays }, (_, index) => {
    const day = shiftActivityTrendDay(startDay, index);
    const observed = observedByDay.get(day);

    if (!observed) {
      return {
        day,
        demandScore: null,
        sampleCount: 0,
        status: 'missing',
      };
    }

    return {
      day,
      demandScore: observed.demandScore,
      sampleCount: observed.sampleCount,
      status: observed.incomplete ? 'incomplete' : 'complete',
    };
  });

  const completePoints = points.filter(
    (point): point is ActivityTrendPoint & { demandScore: number } =>
      point.status === 'complete' && point.demandScore !== null,
  );
  const completeValues = completePoints.map((point) => point.demandScore);
  const average = averageOf(completeValues);

  let maxPoint: (ActivityTrendPoint & { demandScore: number }) | null = null;
  let minPoint: (ActivityTrendPoint & { demandScore: number }) | null = null;
  for (const point of completePoints) {
    if (!maxPoint || point.demandScore > maxPoint.demandScore) {
      maxPoint = point;
    }
    if (!minPoint || point.demandScore < minPoint.demandScore) {
      minPoint = point;
    }
  }

  let previousAverage: number | null = null;
  let equivalentVariation: number | null = null;
  if (range !== 'all') {
    const windowDays = Number(range);
    const previousEnd = shiftActivityTrendDay(startDay, -1);
    const previousStart = shiftActivityTrendDay(startDay, -windowDays);
    const previousValues = payload.days
      .filter(
        (day) =>
          !day.incomplete &&
          day.day >= previousStart &&
          day.day <= previousEnd,
      )
      .map((day) => day.demandScore);

    previousAverage = averageOf(previousValues);
    if (average !== null && previousAverage !== null && previousAverage > 0) {
      equivalentVariation = (average - previousAverage) / previousAverage;
    }
  }

  const incompleteDays = points.filter((point) => point.status === 'incomplete').length;
  const missingDays = points.filter((point) => point.status === 'missing').length;

  return {
    range,
    startDay,
    endDay,
    hasData: points.some((point) => point.status !== 'missing'),
    points,
    stats: {
      average,
      max: maxPoint?.demandScore ?? null,
      min: minPoint?.demandScore ?? null,
      maxDay: maxPoint?.day ?? null,
      minDay: minPoint?.day ?? null,
      previousAverage,
      equivalentVariation,
      coveredDays: completePoints.length + incompleteDays,
      completeDays: completePoints.length,
      incompleteDays,
      missingDays,
      expectedDays: points.length,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Validación estructural para no servir entradas de caché corruptas. */
export function isActivityTrendPayload(value: unknown): value is ActivityTrendPayload {
  if (!isRecord(value)) {
    return false;
  }

  const status = value.status;
  if (status !== 'ok' && status !== 'empty' && status !== 'error') {
    return false;
  }

  if (
    typeof value.generatedAt !== 'string' ||
    typeof value.today !== 'string' ||
    normalizeDay(value.today) === null ||
    !(value.firstDay === null || normalizeDay(value.firstDay as string)) ||
    !(value.lastDay === null || normalizeDay(value.lastDay as string)) ||
    !(value.medianSampleCount === null || typeof value.medianSampleCount === 'number') ||
    !Array.isArray(value.days)
  ) {
    return false;
  }

  return value.days.every((day) => {
    if (!isRecord(day)) {
      return false;
    }

    return (
      typeof day.day === 'string' &&
      normalizeDay(day.day) !== null &&
      typeof day.demandScore === 'number' &&
      Number.isFinite(day.demandScore) &&
      day.demandScore >= 0 &&
      typeof day.sampleCount === 'number' &&
      Number.isFinite(day.sampleCount) &&
      day.sampleCount > 0 &&
      typeof day.incomplete === 'boolean'
    );
  });
}
