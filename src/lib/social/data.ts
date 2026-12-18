/**
 * Helpers puros del agente social: fechas Europe/Madrid, agregacion por
 * distrito, anomalias robustas y seleccion de estaciones.
 *
 * Sin base de datos, sin red y sin relojes implicitos: quien necesite "ahora"
 * lo pasa como argumento. Asi los cuatro slots comparten la misma aritmetica
 * de semanas/meses y se puede probar el cambio de hora sin mocks.
 */

import { distanceMeters } from '@/lib/nearest-station';
import { median } from '@/lib/stats';
import { isValidMonthKey, previousMonthKey } from '@/lib/months';
import { SOCIAL_FEATURE_THEMES } from '@/lib/social/types';
import { getInstanceTimezone } from '@/lib/instance-config';
import type {
  SocialDistrictDemandRow,
  SocialDistrictFrictionRow,
  SocialBikeSample,
  SocialDistrictStats,
  SocialDroppingStation,
  SocialEveningStationProfile,
  SocialFeatureTheme,
  SocialMorningStationProfile,
  SocialNearbyAlternative,
  SocialPeriodRange,
  SocialSlot,
  SocialStationCandidate,
  SocialStationSelection,
  SocialWeekRange,
} from '@/lib/social/types';

export function getSocialTimezone(): string {
  return getInstanceTimezone();
}
export const SOCIAL_ANOMALY_Z_THRESHOLD = 2.5;
export const SOCIAL_ANOMALY_FALLBACK_RATIO = 0.35;
export const SOCIAL_ANOMALY_MIN_SAMPLES = 3;

/** Horario local y expresion cron de cada slot (paso 4 los registra). */
export const SOCIAL_SLOT_SCHEDULE: Record<
  SocialSlot,
  { hour: number; minute: number; cron: string }
> = {
  morning: { hour: 8, minute: 30, cron: '30 8 * * *' },
  midday: { hour: 13, minute: 0, cron: '0 13 * * *' },
  afternoon: { hour: 18, minute: 30, cron: '30 18 * * *' },
  feature: { hour: 9, minute: 0, cron: '0 9 * * 3' },
  weekly: { hour: 9, minute: 0, cron: '0 9 * * 1' },
  monthly: { hour: 10, minute: 0, cron: '0 10 1 * *' },
};

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const zonedFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getZonedFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = zonedFormatterCache.get(timeZone);
  if (cached) {
    return cached;
  }

  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  zonedFormatterCache.set(timeZone, formatter);
  return formatter;
}

export type ZonedDateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function readPart(parts: Intl.DateTimeFormatPart[], type: string): number {
  const value = parts.find((part) => part.type === type)?.value;
  return value === undefined ? Number.NaN : Number.parseInt(value, 10);
}

/** Partes de calendario/reloj en la zona indicada. */
export function getZonedParts(date: Date, timeZone: string = getInstanceTimezone()): ZonedDateParts {
  const parts = getZonedFormatter(timeZone).formatToParts(date);

  return {
    year: readPart(parts, 'year'),
    month: readPart(parts, 'month'),
    day: readPart(parts, 'day'),
    hour: readPart(parts, 'hour'),
    minute: readPart(parts, 'minute'),
    second: readPart(parts, 'second'),
  };
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** `YYYY-MM-DD` en la zona indicada (no en UTC). */
export function toDateKey(date: Date, timeZone: string = getInstanceTimezone()): string {
  const parts = getZonedParts(date, timeZone);
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

export function isValidDateKey(value: string): boolean {
  if (!DATE_KEY_PATTERN.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export function parseDateKey(value: string): Date {
  if (!isValidDateKey(value)) {
    throw new Error(`Invalid social date key: ${value}`);
  }

  return new Date(`${value}T00:00:00.000Z`);
}

/** Suma dias a una clave de fecha sin cruzar por zonas horarias. */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey);
  date.setUTCDate(date.getUTCDate() + Math.trunc(days));
  return date.toISOString().slice(0, 10);
}

/** Dia ISO: 1 = lunes ... 7 = domingo. */
export function getIsoWeekday(dateKey: string): number {
  const day = parseDateKey(dateKey).getUTCDay();
  return day === 0 ? 7 : day;
}

/** Lunes de la semana que contiene `dateKey`. */
export function startOfWeek(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const offset = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - offset);
  return date.toISOString().slice(0, 10);
}

/**
 * Convierte una hora de pared en Europe/Madrid a un instante UTC. El doble
 * calculo de offset resuelve tambien los cambios de hora; las horas
 * inexistentes (02:30 del salto de primavera) caen al instante posterior.
 */
export function zonedTimeToUtc(
  dateKey: string,
  hour: number,
  minute: number,
  timeZone: string = getInstanceTimezone()
): Date {
  const date = parseDateKey(dateKey);
  const localMs = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    hour,
    minute,
    0,
    0
  );

  const firstGuess = localMs - getTimeZoneOffsetMs(new Date(localMs), timeZone);
  return new Date(localMs - getTimeZoneOffsetMs(new Date(firstGuess), timeZone));
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = getZonedParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );

  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Semana completa (lunes 00:00 a lunes siguiente 00:00) que contiene la fecha. */
