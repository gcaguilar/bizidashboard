/**
 * Utilidades ligeras (importables desde cliente) para las tarjetas OG de las
 * superficies de crecimiento. No importan Resvg, datos ni módulos de servidor.
 */

import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/i18n/locales';

export const GROWTH_OG_KINDS = [
  'district',
  'report',
  'insight',
  'destination',
  'event',
] as const;

export type GrowthOgKind = (typeof GROWTH_OG_KINDS)[number];

const SLUG_MAX_LENGTH = 160;
const SIMPLE_SLUG_MAX_LENGTH = 96;
const KEY_MAX_LENGTH = 220;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/u;
const INSIGHT_KEY_PATTERN = /^(\d{4})\/(0[1-9]|1[0-2])\/([a-z0-9]+(?:-[a-z0-9]+)*)$/u;
const EVENT_KEY_PATTERN = /^(\d{4})\/([a-z0-9]+(?:-[a-z0-9]+)*)$/u;

export type GrowthOgTarget =
  | { kind: 'district'; slug: string }
  | { kind: 'report'; monthKey: string }
  | {
      kind: 'insight';
      year: string;
      month: string;
      monthKey: string;
      slug: string;
    }
  | { kind: 'destination'; slug: string }
  | { kind: 'event'; year: number; yearKey: string; slug: string };

export function isGrowthOgKind(value: unknown): value is GrowthOgKind {
  return (
    typeof value === 'string' &&
    (GROWTH_OG_KINDS as readonly string[]).includes(value)
  );
}

/** Strict locale parser: absent means Spanish; unknown values are rejected. */
export function parseGrowthOgLocale(value: unknown): Locale | null {
  if (value === null || value === undefined || value === '') {
    return DEFAULT_LOCALE;
  }
  if (typeof value !== 'string') {
    return null;
  }
  return (LOCALES as readonly string[]).includes(value) ? (value as Locale) : null;
}

function isValidSlug(value: string, maxLength: number): boolean {
  return value.length > 0 && value.length <= maxLength && SLUG_PATTERN.test(value);
}

/**
 * Valida el `kind` y la `key` con formatos estrictos (nunca texto libre) y
 * devuelve los segmentos ya normalizados para resolver el recurso público.
 */
export function parseGrowthOgTarget(
  kind: unknown,
  rawKey: unknown,
): GrowthOgTarget | null {
  if (!isGrowthOgKind(kind) || typeof rawKey !== 'string') {
    return null;
  }

  const key = rawKey.trim();
  if (key.length === 0 || key.length > KEY_MAX_LENGTH) {
    return null;
  }

  switch (kind) {
    case 'district':
      return isValidSlug(key, SIMPLE_SLUG_MAX_LENGTH) ? { kind, slug: key } : null;

    case 'destination':
      return isValidSlug(key, SIMPLE_SLUG_MAX_LENGTH) ? { kind, slug: key } : null;

    case 'report':
      return MONTH_PATTERN.test(key) ? { kind, monthKey: key } : null;

    case 'insight': {
      const match = INSIGHT_KEY_PATTERN.exec(key);
      const slug = match?.[3] ?? '';
      if (!match || !isValidSlug(slug, SLUG_MAX_LENGTH)) {
        return null;
      }
      const year = match[1]!;
      const month = match[2]!;
      return {
        kind,
        year,
        month,
        monthKey: `${year}-${month}`,
        slug,
      };
    }

    case 'event': {
      const match = EVENT_KEY_PATTERN.exec(key);
      const slug = match?.[2] ?? '';
      if (!match || !isValidSlug(slug, SLUG_MAX_LENGTH)) {
        return null;
      }
      const yearKey = match[1]!;
      return {
        kind,
        year: Number.parseInt(yearKey, 10),
        yearKey,
        slug,
      };
    }
  }
}

/**
 * Ruta relativa de la tarjeta OG de una entidad. Pensada para `head()`:
 * `socialImagePath: growthOgPath('destination', slug, locale)`.
 * El español omite el parámetro `locale` para no cambiar ninguna URL existente
 * ni la clave de caché; el inglés añade `&locale=en`.
 */
export function growthOgPath(
  kind: GrowthOgKind,
  key: string,
  locale: Locale = DEFAULT_LOCALE,
): string {
  const base = `/api/og/growth?kind=${encodeURIComponent(kind)}&key=${encodeURIComponent(key.trim())}`;
  return locale === DEFAULT_LOCALE ? base : `${base}&locale=${encodeURIComponent(locale)}`;
}

