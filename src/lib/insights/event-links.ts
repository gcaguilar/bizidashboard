import type { CuratedServiceEvent, ServiceCalendarConfig } from '@/lib/instance-config';
import { getServiceCauseLabel } from '@/lib/service-calendar';
import {
  CITY_EVENT_CALENDAR,
  CITY_EVENT_CATEGORY_LABELS,
  getCityEventPath,
  getCityEvents,
  isCityEventIndexable,
  resolveCityEvent,
  type CityEventDefinition,
} from '@/lib/city-events';
import { isGrowthCity } from '@/lib/growth-city';
import { formatInsightDay } from './copy';
import type { Insight } from './types';

export type EventImpactCalendarSource = 'instance' | 'public-city';

export type EventImpactCalendarEntry = {
  id: string;
  label: string;
  from: string;
  to: string;
  kindLabel: string;
  source: EventImpactCalendarSource;
  cityEventId?: string;
  cityEventSlug?: string;
  cityEventYear?: number;
};

export type InsightEventLink = {
  eventId: string;
  title: string;
  year: number;
  slug: string;
  href: string;
  from: string;
  to: string;
};

/**
 * Normaliza etiquetas para comparar identidad de acontecimientos sin acentos,
 * mayúsculas ni puntuación. No se usa para mostrar texto al usuario.
 */
export function normalizeEventImpactLabel(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildLabelAliases(value: string): Set<string> {
  const aliases = new Set<string>();
  const add = (candidate: string | undefined | null) => {
    if (!candidate) return;
    const normalized = normalizeEventImpactLabel(candidate);
    if (normalized) aliases.add(normalized);
  };
  add(value);
  add(value.replace(/\([^)]*\)/g, ' '));
  add(value.replace(/\s+y\s+.*$/i, ' '));
  return aliases;
}

function getPublicEventAliases(
  event: Pick<CityEventDefinition, 'title' | 'slug' | 'archiveKey'>
): Set<string> {
  const aliases = buildLabelAliases(event.title);
  for (const alias of buildLabelAliases(event.slug.replace(/-/g, ' '))) {
    aliases.add(alias);
  }
  if (event.archiveKey) {
    for (const alias of buildLabelAliases(event.archiveKey)) {
      aliases.add(alias);
    }
  }
  return aliases;
}

function toInstanceEntry(
  event: CuratedServiceEvent,
  index: number
): EventImpactCalendarEntry {
  const from = event.from;
  const to = event.to ?? event.from;
  return {
    id: `instance:${from}:${to}:${normalizeEventImpactLabel(event.label)}:${index}`,
    label: event.label,
    from,
    to,
    kindLabel: getServiceCauseLabel(event.kind),
    source: 'instance',
  };
}

function toPublicEntry(event: {
  id: string;
  slug: string;
  year: number;
  title: string;
  from: string;
  to: string;
  category: keyof typeof CITY_EVENT_CATEGORY_LABELS;
}): EventImpactCalendarEntry {
  return {
    id: `public:${event.id}`,
    label: event.title,
    from: event.from,
    to: event.to,
    kindLabel: CITY_EVENT_CATEGORY_LABELS[event.category],
    source: 'public-city',
    cityEventId: event.id,
    cityEventSlug: event.slug,
    cityEventYear: event.year,
  };
}

function entryAliases(entry: EventImpactCalendarEntry): Set<string> {
  return buildLabelAliases(entry.label);
}

function aliasesOverlap(left: Set<string>, right: Set<string>): boolean {
  for (const value of left) {
    if (right.has(value)) return true;
  }
  return false;
}

/**
 * Construye la lista efectiva de acontecimientos para `event_impact`:
 * - el calendario de la instancia siempre tiene prioridad y se conserva tal cual;
 * - solo en la instancia de Zaragoza se completa con el calendario público,
 *   limitado a entradas verificadas y ya finalizadas en `nowIso`;
 * - se descartan duplicados de identidad y fechas exactas entre ambos calendarios.
 */