export function getWeekRange(
  dateKey: string,
  timeZone: string = getInstanceTimezone()
): SocialWeekRange {
  const weekStart = startOfWeek(dateKey);
  const nextWeekStart = addDaysToDateKey(weekStart, 7);

  return {
    weekStart,
    weekEnd: addDaysToDateKey(weekStart, 6),
    startIso: zonedTimeToUtc(weekStart, 0, 0, timeZone).toISOString(),
    endExclusiveIso: zonedTimeToUtc(nextWeekStart, 0, 0, timeZone).toISOString(),
  };
}

/** Ultima semana completa anterior a la que contiene `now`. */
export function getPreviousWeekRange(
  now: Date,
  timeZone: string = getInstanceTimezone()
): SocialWeekRange {
  const current = getWeekRange(toDateKey(now, timeZone), timeZone);
  return getWeekRange(addDaysToDateKey(current.weekStart, -7), timeZone);
}

/** Ventana de las ultimas `weeks` semanas completas, terminando el lunes actual. */
export function getCompletedWeeksRange(
  now: Date,
  weeks: number,
  timeZone: string = getInstanceTimezone()
): SocialPeriodRange {
  const safeWeeks = Math.max(1, Math.trunc(weeks));
  const current = getWeekRange(toDateKey(now, timeZone), timeZone);
  const startDateKey = addDaysToDateKey(current.weekStart, -7 * safeWeeks);

  return {
    startDateKey,
    endDateKey: addDaysToDateKey(current.weekStart, -1),
    startIso: zonedTimeToUtc(startDateKey, 0, 0, timeZone).toISOString(),
    endExclusiveIso: zonedTimeToUtc(current.weekStart, 0, 0, timeZone).toISOString(),
  };
}

/** `YYYY-MM` en la zona indicada. */
export function getMonthKey(date: Date, timeZone: string = getInstanceTimezone()): string {
  const parts = getZonedParts(date, timeZone);
  return `${parts.year}-${pad2(parts.month)}`;
}

export function getPreviousMonthKey(date: Date, timeZone: string = getInstanceTimezone()): string {
  return previousMonthKey(getMonthKey(date, timeZone)) ?? '';
}

/** Rango del mes natural completo en la zona indicada. */
export function getMonthRange(
  monthKey: string,
  timeZone: string = getInstanceTimezone()
): SocialPeriodRange {
  if (!isValidMonthKey(monthKey)) {
    throw new Error(`Invalid social month key: ${monthKey}`);
  }

  const [year, month] = monthKey.split('-').map(Number);
  const startDateKey = `${monthKey}-01`;
  const nextMonthStart = new Date(Date.UTC(year ?? 1970, month ?? 1, 1));
  const endExclusiveDateKey = nextMonthStart.toISOString().slice(0, 10);

  return {
    startDateKey,
    endDateKey: addDaysToDateKey(endExclusiveDateKey, -1),
    startIso: zonedTimeToUtc(startDateKey, 0, 0, timeZone).toISOString(),
    endExclusiveIso: zonedTimeToUtc(endExclusiveDateKey, 0, 0, timeZone).toISOString(),
  };
}

/** Clave de estado que identifica una ejecucion del slot. */
export function getSlotDateKey(
  slot: SocialSlot,
  now: Date,
  timeZone: string = getInstanceTimezone()
): string {
  if (slot === 'weekly') {
    return startOfWeek(toDateKey(now, timeZone));
  }

  if (slot === 'monthly') {
    const parts = getZonedParts(now, timeZone);
    return `${parts.year}-${pad2(parts.month)}`;
  }

  return toDateKey(now, timeZone);
}

/** Instante local en el que vence el slot para la fecha en curso. */
export function getSlotDueAt(
  slot: SocialSlot,
  now: Date,
  timeZone: string = getInstanceTimezone()
): Date {
  const schedule = SOCIAL_SLOT_SCHEDULE[slot];
  const dateKey =
    slot === 'weekly'
      ? startOfWeek(toDateKey(now, timeZone))
      : slot === 'monthly'
        ? `${getMonthKey(now, timeZone)}-01`
        : toDateKey(now, timeZone);

  return zonedTimeToUtc(dateKey, schedule.hour, schedule.minute, timeZone);
}

/** Dentro de la ventana de recuperacion posterior al vencimiento. */
export function isSocialSlotDue(
  slot: SocialSlot,
  now: Date,
  catchupMinutes: number,
  timeZone: string = getInstanceTimezone()
): boolean {
  const dueAt = getSlotDueAt(slot, now, timeZone);
  const elapsedMs = now.getTime() - dueAt.getTime();
  const windowMs = Math.max(0, catchupMinutes) * 60_000;

  return elapsedMs >= 0 && elapsedMs <= windowMs;
}

function compareText(left: string, right: string): number {
  if (left === right) {
    return 0;
  }

  return left < right ? -1 : 1;
}

