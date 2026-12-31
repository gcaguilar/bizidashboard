import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { defineArea } from '@/lib/i18n/messages/define';
import { getInstanceConfig } from '@/lib/instance-config';

/**
 * Statistics hub dictionary (`src/app/estadisticas/index.tsx`).
 *
 * Kept outside the global `messages/index` merge on purpose: the hub owns its
 * copy area and can be integrated without touching the shared message
 * registry. Spanish is the source of truth; missing English entries fall back
 * to Spanish. `{system}`, `{city}` and `{brand}` resolve from the instance
 * configuration unless the caller passes them explicitly.
 */
export const statsMessages = defineArea({
  es: {
    'statsHub.seo.title': 'Estadísticas {system} {city} - {brand}',
    'statsHub.seo.description':
      'Explora estadísticas de {system} {city}: estaciones, barrios, horarios, viajes y más.',
    'statsHub.ld.name': 'Estadísticas {system} {city}',
    'statsHub.ld.description':
      'Estadísticas públicas de estaciones, barrios, horarios y evolución de {system} {city}.',

    'statsHub.meta.publicData': 'Datos públicos de {system}',
    'statsHub.meta.lastObservation': 'Última observación: {date}',
    'statsHub.meta.noObservation': 'Sin observación reciente',

    'statsHub.hero.title': '¿Qué quieres saber de {system} {city}?',
    'statsHub.hero.description':
      'Elige una entrada según lo que necesitas: encontrar bici, analizar problemas o revisar evolución histórica.',
    'statsHub.hero.openMap': 'Abrir mapa avanzado',
    'statsHub.hero.searchStation': 'Buscar estación',

    'statsHub.quick.title': 'Respuesta rápida',
    'statsHub.quick.summaryWithCount':
      'Según la última observación disponible ({date}), la red tenía {count} estaciones con datos.',
    'statsHub.quick.summaryWithoutCount':
      'Según la última observación disponible ({date}), estos son los datos de la red.',
    'statsHub.quick.summaryEmpty':
      'No hay una observación reciente disponible. Consulta el estado de los datos y el recuento actualizado antes de usar cifras de la red.',
    'statsHub.quick.context':
      'El número de estaciones y la disponibilidad cambian con el mantenimiento y las ampliaciones. Para el dato de hoy, consulta el recuento actualizado o el estado de los datos.',
    'statsHub.quick.countLink': 'Cuántas estaciones hay',
    'statsHub.quick.statusLink': 'Estado de los datos',
    'statsHub.quick.dataNoticeTitle': 'Última observación parcial o desactualizada',
    'statsHub.quick.dataNoticeDescription':
      'La cifra corresponde a la última muestra disponible y puede no reflejar la disponibilidad actual. Revisa el estado de los datos antes de decidir.',

    'statsHub.needs.title': 'Necesito una bici ahora',
    'statsHub.needs.intro':
      'Consulta disponibilidad actual y localiza estaciones con bicis o huecos.',
    'statsHub.needs.map.title': 'Mapa avanzado',
    'statsHub.needs.map.description':
      'Abre el panel con mapa, filtros y estaciones cercanas.',
    'statsHub.needs.stations.title': 'Estaciones con más bicis',
    'statsHub.needs.stations.description':
      'Filtra por bicis, huecos, favoritas o estaciones casi vacías.',

    'statsHub.analyze.title': 'Quiero analizar uso y problemas',
    'statsHub.analyze.intro':
      'Compara estaciones, barrios y franjas horarias para detectar patrones y fricción.',
    'statsHub.analyze.ranking.title': 'Ranking de estaciones',
    'statsHub.analyze.ranking.description':
      'Detecta estaciones con más actividad o más horas con problemas.',
    'statsHub.analyze.districts.title': 'Barrios de {city}',
    'statsHub.analyze.districts.description':
      'Compara actividad y disponibilidad por zona.',
    'statsHub.analyze.hours.title': 'Horarios y patrones',
    'statsHub.analyze.hours.description': 'Descubre cuándo hay más actividad.',
    'statsHub.analyze.redistribution.title': 'Redistribución',
    'statsHub.analyze.redistribution.description':
      'Estaciones que necesitan que se muevan bicis donde hacen falta.',

    'statsHub.evolution.title': 'Quiero ver evolución',
    'statsHub.evolution.intro':
      'Revisa cómo cambia la red a lo largo del tiempo y consulta el archivo mensual.',
    'statsHub.evolution.timelapse.title': 'Timelapse de la red',
    'statsHub.evolution.timelapse.description':
      'Reproduce cómo cambia la disponibilidad de cada estación desde el inicio de los datos.',
    'statsHub.evolution.trips.title': 'Viajes e informes',
    'statsHub.evolution.trips.description':
      'Tendencias diarias, mensuales y archivo de informes.',

    'statsHub.related.title': 'Más datos y contexto',
    'statsHub.related.count.label': 'Cuántas estaciones hay',
    'statsHub.related.count.description':
      'Recuento actualizado y disponibilidad de la red.',
    'statsHub.related.status.label': 'Estado de los datos',
    'statsHub.related.status.description':
      'Frescura, cobertura e incidencias de la última muestra.',
    'statsHub.related.methodology.label': 'Metodología',
    'statsHub.related.methodology.description':
      'Cómo se calculan las métricas y qué límites tienen.',
    'statsHub.related.faq.label': 'Preguntas frecuentes',
    'statsHub.related.faq.description': 'Definiciones, método y límites de los datos.',
  },
  en: {
    'statsHub.seo.title': 'Statistics {system} {city} - {brand}',
    'statsHub.seo.description':
      'Explore statistics for {system} {city}: stations, districts, hours, activity and more.',
    'statsHub.ld.name': 'Statistics {system} {city}',
    'statsHub.ld.description':
      'Public statistics on stations, districts, hours and trends for {system} {city}.',

    'statsHub.meta.publicData': 'Public data from {system}',
    'statsHub.meta.lastObservation': 'Latest observation: {date}',
    'statsHub.meta.noObservation': 'No recent observation',

    'statsHub.hero.title': 'What do you want to know about {system} {city}?',
    'statsHub.hero.description':
      'Choose an entry point based on what you need: find a bike, analyse problems or review historical trends.',
    'statsHub.hero.openMap': 'Open advanced map',
    'statsHub.hero.searchStation': 'Search station',

    'statsHub.quick.title': 'Quick answer',
    'statsHub.quick.summaryWithCount':
      'According to the latest available observation ({date}), the network had {count} stations with data.',
    'statsHub.quick.summaryWithoutCount':
      'According to the latest available observation ({date}), this is the network data.',
    'statsHub.quick.summaryEmpty':
      'No recent observation is available. Check the data status and the updated station count before using network figures.',
    'statsHub.quick.context':
      'The number of stations and availability change with maintenance and network expansions. For today’s figure, check the updated count or the data status.',
    'statsHub.quick.countLink': 'How many stations are there',
    'statsHub.quick.statusLink': 'Data status',
    'statsHub.quick.dataNoticeTitle':
      'Latest observation is partial or out of date',
    'statsHub.quick.dataNoticeDescription':
      'The figure comes from the latest available sample and may not reflect current availability. Check the data status before making decisions.',

    'statsHub.needs.title': 'I need a bike now',
    'statsHub.needs.intro':
      'Check current availability and find stations with bikes or docks.',
    'statsHub.needs.map.title': 'Advanced map',
    'statsHub.needs.map.description':
      'Open the panel with the map, filters and nearby stations.',
    'statsHub.needs.stations.title': 'Stations with the most bikes',
    'statsHub.needs.stations.description':
      'Filter by bikes, docks, favourites or nearly empty stations.',

    'statsHub.analyze.title': 'I want to analyse usage and problems',
    'statsHub.analyze.intro':
      'Compare stations, districts and time slots to detect patterns and friction.',
    'statsHub.analyze.ranking.title': 'Station ranking',
    'statsHub.analyze.ranking.description':
      'Spot stations with the most activity or the most hours with problems.',
    'statsHub.analyze.districts.title': 'Districts of {city}',
    'statsHub.analyze.districts.description':
      'Compare activity and availability by area.',
    'statsHub.analyze.hours.title': 'Hours and patterns',
    'statsHub.analyze.hours.description': 'Find out when activity peaks.',
    'statsHub.analyze.redistribution.title': 'Redistribution',
    'statsHub.analyze.redistribution.description':
      'Stations that need bikes moved to where they are needed.',

    'statsHub.evolution.title': 'I want to see trends',
    'statsHub.evolution.intro':
      'Review how the network changes over time and browse the monthly archive.',
    'statsHub.evolution.timelapse.title': 'Network timelapse',
    'statsHub.evolution.timelapse.description':
      'Replay how availability changes at each station since the data began.',
    'statsHub.evolution.trips.title': 'Activity and reports',
    'statsHub.evolution.trips.description':
      'Daily and monthly trends plus the report archive.',

    'statsHub.related.title': 'More data and context',
    'statsHub.related.count.label': 'How many stations are there',
    'statsHub.related.count.description':
      'Updated station count and network availability.',
    'statsHub.related.status.label': 'Data status',
    'statsHub.related.status.description':
      'Freshness, coverage and incidents from the latest sample.',
    'statsHub.related.methodology.label': 'Methodology',
    'statsHub.related.methodology.description':
      'How metrics are calculated and what their limits are.',
    'statsHub.related.faq.label': 'Frequently asked questions',
    'statsHub.related.faq.description': 'Definitions, method and data limits.',
  },
});

export type StatsMessageKey = keyof typeof statsMessages.es;
export type StatsMessageParams = Record<string, string | number>;
export type StatsTranslator = (key: StatsMessageKey, params?: StatsMessageParams) => string;

function defaultStatsParams(): StatsMessageParams {
  try {
    const config = getInstanceConfig();
    return {
      brand: config.brandName,
      city: config.cityName,
      system: config.systemName,
    };
  } catch {
    return { brand: 'BiciDashboard', city: 'Zaragoza', system: 'bici pública' };
  }
}

function interpolate(template: string, params?: StatsMessageParams): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

/** Translates a stats hub key; missing English entries fall back to Spanish. */
export function translateStats(
  locale: Locale,
  key: StatsMessageKey,
  params?: StatsMessageParams,
): string {
  const template = statsMessages[locale][key] ?? statsMessages.es[key];
  return interpolate(template, { ...defaultStatsParams(), ...params });
}

export function createStatsTranslator(
  locale: Locale = DEFAULT_LOCALE,
): StatsTranslator {
  return (key, params) => translateStats(locale, key, params);
}
