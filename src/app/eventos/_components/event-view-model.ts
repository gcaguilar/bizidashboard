import {
  CITY_EVENT_TIME_ZONE,
  enumerateCityEventDateKeys,
  getDateKeyInTimeZone,
  isCityEventDateKey,
  type CityEvent,
  type CityEventCategory,
} from '@/lib/city-events';
import type { Locale } from '@/lib/i18n/locales';
import { formatMonthLabel } from '@/lib/months';
import { appRoutes } from '@/lib/routes';

export type EventTemporalState = 'future' | 'ongoing' | 'completed' | 'cancelled';

export type CalendarDayCell = {
  dateKey: string | null;
  day: number | null;
  events: CityEvent[];
};

export type CalendarMonth = {
  month: string;
  label: string;
  weeks: CalendarDayCell[][];
  events: CityEvent[];
};

/** Estado temporal del evento en la zona local del calendario. */
export function getEventTemporalState(
  event: Pick<CityEvent, 'from' | 'to' | 'status'>,
  generatedAt: string,
  timeZone: string = CITY_EVENT_TIME_ZONE,
): EventTemporalState {
  if (event.status === 'cancelled') return 'cancelled';
  const today = getDateKeyInTimeZone(generatedAt, timeZone) ?? generatedAt.slice(0, 10);
  if (event.from > today) return 'future';
  if (event.to < today) return 'completed';
  return 'ongoing';
}

export function filterCityEventsByCategory(
  events: readonly CityEvent[],
  category: CityEventCategory | 'all',
): CityEvent[] {
  if (category === 'all') return [...events];
  return events.filter((event) => event.category === category);
}

/** Claves YYYY-MM-DD de una fecha local sin depender del huso del navegador. */
export function getCalendarWeekdayLabels(locale: Locale): string[] {
  const formatter = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'es-ES', {
    weekday: 'short',
    timeZone: 'UTC',
  });
  // 2024-01-01 fue lunes; se usan siete fechas consecutivas para obtener
  // etiquetas cortas ordenadas de lunes a domingo.
  return Array.from({ length: 7 }, (_, index) =>
    formatter.format(new Date(Date.UTC(2024, 0, 1 + index))),
  );
}

/** Construye los meses con entradas del filtro actual en cuadrícula lunes-domingo. */
export function buildEventCalendarMonths(
  year: number,
  events: readonly CityEvent[],
  locale: Locale,
): CalendarMonth[] {
  const eventsByDay = new Map<string, CityEvent[]>();
  for (const event of events) {
    for (const day of enumerateCityEventDateKeys(event.from, event.to)) {
      if (!day.startsWith(`${year}-`)) continue;
      const list = eventsByDay.get(day) ?? [];
      list.push(event);
      eventsByDay.set(day, list);
    }
  }

  const months: CalendarMonth[] = [];
  for (let monthNumber = 1; monthNumber <= 12; monthNumber += 1) {
    const monthKey = `${year}-${String(monthNumber).padStart(2, '0')}`;
    const monthEvents = events
      .filter((event) => event.from.slice(0, 7) === monthKey || (event.from < `${monthKey}-01` && event.to >= `${monthKey}-01`))
      .filter((event) =>
        enumerateCityEventDateKeys(event.from, event.to).some((day) => day.startsWith(`${monthKey}-`)),
      );
    if (monthEvents.length === 0) continue;

    const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    const firstWeekday = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
    const cells: CalendarDayCell[] = Array.from({ length: firstWeekday }, () => ({
      dateKey: null,
      day: null,
      events: [],
    }));
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateKey = `${monthKey}-${String(day).padStart(2, '0')}`;
      cells.push({
        dateKey,
        day,
        events: eventsByDay.get(dateKey) ?? [],
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateKey: null, day: null, events: [] });
    }
    const weeks: CalendarDayCell[][] = [];
    for (let index = 0; index < cells.length; index += 7) {
      weeks.push(cells.slice(index, index + 7));
    }

    months.push({
      month: monthKey,
      label: formatMonthLabel(monthKey, locale),
      weeks,
      events: monthEvents,
    });
  }
  return months;
}

/** URL del timelapse existente anclada a un día del evento. */
export function buildEventEvolutionHref(day: string): string | null {
  if (!isCityEventDateKey(day)) return null;
  const params = new URLSearchParams({
    granularity: 'day',
    month: day.slice(0, 7),
    metric: 'activity',
    date: day,
  });
  return `${appRoutes.statsEvolucion()}?${params.toString()}`;
}

/** Prensa con fecha solo para eventos ya finalizados; nunca una fecha futura. */
export function buildEventPressHref(
  event: Pick<CityEvent, 'from' | 'to' | 'status'>,
  generatedAt: string,
): string {
  const base = appRoutes.prensa();
  const state = getEventTemporalState(event, generatedAt);
  if (state !== 'completed' || !isCityEventDateKey(event.from)) return base;
  const today = getDateKeyInTimeZone(generatedAt, CITY_EVENT_TIME_ZONE) ?? generatedAt.slice(0, 10);
  if (event.from > today) return base;
  return `${base}?fecha=${event.from}`;
}