function finiteNumber(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

type DistrictAccumulator = {
  district: string;
  stationIds: Set<string>;
  activityIndex: number;
  previousActivityIndex: number;
  emptyHours: number;
  fullHours: number;
  totalHours: number;
};

function resolveDistrict(
  row: { stationId: string; district?: string | null },
  districtByStation?: ReadonlyMap<string, string>
): string | null {
  const direct = row.district?.trim();
  if (direct) {
    return direct;
  }

  const mapped = districtByStation?.get(row.stationId)?.trim();
  return mapped ? mapped : null;
}

/**
 * Agrega actividad y friccion por distrito. Las filas sin nombre de distrito
 * (ni en la fila ni en el mapa) se ignoran: no se inventan barrios.
 */
export function aggregateDistrictStats(input: {
  current: readonly SocialDistrictDemandRow[];
  previous?: readonly SocialDistrictDemandRow[];
  friction?: readonly SocialDistrictFrictionRow[];
  districtByStation?: ReadonlyMap<string, string>;
}): SocialDistrictStats[] {
  const accumulators = new Map<string, DistrictAccumulator>();

  const getAccumulator = (district: string): DistrictAccumulator => {
    const existing = accumulators.get(district);
    if (existing) {
      return existing;
    }

    const created: DistrictAccumulator = {
      district,
      stationIds: new Set<string>(),
      activityIndex: 0,
      previousActivityIndex: 0,
      emptyHours: 0,
      fullHours: 0,
      totalHours: 0,
    };
    accumulators.set(district, created);
    return created;
  };

  for (const row of input.current) {
    const district = resolveDistrict(row, input.districtByStation);
    if (!district) {
      continue;
    }

    const accumulator = getAccumulator(district);
    accumulator.stationIds.add(row.stationId);
    accumulator.activityIndex += finiteNumber(row.activityIndex);
  }

  for (const row of input.previous ?? []) {
    const district = resolveDistrict(row, input.districtByStation);
    if (!district) {
      continue;
    }

    const accumulator = getAccumulator(district);
    accumulator.stationIds.add(row.stationId);
    accumulator.previousActivityIndex += finiteNumber(row.activityIndex);
  }

  for (const row of input.friction ?? []) {
    const district = resolveDistrict(row, input.districtByStation);
    if (!district) {
      continue;
    }

    const accumulator = getAccumulator(district);
    accumulator.stationIds.add(row.stationId);
    accumulator.emptyHours += finiteNumber(row.emptyHours);
    accumulator.fullHours += finiteNumber(row.fullHours);
    accumulator.totalHours += finiteNumber(row.totalHours);
  }

  return Array.from(accumulators.values())
    .map((accumulator) => ({
      district: accumulator.district,
      stationCount: accumulator.stationIds.size,
      activityIndex: accumulator.activityIndex,
      previousActivityIndex: accumulator.previousActivityIndex,
      growthRatio:
        accumulator.previousActivityIndex > 0
          ? (accumulator.activityIndex - accumulator.previousActivityIndex) /
            accumulator.previousActivityIndex
          : null,
      emptyHours: accumulator.emptyHours,
      fullHours: accumulator.fullHours,
      totalHours: accumulator.totalHours,
      frictionRate:
        accumulator.totalHours > 0
          ? (accumulator.emptyHours + accumulator.fullHours) / accumulator.totalHours
          : 0,
    }))
    .sort(
      (left, right) =>
        right.activityIndex - left.activityIndex ||
        compareText(left.district, right.district)
    );
}

/**
 * Uso medio por estacion. Comparar distritos por la suma bruta premia a los que
 * tienen mas estaciones; por estacion el ranking es justo entre barrios de
 * distinto tamano.
 */
export function activityPerStation(entry: SocialDistrictStats): number {
  return entry.stationCount > 0 ? entry.activityIndex / entry.stationCount : entry.activityIndex;
}

/** Top N por uso medio por estacion; empate resuelto por nombre de distrito. */
export function topDistrictsByActivity(
  stats: readonly SocialDistrictStats[],
  limit = 3
): SocialDistrictStats[] {
  const safeLimit = Math.max(0, Math.trunc(limit));
  if (safeLimit === 0) {
    return [];
  }

  return [...stats]
    .sort(
      (left, right) =>
        activityPerStation(right) - activityPerStation(left) ||
        compareText(left.district, right.district)
    )
    .slice(0, safeLimit);
}

/** Cuantos destacados recientes se evitan antes de repetir barrio. */
export const SOCIAL_SPOTLIGHT_HISTORY = 6;

/**
 * Nombre de distrito comparable: sin tildes, sin mayusculas y con espacios
 * colapsados. El GeoJSON y el historial pueden no coincidir byte a byte.
 */
export function normalizeDistrictName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/gu, ' ')
    .trim()
    .toLowerCase();
}

/** Numero de semana ISO-8601 (lunes como primer dia) de una clave de fecha. */
function isoWeekNumber(dateKey: string): number {
  const date = parseDateKey(dateKey);
  const weekdayFromMonday = (date.getUTCDay() + 6) % 7;
  // El jueves define a que ano pertenece la semana ISO.
  date.setUTCDate(date.getUTCDate() - weekdayFromMonday + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const firstWeekdayFromMonday = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstWeekdayFromMonday + 3);

  return (
    1 +
    Math.round((date.getTime() - firstThursday.getTime()) / (7 * 24 * 60 * 60 * 1000))
  );
}

