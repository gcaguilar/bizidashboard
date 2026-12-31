import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { defineArea } from '@/lib/i18n/messages/define';

/**
 * Copy owned by the home districts ranking (`DistrictOverview`). Kept in its
 * own area so the component stays independent of the shared message registry;
 * the active locale still comes from `useT()`.
 */
export const homeDistrictOverviewMessages = defineArea({
  es: {
    'home.districts.kicker': 'Barrios',
    'home.districts.title': 'Ranking de barrios',
    'home.districts.subtitle':
      'Cinco barrios comparados con datos reales. Cambia la métrica o elige un barrio para abrir su ficha.',
    'home.districts.metric.label': 'Ranking por',
    'home.districts.metric.availability': 'Disponibilidad histórica',
    'home.districts.metric.activity': 'Actividad normalizada',
    'home.districts.metric.problems': 'Problemas',
    'home.districts.metric.availability.title': 'Barrios con mejor disponibilidad histórica',
    'home.districts.metric.activity.title': 'Barrios con más actividad normalizada',
    'home.districts.metric.problems.title': 'Barrios con más problemas',
    'home.districts.metric.availability.definition':
      'Porcentaje ponderado de horas-estación con servicio (ni vacías ni llenas) en los perfiles horarios. Solo aparecen barrios con al menos el 60% de sus estaciones cubiertas.',
    'home.districts.metric.activity.definition':
      'Índice de actividad medio por estación normalizado por 100 anclajes en el último corte del ranking. Estima variaciones de bicis y huecos; no son viajes oficiales.',
    'home.districts.metric.problems.definition':
      'Porcentaje ponderado de horas-estación vacías o llenas en los perfiles horarios. El problema dominante se destaca cuando supera el 15% del periodo.',
    'home.districts.metric.availability.period': 'Periodo: últimos {days} días',
    'home.districts.metric.activity.period': 'Periodo del ranking: {period}',
    'home.districts.metric.problems.period': 'Periodo: últimos {days} días',
    'home.districts.metric.activity.periodUndated': 'último corte disponible sin fechar',
    'home.districts.selector.label': 'Ir a un barrio',
    'home.districts.selector.placeholder': 'Elige un barrio…',
    'home.districts.selector.aria': 'Ir a la ficha de un barrio',
    'home.districts.loading': 'Cargando ranking de barrios…',
    'home.districts.error.title': 'No se pudo cargar el ranking de barrios',
    'home.districts.error.body':
      'El bloque de barrios se carga por separado. Inténtalo de nuevo en unos segundos.',
    'home.districts.error.retry': 'Reintentar',
    'home.districts.empty': 'No hay barrios con cobertura suficiente para este ranking.',
    'home.districts.noData': 'Sin datos',
    'home.districts.stale': 'Datos de disponibilidad caducados',
    'home.districts.partial': 'Algunas series agregadas son parciales.',
    'home.districts.ranking.aria':
      '{title}: {count} barrios ordenados por {metric}',
    'home.districts.bar.value.availability': '{percent}% del tiempo con servicio',
    'home.districts.bar.value.activity': '{value} {unit} / 100 huecos',
    'home.districts.bar.value.problems': '{percent}% del tiempo con problemas',
    'home.districts.bar.detail.availability':
      '{covered}/{total} estaciones con perfil horario',
    'home.districts.bar.detail.activity': '{count} estaciones en el ranking',
    'home.districts.bar.detail.problems': 'Vacío {empty}% · Lleno {full}%',
    'home.districts.problem.empty': 'Sin bicis el {percent}% del tiempo',
    'home.districts.problem.full': 'Sin huecos el {percent}% del tiempo',
    'home.districts.problem.none': 'Sin problema dominante',
    'home.districts.link.all': 'Ver todos los barrios',
  },
  en: {
    'home.districts.kicker': 'Districts',
    'home.districts.title': 'District ranking',
    'home.districts.subtitle':
      'Five districts compared with real data. Change the metric or pick a district to open its profile.',
    'home.districts.metric.label': 'Rank by',
    'home.districts.metric.availability': 'Historical availability',
    'home.districts.metric.activity': 'Normalised activity',
    'home.districts.metric.problems': 'Problems',
    'home.districts.metric.availability.title': 'Districts with the best historical availability',
    'home.districts.metric.activity.title': 'Districts with the most normalised activity',
    'home.districts.metric.problems.title': 'Districts with the most problems',
    'home.districts.metric.availability.definition':
      'Weighted share of station-hours with service (neither empty nor full) in the hourly profiles. Only districts with at least 60% of their stations covered are shown.',
    'home.districts.metric.activity.definition':
      'Average activity index per station normalised per 100 docks in the latest ranking cut. It estimates bike and dock variations, not official trips.',
    'home.districts.metric.problems.definition':
      'Weighted share of empty or full station-hours in the hourly profiles. The dominant problem is highlighted when it exceeds 15% of the period.',
    'home.districts.metric.availability.period': 'Period: last {days} days',
    'home.districts.metric.activity.period': 'Ranking period: {period}',
    'home.districts.metric.problems.period': 'Period: last {days} days',
    'home.districts.metric.activity.periodUndated': 'latest undated cut',
    'home.districts.selector.label': 'Go to a district',
    'home.districts.selector.placeholder': 'Pick a district…',
    'home.districts.selector.aria': 'Go to a district profile',
    'home.districts.loading': 'Loading district ranking…',
    'home.districts.error.title': 'The district ranking could not be loaded',
    'home.districts.error.body':
      'The district block loads independently. Please try again in a few seconds.',
    'home.districts.error.retry': 'Retry',
    'home.districts.empty': 'There are no districts with enough coverage for this ranking.',
    'home.districts.noData': 'No data',
    'home.districts.stale': 'Availability data is stale',
    'home.districts.partial': 'Some aggregated series are partial.',
    'home.districts.ranking.aria': '{title}: {count} districts ranked by {metric}',
    'home.districts.bar.value.availability': '{percent}% of the time with service',
    'home.districts.bar.value.activity': '{value} {unit} / 100 docks',
    'home.districts.bar.value.problems': '{percent}% of the time with problems',
    'home.districts.bar.detail.availability':
      '{covered}/{total} stations with hourly profile',
    'home.districts.bar.detail.activity': '{count} stations in the ranking',
    'home.districts.bar.detail.problems': 'Empty {empty}% · Full {full}%',
    'home.districts.problem.empty': 'No bikes {percent}% of the time',
    'home.districts.problem.full': 'Full {percent}% of the time',
    'home.districts.problem.none': 'No dominant problem',
    'home.districts.link.all': 'See all districts',
  },
});

export type HomeDistrictOverviewMessageKey = keyof typeof homeDistrictOverviewMessages.es;
export type HomeDistrictOverviewParams = Record<string, string | number>;
export type HomeDistrictOverviewTranslator = (
  key: HomeDistrictOverviewMessageKey,
  params?: HomeDistrictOverviewParams,
) => string;

function interpolate(template: string, params?: HomeDistrictOverviewParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

export function translateHomeDistrictOverview(
  locale: Locale,
  key: HomeDistrictOverviewMessageKey,
  params?: HomeDistrictOverviewParams,
): string {
  const catalog = locale === 'en' ? homeDistrictOverviewMessages.en : homeDistrictOverviewMessages.es;
  const template = catalog[key] ?? homeDistrictOverviewMessages.es[key];
  return interpolate(template, params);
}

export function createHomeDistrictOverviewTranslator(
  locale: Locale = DEFAULT_LOCALE,
): HomeDistrictOverviewTranslator {
  return (key, params) => translateHomeDistrictOverview(locale, key, params);
}
