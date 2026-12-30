import { getInstanceConfig } from '@/lib/instance-config';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { defineArea } from '@/lib/i18n/messages/define';

/**
 * Explore hub dictionary (`src/app/explorar.tsx` and its server loader). Kept
 * outside the global `messages/index.ts` merge so the explore area can be
 * integrated without touching the shared registry. Spanish is the source of
 * truth; missing English entries fall back to Spanish.
 */
export const exploreMessages = defineArea({
  es: {
    'explore.breadcrumb.home': 'Inicio',
    'explore.breadcrumb.explore': 'Explorar',

    'explore.seo.title': 'Explorar datos de {system} {city} - {brand}',
    'explore.seo.description':
      'Hub de herramientas para analizar datos de {system} {city}: mapas, alertas, comparativas, histórico y movilidad.',
    'explore.ld.name': 'Hub Explorar {city}',
    'explore.ld.description':
      'Indice publico de herramientas de analisis, comparativa, mapas, historico y movilidad.',

    'explore.error.eyebrow': 'Hub no disponible',
    'explore.error.title': 'No se pudo cargar Explorar',
    'explore.error.body':
      'Intenta recargar en unos minutos o revisa el estado de datos del sistema.',
    'explore.error.status': 'Ver estado',
    'explore.error.stats': 'Ir a estadísticas',

    'explore.hero.eyebrow': 'Hub de herramientas',
    'explore.hero.title': 'Explorar datos de {system} {city}',
    'explore.hero.intro':
      'Elige cómo quieres entender {system}: mapa, alertas, comparativas, histórico o movimiento entre zonas.',
    'explore.hero.latestMonth': ' Último informe mensual disponible: {month}.',

    'explore.search.resultsTitle': 'Resultados para “{query}”',
    'explore.search.noResults':
      'No hay resultados para esta búsqueda. Prueba con el nombre de una estación, un barrio, un destino, un acontecimiento o una herramienta.',
  },
  en: {
    'explore.breadcrumb.home': 'Home',
    'explore.breadcrumb.explore': 'Explore',

    'explore.seo.title': 'Explore {system} {city} data - {brand}',
    'explore.seo.description':
      'Hub of tools to analyse {system} {city} data: maps, alerts, comparisons, history and mobility.',
    'explore.ld.name': 'Explore hub {city}',
    'explore.ld.description':
      'Public index of analysis, comparison, maps, history and mobility tools.',

    'explore.error.eyebrow': 'Hub unavailable',
    'explore.error.title': 'Could not load Explore',
    'explore.error.body':
      'Try reloading in a few minutes or check the system data status.',
    'explore.error.status': 'View status',
    'explore.error.stats': 'Go to statistics',

    'explore.hero.eyebrow': 'Tools hub',
    'explore.hero.title': 'Explore {system} {city} data',
    'explore.hero.intro':
      'Choose how you want to understand {system}: map, alerts, comparisons, history or movement between areas.',
    'explore.hero.latestMonth': ' Latest monthly report available: {month}.',

    'explore.search.resultsTitle': 'Results for “{query}”',
    'explore.search.noResults':
      'No results for this search. Try the name of a station, district, destination, event or tool.',
  },
});

export type ExploreMessageKey = keyof typeof exploreMessages.es;
export type ExploreMessageParams = Record<string, string | number>;
export type ExploreTranslator = (
  key: ExploreMessageKey,
  params?: ExploreMessageParams,
) => string;

const CATALOGS: Record<Locale, Partial<Record<ExploreMessageKey, string>>> = {
  es: exploreMessages.es,
  en: exploreMessages.en,
};

function interpolate(template: string, params?: ExploreMessageParams): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

function defaultExploreParams(): ExploreMessageParams {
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

export function translateExplore(
  locale: Locale,
  key: ExploreMessageKey,
  params?: ExploreMessageParams,
): string {
  const template = CATALOGS[locale][key] ?? exploreMessages.es[key];
  return interpolate(template, { ...defaultExploreParams(), ...params });
}

export function createExploreTranslator(
  locale: Locale = DEFAULT_LOCALE,
): ExploreTranslator {
  return (key, params) => translateExplore(locale, key, params);
}