/**
 * Tema de la pieza semanal de variedad. Rota cada semana ISO sobre cinco temas,
 * de forma determinista: la misma fecha siempre produce el mismo tema y ninguno
 * se repite antes de cinco semanas.
 */
export function getFeatureTheme(dateKey: string): SocialFeatureTheme {
  return SOCIAL_FEATURE_THEMES[(isoWeekNumber(dateKey) - 1) % SOCIAL_FEATURE_THEMES.length]!;
}

/**
 * Barrio destacado de la semana. Es un foco editorial, no un ranking: no
 * afirma que sea el mejor ni el peor, solo reparte el foco territorial.
 *
 * Reglas deterministas:
 * - Solo distritos con estaciones.
 * - Evita los `SOCIAL_SPOTLIGHT_HISTORY` ultimos destacados si queda alguno
 *   libre; entre los libres rota por numero de semana ISO.
 * - Si todos han salido, elige el menos reciente (el ultimo del historial).
 * - Empates y orden se resuelven por nombre normalizado.
 */
export function pickSpotlightDistrict(
  districts: readonly SocialDistrictStats[],
  recentDistrictNames: readonly string[],
  weekStart: string
): SocialDistrictStats | null {
  const candidates = districts
    .filter((entry) => entry.stationCount > 0)
    .sort((left, right) =>
      compareText(normalizeDistrictName(left.district), normalizeDistrictName(right.district))
    );

  if (candidates.length === 0) {
    return null;
  }

  // `recentDistrictNames` llega de mas reciente a mas antiguo.
  const recent = recentDistrictNames
    .map(normalizeDistrictName)
    .filter(Boolean)
    .slice(0, SOCIAL_SPOTLIGHT_HISTORY);
  const recentSet = new Set(recent);

  const available = candidates.filter(
    (entry) => !recentSet.has(normalizeDistrictName(entry.district))
  );

  if (available.length > 0) {
    return available[isoWeekNumber(weekStart) % available.length]!;
  }

  // Todos han salido: el menos reciente es el que queda mas atras en el historial.
  let leastRecent = candidates[0]!;
  let leastRecentIndex = -1;
  for (const entry of candidates) {
    const index = recent.lastIndexOf(normalizeDistrictName(entry.district));
    if (index > leastRecentIndex) {
      leastRecent = entry;
      leastRecentIndex = index;
    }
  }

  return leastRecent;
}

/** Un distrito necesita al menos este porcentaje de la mediana previa para comparar. */
const GROWTH_MIN_BASE_SHARE = 0.25;

/**
 * Distritos con referencia previa, de mayor a menor crecimiento. Se descartan
 * los que partian de una base minuscula: "sube un 80%" sobre casi nada es ruido.
 */
export function topDistrictsByGrowth(
  stats: readonly SocialDistrictStats[],
  limit = 1
): SocialDistrictStats[] {
  const safeLimit = Math.max(0, Math.trunc(limit));
  if (safeLimit === 0) {
    return [];
  }

  const previous = stats
    .map((entry) => entry.previousActivityIndex)
    .filter((value) => value > 0)
    .sort((left, right) => left - right);
  const median =
    previous.length === 0
      ? 0
      : previous.length % 2 === 1
        ? previous[(previous.length - 1) / 2]!
        : (previous[previous.length / 2 - 1]! + previous[previous.length / 2]!) / 2;
  const minBase = median * GROWTH_MIN_BASE_SHARE;

  return stats
    .filter((entry) => entry.growthRatio !== null && entry.previousActivityIndex >= minBase)
    .sort(
      (left, right) =>
        (right.growthRatio ?? 0) - (left.growthRatio ?? 0) ||
        compareText(left.district, right.district)
    )
    .slice(0, safeLimit);
}

/** Distritos con horas observadas, de mayor a menor tasa de friccion. */
export function topDistrictsByFriction(
  stats: readonly SocialDistrictStats[],
  limit = 1
): SocialDistrictStats[] {
  const safeLimit = Math.max(0, Math.trunc(limit));
  if (safeLimit === 0) {
    return [];
  }

  return stats
    .filter((entry) => entry.totalHours > 0)
    .sort(
      (left, right) =>
        right.frictionRate - left.frictionRate ||
        compareText(left.district, right.district)
    )
    .slice(0, safeLimit);
}

export type RobustBaseline = {
  median: number;
  mad: number;
  sampleCount: number;
};

export type RobustAnomalyMethod = 'mad' | 'fallback';

export type RobustAnomaly = {
  value: number;
  baseline: number;
  mad: number;
  zScore: number | null;
  deviationRatio: number;
  isAnomaly: boolean;
  direction: 'up' | 'down';
  method: RobustAnomalyMethod;
};

export type RobustAnomalyOptions = {
  zThreshold?: number;
  fallbackRatio?: number;
  minSamples?: number;
};

