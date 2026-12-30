/** Utilidades numéricas y temporales puras del motor de descubrimientos. */

export const DAY_MS = 24 * 60 * 60 * 1000;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, decimals = 4): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function safeRatio(
  value: number,
  baseline: number,
  minBaseline = 0
): number | null {
  if (
    !Number.isFinite(value) ||
    !Number.isFinite(baseline) ||
    baseline <= minBaseline ||
    baseline <= 0
  ) {
    return null;
  }

  const ratio = (value - baseline) / baseline;
  return Number.isFinite(ratio) ? ratio : null;
}

export function safeShare(part: number, total: number): number | null {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) {
    return null;
  }
  return part / total;
}

export function quantile(values: number[], q: number): number {
  const sorted = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const position = clamp(q, 0, 1) * (sorted.length - 1);
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower] ?? 0;
  const weight = position - lower;
  return (sorted[lower] ?? 0) * (1 - weight) + (sorted[upper] ?? 0) * weight;
}

export function percentileRank(values: number[], target: number): number {
  if (!Number.isFinite(target) || values.length === 0) return 0;
  const below = values.filter((value) => Number.isFinite(value) && value <= target).length;
  return (below / values.length) * 100;
}

const DAY_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDayKey(value: string): boolean {
  if (!DAY_KEY_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toISOString().slice(0, 10) === value;
}

export function parseDayKey(day: string): Date | null {
  if (!isValidDayKey(day)) return null;
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, date ?? 1));
}

export function formatDayKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(
    date.getUTCDate()
  ).padStart(2, '0')}`;
}

export function addDays(day: string, amount: number): string | null {
  const parsed = parseDayKey(day);
  if (!parsed) return null;
  parsed.setUTCDate(parsed.getUTCDate() + amount);
  return formatDayKey(parsed);
}

export function dayOfWeek(day: string): number | null {
  const parsed = parseDayKey(day);
  return parsed ? parsed.getUTCDay() : null;
}

export function inclusiveDayCount(startDay: string, endDay: string): number {
  const start = parseDayKey(startDay);
  const end = parseDayKey(endDay);
  if (!start || !end) return 0;
  const diff = Math.round((end.getTime() - start.getTime()) / DAY_MS);
  return diff >= 0 ? diff + 1 : 0;
}

/**
 * Día natural `YYYY-MM-DD` de un instante en una zona horaria IANA.
 * Devuelve `null` si el instante o la zona no son válidos.
 */
export function dayKeyInTimeZone(
  value: string | Date,
  timeZone: string
): string | null {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const get = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? '';
    const key = `${get('year')}-${get('month')}-${get('day')}`;
    return isValidDayKey(key) ? key : null;
  } catch {
    return null;
  }
}

/**
 * Diferencia horaria circular en horas, con signo: positiva si la hora
 * `toHour` queda más tarde en el ciclo de 24 h que `fromHour`.
 * El rango resultante es (-12, 12]; así 23:00 → 01:00 son +2 h y no -22 h.
 */
export function circularHourDifference(fromHour: number, toHour: number): number {
  if (!Number.isFinite(fromHour) || !Number.isFinite(toHour)) return 0;
  const raw = ((((Math.trunc(toHour) - Math.trunc(fromHour)) % 24) + 24) % 24);
  return raw > 12 ? raw - 24 : raw;
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const from = Date.parse(fromIso);
  const to = Date.parse(toIso);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return 0;
  return (to - from) / DAY_MS;
}

export function toIsoDayStart(day: string): string {
  return `${day}T00:00:00.000Z`;
}

export function toIsoDayEnd(day: string): string {
  return `${day}T23:59:59.999Z`;
}

export function monthKeyOfDay(day: string): string | null {
  if (!isValidDayKey(day)) return null;
  return day.slice(0, 7);
}

export function lastDayOfMonth(monthKey: string): string | null {
  const match = /^(\d{4})-(\d{2})$/u.exec(monthKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return null;
  }
  const date = new Date(Date.UTC(year, month, 0));
  return formatDayKey(date);
}

export function firstDayOfMonth(monthKey: string): string | null {
  const match = /^(\d{4})-(\d{2})$/u.exec(monthKey);
  if (!match) return null;
  return `${match[1]}-${match[2]}-01`;
}

/** Hash FNV-1a estable para versionar datos sin dependencias. */
export function hashString(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function weightAverage(
  parts: Array<{ value: number; weight: number }>
): number {
  const totalWeight = parts.reduce(
    (sum, part) => sum + (Number.isFinite(part.weight) && part.weight > 0 ? part.weight : 0),
    0
  );
  if (totalWeight <= 0) return 0;
  const total = parts.reduce(
    (sum, part) =>
      sum +
      clamp(Number.isFinite(part.value) ? part.value : 0, 0, 100) *
        (Number.isFinite(part.weight) && part.weight > 0 ? part.weight : 0),
    0
  );
  return clamp(total / totalWeight, 0, 100);
}