export const GROWTH_OG_MESSAGES = {
  es: {
    'og.district.eyebrow': '{system} {city} · barrio',
    'og.district.badge': 'Ficha de barrio',
    'og.district.stations': 'Estaciones',
    'og.district.bikes': 'Bicis',
    'og.district.anchors': 'Huecos libres',
    'og.district.footer': 'Disponibilidad actual del barrio',
    'og.report.eyebrow': '{system} {city} · informe mensual',
    'og.report.title': 'Informe {month}',
    'og.report.badge': 'Informe mensual',
    'og.report.activityIndex': 'Índice de actividad',
    'og.report.occupancy': 'Ocupación media',
    'og.report.activeStations': 'Estaciones activas',
    'og.report.footer': 'Estimaciones a partir de datos agregados',
    'og.report.coverage': '{covered} de {expected} días',
    'og.insight.eyebrow': '{system} {city} · descubrimiento',
    'og.insight.fallbackType': 'Descubrimiento',
    'og.insight.value': 'Valor',
    'og.insight.variation': 'Variación',
    'og.insight.days': 'Días con datos',
    'og.insight.noData': 'Sin datos',
    'og.insight.noReference': 'Sin referencia equivalente',
    'og.insight.coverage': '{label}',
    'og.destination.eyebrow': '{system} {city} · destino',
    'og.destination.stationsNear': 'Estaciones cerca',
    'og.destination.bikesNear': 'Bicis cerca',
    'og.destination.anchorsNear': 'Huecos cerca',
    'og.destination.footerDistrict': 'Barrio de {district} · datos abiertos',
    'og.destination.footerNetwork': 'Destino de la red · datos abiertos',
    'og.event.eyebrow': '{system} {city} · acontecimiento',
    'og.event.fallbackCategory': 'Acontecimiento',
    'og.event.year': 'Año',
    'og.event.days': 'Días',
    'og.event.publicHoliday': 'Festivo laboral',
    'og.event.yes': 'Sí',
    'og.event.no': 'No',
    'og.fallback.title': '{system} {city} en datos',
    'og.fallback.badge': 'Sin datos ahora',
    'og.fallback.footer': 'Disponibilidad y estadísticas de {system} {city}',
  },
  en: {
    'og.district.eyebrow': '{system} {city} · district',
    'og.district.badge': 'District sheet',
    'og.district.stations': 'Stations',
    'og.district.bikes': 'Bikes',
    'og.district.anchors': 'Free docks',
    'og.district.footer': 'Current availability in the district',
    'og.report.eyebrow': '{system} {city} · monthly report',
    'og.report.title': 'Report {month}',
    'og.report.badge': 'Monthly report',
    'og.report.activityIndex': 'Activity index',
    'og.report.occupancy': 'Average occupancy',
    'og.report.activeStations': 'Active stations',
    'og.report.footer': 'Estimates from aggregated data',
    'og.report.coverage': '{covered} of {expected} days',
    'og.insight.eyebrow': '{system} {city} · discovery',
    'og.insight.fallbackType': 'Discovery',
    'og.insight.value': 'Value',
    'og.insight.variation': 'Change',
    'og.insight.days': 'Days with data',
    'og.insight.noData': 'No data',
    'og.insight.noReference': 'No comparable reference',
    'og.insight.coverage': '{label}',
    'og.destination.eyebrow': '{system} {city} · destination',
    'og.destination.stationsNear': 'Nearby stations',
    'og.destination.bikesNear': 'Nearby bikes',
    'og.destination.anchorsNear': 'Nearby free docks',
    'og.destination.footerDistrict': 'District of {district} · open data',
    'og.destination.footerNetwork': 'Network destination · open data',
    'og.event.eyebrow': '{system} {city} · event',
    'og.event.fallbackCategory': 'Event',
    'og.event.year': 'Year',
    'og.event.days': 'Days',
    'og.event.publicHoliday': 'Public holiday',
    'og.event.yes': 'Yes',
    'og.event.no': 'No',
    'og.fallback.title': '{system} {city} in data',
    'og.fallback.badge': 'No data right now',
    'og.fallback.footer': 'Availability and statistics for {system} {city}',
  },
} as const;

export type GrowthOgMessageKey = keyof (typeof GROWTH_OG_MESSAGES)['es'];

export function translateGrowthOg(
  locale: Locale,
  key: GrowthOgMessageKey,
  params?: Record<string, string | number>,
): string {
  const catalog = GROWTH_OG_MESSAGES[locale] ?? GROWTH_OG_MESSAGES.es;
  const template = catalog[key] ?? GROWTH_OG_MESSAGES.es[key];
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}