/** Mediana de las desviaciones absolutas respecto a la mediana. */
export function medianAbsoluteDeviation(values: readonly number[], center?: number): number {
  if (values.length === 0) {
    return 0;
  }

  const baseline = center ?? median([...values]);
  return median(values.map((value) => Math.abs(value - baseline)));
}

export function buildRobustBaseline(
  values: readonly number[],
  minSamples = SOCIAL_ANOMALY_MIN_SAMPLES
): RobustBaseline | null {
  const valid = values.filter((value) => Number.isFinite(value));
  if (valid.length < Math.max(1, Math.trunc(minSamples))) {
    return null;
  }

  const center = median(valid);
  return {
    median: center,
    mad: medianAbsoluteDeviation(valid, center),
    sampleCount: valid.length,
  };
}

/**
 * Desviacion robusta de un valor frente a su referencia (mismo dia de la
 * semana y hora). Con MAD > 0 usa z = 0.6745 * desviacion / MAD y el umbral 2.5;
 * con MAD = 0 cae al 35 % de desviacion relativa, igual que
 * `service-anomalies.ts`. Devuelve `null` si no hay muestras suficientes.
 */
export function evaluateRobustAnomaly(
  value: number,
  baselineValues: readonly number[],
  options: RobustAnomalyOptions = {}
): RobustAnomaly | null {
  if (!Number.isFinite(value)) {
    return null;
  }

  const baseline = buildRobustBaseline(
    baselineValues,
    options.minSamples ?? SOCIAL_ANOMALY_MIN_SAMPLES
  );
  if (!baseline) {
    return null;
  }

  const zThreshold = options.zThreshold ?? SOCIAL_ANOMALY_Z_THRESHOLD;
  const fallbackRatio = options.fallbackRatio ?? SOCIAL_ANOMALY_FALLBACK_RATIO;
  const deviationRatio =
    baseline.median > 0 ? (value - baseline.median) / baseline.median : 0;

  let zScore: number | null = null;
  let method: RobustAnomalyMethod;
  let isAnomaly: boolean;

  if (baseline.mad > 0) {
    zScore = (0.6745 * (value - baseline.median)) / baseline.mad;
    method = 'mad';
    isAnomaly = Math.abs(zScore) >= zThreshold;
  } else {
    method = 'fallback';
    isAnomaly = Math.abs(deviationRatio) >= fallbackRatio;
  }

  return {
    value,
    baseline: baseline.median,
    mad: baseline.mad,
    zScore,
    deviationRatio,
    isAnomaly,
    direction: value >= baseline.median ? 'up' : 'down',
    method,
  };
}

export type HourlyActivitySample = {
  /** Dia ISO: 1 = lunes ... 7 = domingo. */
  weekday: number;
  hour: number;
  activityIndex: number;
};

/** Muestras de la misma hora y dia de la semana para construir la referencia. */
export function collectHourlyActivityBaseline(
  samples: readonly HourlyActivitySample[],
  weekday: number,
  hour: number
): number[] {
  return samples
    .filter(
      (sample) =>
        sample.weekday === weekday &&
        sample.hour === hour &&
        Number.isFinite(sample.activityIndex)
    )
    .map((sample) => sample.activityIndex);
}

export function evaluateHourlyActivityAnomaly(
  value: number,
  samples: readonly HourlyActivitySample[],
  weekday: number,
  hour: number,
  options: RobustAnomalyOptions = {}
): RobustAnomaly | null {
  return evaluateRobustAnomaly(
    value,
    collectHourlyActivityBaseline(samples, weekday, hour),
    options
  );
}

/**
 * Cohorte de estaciones "habituales" para una franja: las `cohortSize` con
 * mayor proporcion historica de horas agotadas. Sin perfiles se usa la red
 * completa para no dejar la story vacia por falta de historico.
 */
function buildCohort<T extends SocialStationCandidate>(
  stations: readonly T[],
  profiles: ReadonlyArray<{ stationId: string; share: number }>,
  cohortSize: number
): {
  cohort: T[];
  profiled: T[];
  shareOf: (station: T) => number;
  hasProfiles: boolean;
} {
  const stationById = new Map(stations.map((station) => [station.id, station]));
  const profileById = new Map<string, { stationId: string; share: number }>();
  for (const profile of profiles) {
    if (stationById.has(profile.stationId)) {
      profileById.set(profile.stationId, profile);
    }
  }

  if (profileById.size === 0) {
    const all = [...stations].sort((left, right) => compareText(left.id, right.id));
    return {
      cohort: all,
      profiled: all,
      shareOf: () => 0,
      hasProfiles: false,
    };
  }

  const ranked = Array.from(profileById.values()).sort(
    (left, right) =>
      finiteNumber(right.share) - finiteNumber(left.share) ||
      compareText(left.stationId, right.stationId)
  );
  const shareByStation = new Map(
    ranked.map((profile) => [profile.stationId, finiteNumber(profile.share)])
  );
  const profiled = ranked
    .map((profile) => stationById.get(profile.stationId))
    .filter((station): station is T => station !== undefined);

  return {
    cohort: profiled.slice(0, cohortSize),
    profiled,
    shareOf: (station) => shareByStation.get(station.id) ?? 0,
    hasProfiles: true,
  };
}

