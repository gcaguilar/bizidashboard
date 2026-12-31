import type { CityEventCategory } from '@/lib/city-events';
import type { EvolutionFrame, EvolutionGranularity } from '@/lib/evolution-model';
import { appRoutes } from '@/lib/routes';
import { getSiteUrl } from '@/lib/site';
import { getInstanceTimezone } from '@/lib/instance-config';

export type EvolutionEventMarker = {
  id: string;
  year: number;
  slug: string;
  title: string;
  from: string;
  to: string;
  category: CityEventCategory;
  isPublicHoliday: boolean;
};

export type TimelineEventMark = {
  event: EvolutionEventMarker;
  frameIndex: number;
};

export type EvolutionFrameDelta = {
  hasPrevious: boolean;
  bikes: number | null;
  occupancy: number | null;
  activity: number | null;
  stations: number | null;
};

function toUtcDate(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

function shiftDay(day: string, days: number): string {
  const date = toUtcDate(day);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function frameDateRange(
  key: string,
  granularity: EvolutionGranularity,
): { start: string; end: string } {
  if (granularity === 'month') {
    const [year, month] = key.split('-').map(Number);
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return {
      start: `${key.slice(0, 7)}-01`,
      end: `${key.slice(0, 7)}-${String(lastDay).padStart(2, '0')}`,
    };
  }
  if (granularity === 'week') {
    return { start: key, end: shiftDay(key, 6) };
  }
  return { start: key, end: key };
}

/**
 * Empareja eventos reales del calendario con los fotogramas cuyo rango de
 * fechas solapa. Solo es una capa de contexto: no atribuye causalidad ni
 * inventa eventos en fechas sin entrada de calendario.
 */
export function buildFrameEventMap(
  frames: readonly Pick<EvolutionFrame, 'key'>[],
  events: readonly EvolutionEventMarker[],
  granularity: EvolutionGranularity,
): Map<string, EvolutionEventMarker[]> {
  const map = new Map<string, EvolutionEventMarker[]>();
  if (frames.length === 0 || events.length === 0) return map;

  for (const frame of frames) {
    const range = frameDateRange(frame.key, granularity);
    for (const event of events) {
      if (event.from > range.end || event.to < range.start) continue;
      const existing = map.get(frame.key) ?? [];
      existing.push(event);
      map.set(frame.key, existing);
    }
  }
  return map;
}

export function buildTimelineEventMarks(
  frames: readonly Pick<EvolutionFrame, 'key'>[],
  events: readonly EvolutionEventMarker[],
  granularity: EvolutionGranularity,
): TimelineEventMark[] {
  const marks: TimelineEventMark[] = [];
  for (const event of events) {
    const index = frames.findIndex((frame) => {
      const range = frameDateRange(frame.key, granularity);
      return event.from <= range.end && event.to >= range.start;
    });
    if (index >= 0) {
      marks.push({ event, frameIndex: index });
    }
  }
  return marks.sort(
    (left, right) =>
      left.frameIndex - right.frameIndex ||
      left.event.from.localeCompare(right.event.from) ||
      left.event.title.localeCompare(right.event.title),
  );
}

export function buildEvolutionSearchString(params: {
  granularity?: EvolutionGranularity;
  month?: string | null;
  metric?: 'availability' | 'activity';
  date?: string | null;
  station?: string | null;
}): string {
  const search = new URLSearchParams();
  if (params.granularity) search.set('granularity', params.granularity);
  if (params.granularity === 'day' && params.month) search.set('month', params.month);
  if (params.metric) search.set('metric', params.metric);
  if (params.date) search.set('date', params.date);
  if (params.station) search.set('station', params.station);
  return search.toString();
}

/** URL absoluta del instante actual para compartir (mismos parámetros que la vista). */
export function buildEvolutionShareUrl(params: {
  granularity: EvolutionGranularity;
  month?: string | null;
  metric: 'availability' | 'activity';
  date?: string | null;
  station?: string | null;
  baseUrl?: string;
}): string {
  const query = buildEvolutionSearchString(params);
  const base = (params.baseUrl ?? getSiteUrl()).replace(/\/+$/, '');
  return `${base}${appRoutes.statsEvolucion()}${query ? `?${query}` : ''}`;
}

export function buildFrameDelta(
  previous: EvolutionFrame | null | undefined,
  current: EvolutionFrame | null | undefined,
): EvolutionFrameDelta {
  if (!current || !previous) {
    return {
      hasPrevious: Boolean(current && previous),
      bikes: null,
      occupancy: null,
      activity: null,
      stations: null,
    };
  }
  return {
    hasPrevious: true,
    bikes: current.bikesAvailable - previous.bikesAvailable,
    occupancy: current.occupancyAvg - previous.occupancyAvg,
    activity: current.activityAvg - previous.activityAvg,
    stations: current.stationCount - previous.stationCount,
  };
}

export function formatSigned(value: number, digits = 0): string {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  if (Math.abs(rounded) < 1 / factor || Object.is(rounded, -0)) return '0';
  return `${rounded > 0 ? '+' : ''}${rounded}`;
}

function toUtcDateSafe(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

/** Etiqueta de fotograma en el idioma de la página (días UTC). */
export function formatFrameLabelLocalized(
  key: string,
  granularity: EvolutionGranularity,
  locale: 'es' | 'en',
): string {
  const date = toUtcDateSafe(key);
  if (Number.isNaN(date.getTime())) return key;
  const tag = locale === 'en' ? 'en-GB' : 'es-ES';
  if (granularity === 'month') {
    const label = date.toLocaleDateString(tag, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }
  const label = date.toLocaleDateString(tag, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return granularity === 'week'
    ? locale === 'en'
      ? `Week of ${label}`
      : `Semana del ${label}`
    : label;
}

export function formatFrameShortLabelLocalized(
  key: string,
  granularity: EvolutionGranularity,
  locale: 'es' | 'en',
): string {
  const date = toUtcDateSafe(key);
  if (Number.isNaN(date.getTime())) return key;
  const tag = locale === 'en' ? 'en-GB' : 'es-ES';
  if (granularity === 'month') {
    return date.toLocaleDateString(tag, {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    });
  }
  return date.toLocaleDateString(tag, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}


export function formatDateTimeLocalized(value: string | Date, locale: 'es' | 'en'): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: getInstanceTimezone(),
  }).format(date);
}
