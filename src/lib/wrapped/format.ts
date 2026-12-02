/** Formateo en español para la narrativa de Wrapped. Sin dependencias. */

const numberFormatter = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });
const compactFormatter = new Intl.NumberFormat('es-ES', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const dayFormatter = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
});
const weekdayDayFormatter = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const monthFormatter = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'UTC',
  month: 'long',
});
const shortWeekdayFormatter = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'UTC',
  weekday: 'short',
});
const longWeekdayFormatter = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'UTC',
  weekday: 'long',
});

/** Fecha YYYY-MM-DD interpretada a mediodía UTC para evitar cambios de día por zona. */
function dateFromIso(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T12:00:00Z`);
}

export function formatNumber(value: number): string {
  return numberFormatter.format(Math.round(Number.isFinite(value) ? value : 0));
}

export function formatCompact(value: number): string {
  return compactFormatter.format(Math.round(Number.isFinite(value) ? value : 0));
}

export function formatDayLabel(iso: string): string {
  return dayFormatter.format(dateFromIso(iso));
}

export function formatWeekdayDayLabel(iso: string): string {
  return weekdayDayFormatter.format(dateFromIso(iso));
}

export function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  return monthFormatter.format(new Date(Date.UTC(year, month - 1, 15)));
}

/** 1 = lunes … 7 = domingo (ISO), coherente con EXTRACT(ISODOW …) en SQL. */
export function isoDayToDate(isoDay: number): Date {
  // 2026-01-05 fue lunes.
  return new Date(Date.UTC(2026, 0, 5 + (isoDay - 1)));
}

export function formatWeekdayLabel(isoDay: number): string {
  const formatted = longWeekdayFormatter.format(isoDayToDate(isoDay));
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatWeekdayShort(isoDay: number): string {
  const formatted = shortWeekdayFormatter.format(isoDayToDate(isoDay));
  return formatted.charAt(0).toUpperCase() + formatted.slice(1).replace(/\.$/, '');
}

export function formatHourLabel(hour: number): string {
  const start = ((hour % 24) + 24) % 24;
  const end = (start + 1) % 24;
  return `${String(start).padStart(2, '0')}:00–${String(end).padStart(2, '0')}:00`;
}

export function formatPercent(ratio: number): string {
  return `${Math.round((Number.isFinite(ratio) ? ratio : 0) * 100)} %`;
}

/** "un 23 % más" / "un 12 % menos", con el tanto por ciento redondeado. */
export function formatDeltaCopy(ratio: number): string {
  const pct = Math.round(Math.abs(ratio) * 100);
  if (pct === 0) return 'prácticamente igual';
  return ratio > 0 ? `un ${pct} % más` : `un ${pct} % menos`;
}

export function formatCompactWithUnit(value: number): string {
  return formatCompact(value);
}