/**
 * Prioridad de rotacion: 0 = no salio recientemente, 1 = salio. Se usa siempre
 * por detras de la gravedad (bicis/huecos) y por delante del historico, para
 * que una estacion critica nunca se oculte solo por haber salido ayer.
 */
function recentPenalty(stationId: string, recentStationIds: ReadonlySet<string>): number {
  return recentStationIds.has(stationId) ? 1 : 0;
}

/**
 * Prioridad de cobertura diaria: 0 = aun no salio hoy, 1 = ya salio en una
 * pieza anterior del mismo dia. Desempata despues de la gravedad actual y
 * antes de la recencia de siete dias; nunca filtra una estacion critica.
 */
function sameDayPenalty(
  stationId: string,
  sameDayStationIds: ReadonlySet<string>
): number {
  return sameDayStationIds.has(stationId) ? 1 : 0;
}

/**
 * Selecciona las estaciones de la story de manana:
 *
 * 1. Cohorte de estaciones habituales por `emptyShare` historico (top `cohortSize`).
 * 2. Dentro de la cohorte, las `limit` con `bikesAvailable <= 0`.
 * 3. Si no hay ninguna agotada, las `limit` con estado ciudadano `low`
 *    (poca disponibilidad).
 *
 * Regla de rotacion: dentro de la misma gravedad (mismas bicis o mismos
 * huecos), una estacion que ya salio hoy pierde el desempate antes que una que
 * salio en piezas recientes, y una reciente antes que una que no. Nunca se
 * descarta una estacion critica por ser reciente o por haber salido antes el
 * mismo dia: la gravedad manda y los desempates solo ordenan entre iguales.
 * En modo `none` (todo va bien) se prioriza no-same-day, no-reciente,
 * historico e id, y se usa todo el conjunto con perfil para rotar fuera de la
 * cohorte habitual.
 *
 * Todo orden es determinista; si no hay perfiles se usa la red completa como
 * cohorte para no dejar la story vacia por falta de historico.
 */
export function selectMorningStations<T extends SocialStationCandidate>(input: {
  stations: readonly T[];
  profiles?: readonly SocialMorningStationProfile[];
  limit?: number;
  cohortSize?: number;
  /** IDs que salieron en piezas recientes; solo desempata, no filtra. */
  recentStationIds?: readonly string[];
  /** IDs que ya salieron hoy; desempata antes que la recencia. */
  sameDayStationIds?: readonly string[];
}): SocialStationSelection<T> {
  const limit = Math.max(1, Math.trunc(input.limit ?? 3));
  const cohortSize = Math.max(limit, Math.trunc(input.cohortSize ?? 40));
  const recent = new Set(input.recentStationIds ?? []);
  const sameDay = new Set(input.sameDayStationIds ?? []);
  const {
    cohort,
    profiled,
    shareOf: emptyShare,
    hasProfiles,
  } = buildCohort(
    input.stations,
    (input.profiles ?? []).map((profile) => ({
      stationId: profile.stationId,
      share: profile.emptyShare,
    })),
    cohortSize
  );

  const emptyStations = cohort
    .filter((station) => station.bikesAvailable <= 0)
    .sort(
      (left, right) =>
        left.bikesAvailable - right.bikesAvailable ||
        sameDayPenalty(left.id, sameDay) - sameDayPenalty(right.id, sameDay) ||
        recentPenalty(left.id, recent) - recentPenalty(right.id, recent) ||
        emptyShare(right) - emptyShare(left) ||
        compareText(left.id, right.id)
    );

  if (emptyStations.length > 0) {
    return { mode: 'empty', stations: emptyStations.slice(0, limit) };
  }

  // Pocas bicis = quedan 1 o 2. (`getCitizenStatus` tambien marca "low" una
  // estacion llena con pocos huecos, que en la manana no es un problema.)
  const lowStations = cohort
    .filter(
      (station) =>
        station.capacity > 0 && station.bikesAvailable > 0 && station.bikesAvailable < 3
    )
    .sort(
      (left, right) =>
        left.bikesAvailable - right.bikesAvailable ||
        sameDayPenalty(left.id, sameDay) - sameDayPenalty(right.id, sameDay) ||
        recentPenalty(left.id, recent) - recentPenalty(right.id, recent) ||
        emptyShare(right) - emptyShare(left) ||
        compareText(left.id, right.id)
    );

  if (lowStations.length > 0) {
    return { mode: 'low', stations: lowStations.slice(0, limit) };
  }

  // Buenas noticias concretas: las habituales, con las bicis que tienen ahora.
  // Sin perfil historico no hay "habituales", asi que no se inventa la lista.
  // Aqui no hay gravedad: rotar es el unico criterio ademas del historico.
  // Se usa el conjunto completo con perfil, no solo la cohorte top, para que
  // los dias sin incidencias alcancen la cola larga de estaciones.
  const rotatedCohort = [...profiled].sort(
    (left, right) =>
      sameDayPenalty(left.id, sameDay) - sameDayPenalty(right.id, sameDay) ||
      recentPenalty(left.id, recent) - recentPenalty(right.id, recent) ||
      emptyShare(right) - emptyShare(left) ||
      compareText(left.id, right.id)
  );

  return {
    mode: 'none',
    stations: hasProfiles ? rotatedCohort.slice(0, limit) : [],
  };
}