export function collectEventImpactCalendar(input: {
  cityId: string;
  serviceCalendar?: ServiceCalendarConfig;
  nowIso?: string;
}): EventImpactCalendarEntry[] {
  const entries: EventImpactCalendarEntry[] = [];
  const identities: Array<{ from: string; to: string; aliases: Set<string> }> = [];

  const addEntry = (entry: EventImpactCalendarEntry, aliases: Set<string>) => {
    const duplicate = identities.some(
      (identity) =>
        identity.from === entry.from &&
        identity.to === entry.to &&
        aliasesOverlap(identity.aliases, aliases)
    );
    if (duplicate) return;
    entries.push(entry);
    identities.push({ from: entry.from, to: entry.to, aliases });
  };

  const instanceEvents = input.serviceCalendar?.events ?? [];
  instanceEvents.forEach((event, index) => {
    const entry = toInstanceEntry(event, index);
    addEntry(entry, entryAliases(entry));
  });

  if (!isGrowthCity({ id: input.cityId })) {
    return entries;
  }

  const nowIso = input.nowIso ?? new Date().toISOString();
  const publicEvents = getCityEvents({ now: nowIso }).filter((event) =>
    isCityEventIndexable(event)
  );
  for (const event of publicEvents) {
    const entry = toPublicEntry(event);
    addEntry(entry, getPublicEventAliases(event));
  }

  return entries;
}

export function findEventImpactEntryForDay(
  day: string,
  entries: readonly EventImpactCalendarEntry[]
): EventImpactCalendarEntry | null {
  return entries.find((entry) => day >= entry.from && day <= entry.to) ?? null;
}

export function buildEventImpactWindowLabel(
  entry: Pick<EventImpactCalendarEntry, 'label' | 'from' | 'to'>
): string {
  const range =
    entry.to && entry.to !== entry.from
      ? `${formatInsightDay(entry.from)}–${formatInsightDay(entry.to)}`
      : formatInsightDay(entry.from);
  return `${entry.label} (${range})`;
}

type ParsedEventWindowLabel = {
  label: string;
  from: string;
  to: string;
};

function parseDateLabel(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/u.exec(value);
  if (!match) return null;
  const day = match[1]!;
  const month = match[2]!;
  const year = match[3]!;
  const key = `${year}-${month}-${day}`;
  const date = new Date(`${key}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== key) {
    return null;
  }
  return key;
}

export function parseEventImpactWindowLabel(
  windowLabel: string | null | undefined
): ParsedEventWindowLabel | null {
  if (!windowLabel) return null;
  const trimmed = windowLabel.trim();
  if (!trimmed) return null;
  const match = /^(.*) \((\d{2}\/\d{2}\/\d{4})(?:[–-](\d{2}\/\d{2}\/\d{4}))?\)$/u.exec(
    trimmed
  );
  if (!match) return null;
  const from = parseDateLabel(match[2]!);
  if (!from) return null;
  const to = match[3] ? parseDateLabel(match[3]) : from;
  if (!to || from > to) return null;
  const label = match[1]?.trim() ?? '';
  if (!label) return null;
  return { label, from, to };
}

export function matchPublicCityEventForWindowLabel(
  windowLabel: string | ParsedEventWindowLabel | null | undefined,
  options: {
    events?: readonly CityEventDefinition[];
    now?: string;
  } = {}
): InsightEventLink | null {
  const parsed =
    typeof windowLabel === 'string'
      ? parseEventImpactWindowLabel(windowLabel)
      : windowLabel ?? null;
  if (!parsed) return null;
  const normalizedLabel = normalizeEventImpactLabel(parsed.label);
  if (!normalizedLabel) return null;

  const events = options.events ?? CITY_EVENT_CALENDAR;
  const now = options.now ?? new Date().toISOString();
  const matches = events.filter((event) => {
    if (event.from !== parsed.from || event.to !== parsed.to) return false;
    if (!getPublicEventAliases(event).has(normalizedLabel)) return false;
    const resolved = resolveCityEvent(event, now);
    return isCityEventIndexable(resolved);
  });
  if (matches.length !== 1) return null;
  const matched = matches[0]!;
  return {
    eventId: matched.id,
    title: matched.title,
    year: matched.year,
    slug: matched.slug,
    href: getCityEventPath(matched.year, matched.slug),
    from: matched.from,
    to: matched.to,
  };
}

/**
 * Resuelve el enlace a la ficha pública de un acontecimiento solo si el
 * hallazgo es de tipo `event_impact`, pertenece a Zaragoza y la etiqueta y las
 * fechas del hallazgo coinciden inequívocamente con una única ficha pública
 * verificada y finalizada. Ante ambigüedad o discrepancia devuelve `null`.
 */
export function resolveInsightEventLink(
  insight: Pick<Insight, 'type' | 'cityId' | 'windowLabel' | 'generatedAt'>,
  options: {
    events?: readonly CityEventDefinition[];
    now?: string;
  } = {}
): InsightEventLink | null {
  if (insight.type !== 'event_impact') return null;
  if (!isGrowthCity({ id: insight.cityId })) return null;
  return matchPublicCityEventForWindowLabel(insight.windowLabel, {
    events: options.events,
    now: options.now ?? insight.generatedAt ?? new Date().toISOString(),
  });
}
