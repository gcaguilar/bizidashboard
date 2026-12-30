import type { ServiceCalendarConfig } from './instance-config';
import { getEasterSunday, getServiceCauseLabel } from './service-calendar';
import { zaragozaArchive } from './zaragoza-archive';

export type Period = {
  from: string;
  to: string;
  label: string;
  category: string;
  source: string;
  url?: string;
  endUrl?: string;
  contextual?: boolean;
};
export type Counts = { name: string; days: number; issues: number };
export type Day = { date: string; rate: number };
export const dayMs = 86400000;

export function pressCalendar(year: number, calendar: ServiceCalendarConfig, zaragoza: boolean) {
  const events: Period[] = [];
  const add = (
    from: string,
    to: string,
    category: string,
    label: string,
    source = 'Calendario del servicio',
  ) => {
    if (from <= `${year}-12-31` && to >= `${year}-01-01`)
      events.push({ from, to, category, label, source });
  };
  const date = (month: number, day: number) =>
    new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
  for (const h of calendar.holidays) {
    const key = date(h.month, h.day);
    if (Number(key.slice(5, 7)) === h.month) add(key, key, 'Festivo', h.label);
  }
  for (const e of calendar.events) {
    const category =
      e.kind === 'weather' && /ola[s]? de calor/i.test(e.label)
        ? 'Ola de calor'
        : /partido/i.test(e.label)
          ? 'Partido'
          : /concierto/i.test(e.label)
            ? 'Concierto'
            : /corte/i.test(e.label)
              ? 'Corte de tráfico'
              : /vacaciones/i.test(e.label)
                ? 'Vacaciones'
                : /maratón|carrera|deportiv/i.test(e.label)
                  ? 'Deporte'
                  : getServiceCauseLabel(e.kind);
    add(e.from, e.to ?? e.from, category, e.label);
  }
  const easter = (offset: number) =>
    new Date(+getEasterSunday(year) + offset * dayMs).toISOString().slice(0, 10);
  add(easter(-3), easter(-3), 'Festivo', 'Jueves Santo');
  add(easter(-2), easter(-2), 'Festivo', 'Viernes Santo');
  const window = (start: string, end: string, label: string, category = 'Especial') =>
    add(start, end, category, label, 'Periodo de análisis orientativo');
  window(easter(-7), easter(0), 'Semana Santa');
  window(date(7, 1), date(8, 31), 'Vacaciones de verano', 'Vacaciones');
  window(date(9, 1), date(9, 15), 'Vuelta al curso');
  window(date(12, 24), date(12, 31), 'Navidad');
  if (zaragoza) {
    for (const event of zaragozaArchive) {
      if (event.from > `${year}-12-31` || event.to < `${year}-01-01`) continue;
      const duplicate = events.findIndex(
        (e) => e.from === event.from && e.to === event.to && e.label === event.label,
      );
      if (duplicate >= 0) events.splice(duplicate, 1);
      events.push(event);
    }
  }
  return events.sort((a, b) => a.from.localeCompare(b.from));
}

export function monthEvents(
  month: string,
  events: Period[],
  daily: { day: string; avgOccupancy: number; sampleCount: number }[],
) {
  return events
    .filter((e) => e.from.slice(0, 7) <= month && e.to.slice(0, 7) >= month)
    .map((event) => {
      const observed = daily.filter(
        (d) =>
          d.day.startsWith(month + '-') && d.day >= event.from && d.day <= event.to && d.sampleCount > 0,
      );
      return {
        ...event,
        days: observed.length,
        occupancy: observed.length
          ? observed.reduce((sum, d) => sum + d.avgOccupancy, 0) / observed.length
          : null,
      };
    });
}

export function comparison(days: Day[], date: string, events: Period[]) {
  const peers = days.filter((d) => {
    const distance = Math.abs(Date.parse(date) - Date.parse(d.date)) / dayMs;
    return (
      distance > 0 &&
      distance <= 56 &&
      distance % 7 === 0 &&
      !events.some((e) => !e.contextual && e.category !== 'Vacaciones' && e.from <= d.date && d.date <= e.to)
    );
  });
  return { selected: days.find((d) => d.date === date), peers, mean: average(peers) };
}

export function average(days: Day[]) {
  return days.length ? days.reduce((sum, d) => sum + d.rate, 0) / days.length : null;
}

export function specialReport(days: Day[], event: Period, events: Period[]) {
  const observed = days.filter((d) => d.date >= event.from && d.date <= event.to);
  const matched = observed.flatMap((day) => {
    const { mean } = comparison(days, day.date, events);
    return mean === null ? [] : [{ ...day, baseline: mean }];
  });
  return {
    rate: average(observed),
    days: observed.length,
    total: 1 + (Date.parse(event.to) - Date.parse(event.from)) / dayMs,
    matched: matched.length,
    delta: matched.length
      ? matched.reduce((sum, d) => sum + d.rate - d.baseline, 0) / matched.length
      : null,
  };
}

export type StationHistory = { id: string; name: string; observed: number[]; affected: number[] };

export function rankings(stations: StationHistory[], districts: Map<string, string>) {
  const groups = new Map<string, Counts & { observed: Set<number>; affected: Set<number> }>();
  const eligible: Counts[] = [];
  for (const s of stations) {
    const days = s.observed.length;
    const issues = s.affected.length;
    if (days >= 30 && issues >= 2) eligible.push({ name: s.name, days, issues });
    const name = districts.get(s.id);
    if (!name) continue;
    const group = groups.get(name) ?? {
      name,
      days: 0,
      issues: 0,
      observed: new Set<number>(),
      affected: new Set<number>(),
    };
    group.days += days;
    group.issues += issues;
    s.observed.forEach((day) => group.observed.add(day));
    s.affected.forEach((day) => group.affected.add(day));
    groups.set(name, group);
  }
  const rank = (rows: Counts[]) =>
    rows
      .map(({ name, days, issues }) => ({ name, days, issues, rate: (100 * issues) / days }))
      .sort((a, b) => b.rate - a.rate || b.days - a.days || a.name.localeCompare(b.name));
  return {
    stations: rank(eligible),
    districts: rank([...groups.values()].filter((g) => g.observed.size >= 30 && g.affected.size >= 2)),
  };
}