/**
 * Espejo de la manana para la story de la tarde ("donde dejar la bici"):
 *
 * 1. Cohorte de estaciones que suelen quedarse sin huecos (`fullShare`).
 * 2. Dentro de la cohorte, las `limit` con `anchorsFree <= 0`.
 * 3. Si no hay ninguna llena, las `limit` con 1 o 2 huecos libres.
 * 4. Con `fallbackToCohort`, si la cohorte no tiene ningun problema se
 *    devuelve igualmente como `none` con sus huecos actuales. Es el espejo de
 *    `selectMorningStations` y lo usa la story de manana para ensenar siempre
 *    las dos caras.
 *
 * La recencia solo desempata entre estaciones con la misma gravedad (mismos
 * huecos); las que ya salieron hoy pierden ese desempate antes que las
 * recientes. En modo `none` se prioriza no-same-day, no-reciente, historico e
 * id sobre todo el conjunto con perfil.
 */
export function selectEveningStations<T extends SocialStationCandidate>(input: {
  stations: readonly T[];
  profiles?: readonly SocialEveningStationProfile[];
  limit?: number;
  cohortSize?: number;
  fallbackToCohort?: boolean;
  /** IDs que salieron en piezas recientes; solo desempata, no filtra. */
  recentStationIds?: readonly string[];
  /** IDs que ya salieron hoy; desempata antes que la recencia. */
  sameDayStationIds?: readonly string[];
}): SocialStationSelection<T> {
  const limit = Math.max(1, Math.trunc(input.limit ?? 3));
  const cohortSize = Math.max(limit, Math.trunc(input.cohortSize ?? 40));
  const recent = new Set(input.recentStationIds ?? []);
  const sameDay = new Set(input.sameDayStationIds ?? []);
  const {
    cohort,
    profiled,
    shareOf: fullShare,
    hasProfiles,
  } = buildCohort(
    input.stations,
    (input.profiles ?? []).map((profile) => ({
      stationId: profile.stationId,
      share: profile.fullShare,
    })),
    cohortSize
  );

  const fullStations = cohort
    .filter((station) => station.capacity > 0 && station.anchorsFree <= 0)
    .sort(
      (left, right) =>
        sameDayPenalty(left.id, sameDay) - sameDayPenalty(right.id, sameDay) ||
        recentPenalty(left.id, recent) - recentPenalty(right.id, recent) ||
        fullShare(right) - fullShare(left) ||
        compareText(left.id, right.id)
    );

  if (fullStations.length > 0) {
    return { mode: 'full', stations: fullStations.slice(0, limit) };
  }

  const lowStations = cohort
    .filter((station) => station.capacity > 0 && station.anchorsFree > 0 && station.anchorsFree < 3)
    .sort(
      (left, right) =>
        left.anchorsFree - right.anchorsFree ||
        sameDayPenalty(left.id, sameDay) - sameDayPenalty(right.id, sameDay) ||
        recentPenalty(left.id, recent) - recentPenalty(right.id, recent) ||
        fullShare(right) - fullShare(left) ||
        compareText(left.id, right.id)
    );

  if (lowStations.length > 0) {
    return { mode: 'low', stations: lowStations.slice(0, limit) };
  }

  const rotatedCohort = [...profiled].sort(
    (left, right) =>
      sameDayPenalty(left.id, sameDay) - sameDayPenalty(right.id, sameDay) ||
      recentPenalty(left.id, recent) - recentPenalty(right.id, recent) ||
      fullShare(right) - fullShare(left) ||
      compareText(left.id, right.id)
  );

  // Sin problema inmediato, pero con historico: la story de manana quiere
  // nombrar igualmente las que suelen llenarse, con los huecos que tengan ahora.
  return {
    mode: 'none',
    stations:
      input.fallbackToCohort && hasProfiles ? rotatedCohort.slice(0, limit) : [],
  };
}

/** Distancia maxima para que una estacion sea una alternativa util a pie. */
const ALTERNATIVE_MAX_METERS = 600;
/** Bicis o huecos minimos: con 1 o 2 es probable que ya no queden al leer la story. */
const ALTERNATIVE_MIN_AVAILABLE = 3;

/**
 * Estacion mas cercana con bicis (`bikes`) o huecos (`anchors`) suficientes para
 * sugerir en lugar de `origin`.
 * Distancia en linea recta (se muestra como "a unos X m"). Devuelve `null` si
 * no hay ninguna dentro de la distancia util: mejor no sugerir nada que mandar
 * a alguien a un kilometro.
 */
export function findNearbyAlternative<
  T extends SocialStationCandidate & { lat: number; lon: number },
>(
  origin: T,
  stations: readonly T[],
  options: { kind?: 'bikes' | 'anchors'; minAvailable?: number; maxMeters?: number } = {}
): SocialNearbyAlternative | null {
  const kind = options.kind ?? 'bikes';
  const minAvailable = options.minAvailable ?? ALTERNATIVE_MIN_AVAILABLE;
  const availableOf = (station: T): number =>
    kind === 'bikes' ? station.bikesAvailable : station.anchorsFree;
  const maxMeters = options.maxMeters ?? ALTERNATIVE_MAX_METERS;
  let best: { station: T; meters: number } | null = null;

  for (const station of stations) {
    if (station.id === origin.id || !(availableOf(station) >= minAvailable)) {
      continue;
    }

    const meters = distanceMeters(origin, station);
    if (
      Number.isFinite(meters) &&
      meters <= maxMeters &&
      (!best ||
        meters < best.meters ||
        (meters === best.meters && compareText(station.id, best.station.id) < 0))
    ) {
      best = { station, meters };
    }
  }

  if (!best) {
    return null;
  }

  const district = best.station.district?.trim();

  return {
    fromStationId: origin.id,
    name: best.station.name,
    kind,
    distanceMeters: Math.max(10, Math.round(best.meters / 10) * 10),
    available: availableOf(best.station),
    ...(district ? { district } : {}),
  };
}

const DROP_WINDOW_MINUTES = 30;
const DROP_MIN_SPAN_MINUTES = 20;
const DROP_MIN_BIKES_LOST = 3;
const DROP_MAX_BIKES_LEFT = 8;
const DROP_MAX_MINUTES_TO_EMPTY = 30;

/**
 * Estaciones que estan perdiendo bicis deprisa, medido sobre lecturas reales de
 * la ultima media hora. Es un hecho observado ("de 9 a 3 bicis en 28 min"), no
 * una prediccion: la story dura 24 h y una promesa de futuro caducaria en
 * minutos. Una estacion cuenta si perdio al menos 3 bicis, le quedan 8 o menos
 * y, al ritmo observado, se quedaria sin ellas en 30 min o menos. Las que ya
 * estan vacias no entran: tienen su propio hecho.
 */
export function findDroppingStations<T extends SocialStationCandidate>(input: {
  stations: readonly T[];
  samples: readonly SocialBikeSample[];
  now: Date;
  limit?: number;
}): SocialDroppingStation[] {
  const nowMs = input.now.getTime();
  const limit = Math.max(1, Math.trunc(input.limit ?? 3));
  const samplesByStation = new Map<string, Array<{ ms: number; bikes: number }>>();

  for (const sample of input.samples) {
    const ms = Date.parse(sample.recordedAt);
    if (
      !Number.isFinite(ms) ||
      ms > nowMs ||
      ms < nowMs - DROP_WINDOW_MINUTES * 60_000 ||
      !Number.isFinite(sample.bikesAvailable)
    ) {
      continue;
    }

    const list = samplesByStation.get(sample.stationId) ?? [];
    list.push({ ms, bikes: sample.bikesAvailable });
    samplesByStation.set(sample.stationId, list);
  }

  const dropping: Array<SocialDroppingStation & { minutesToEmpty: number }> = [];

  for (const station of input.stations) {
    const bikesNow = station.bikesAvailable;
    const samples = samplesByStation.get(station.id);
    if (!samples || samples.length < 3 || !(bikesNow >= 1) || bikesNow > DROP_MAX_BIKES_LEFT) {
      continue;
    }

    const first = samples.reduce((earliest, entry) => (entry.ms < earliest.ms ? entry : earliest));
    const span = (nowMs - first.ms) / 60_000;
    const lost = first.bikes - bikesNow;
    if (span < DROP_MIN_SPAN_MINUTES || lost < DROP_MIN_BIKES_LOST) {
      continue;
    }

    const minutesToEmpty = bikesNow / (lost / span);
    if (minutesToEmpty > DROP_MAX_MINUTES_TO_EMPTY) {
      continue;
    }

    const district = station.district?.trim();

    dropping.push({
      stationId: station.id,
      name: station.name,
      bikesBefore: first.bikes,
      bikesNow,
      minutes: Math.round(span),
      minutesToEmpty,
      ...(district ? { district } : {}),
    });
  }

  return dropping
    .sort(
      (left, right) =>
        left.minutesToEmpty - right.minutesToEmpty ||
        right.bikesBefore - right.bikesNow - (left.bikesBefore - left.bikesNow) ||
        compareText(left.stationId, right.stationId)
    )
    .slice(0, limit)
    .map(({ minutesToEmpty: _ignored, ...entry }) => entry);
}

/**
 * El modelo historico solo puede frenar una alerta: si su backtest es fiable y
 * espera que la estacion mantenga (o recupere) sus bicis a 30 min, la bajada
 * observada se descarta como ruido. Sin modelo fiable, manda lo observado.
 */
export function modelContradictsDrop(
  point: { predictedBikesAvailable: number | null } | null | undefined,
  reliable: boolean,
  bikesNow: number
): boolean {
  return (
    reliable &&
    point !== null &&
    point !== undefined &&
    point.predictedBikesAvailable !== null &&
    point.predictedBikesAvailable >= bikesNow
  );
}
