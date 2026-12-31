import { formatDecimal, formatInteger } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { defineArea } from '@/lib/i18n/messages/define';
import type { StationSuggestion, PlannerStation } from '@/lib/trip-planner';

/**
 * Copy propio del planificador (`src/app/planificar/**`). Se mantiene fuera del
 * registro global para que la entrega no toque mensajes compartidos.
 */
export const plannerMessages = defineArea({
  es: {
    'planner.seo.title':
      'Planificar trayecto en {system} {city} | Dónde coger y dejar la bici',
    'planner.seo.description':
      'Indica origen y destino y te sugerimos la estación con bicis más cercana para recoger y la estación con huecos más cercana para devolver, con distancia a pie y estado actual.',
    'planner.breadcrumb.home': 'Inicio',
    'planner.breadcrumb.planner': 'Planificar trayecto',
    'planner.hero.title': 'Planificar trayecto',
    'planner.hero.description':
      'Dinos de dónde sales y a dónde vas: te sugerimos dónde coger una bici y dónde dejarla según la disponibilidad actual de la red. Puedes escribir una dirección o elegir una estación o un destino sugerido.',
    'planner.form.title': 'Origen y destino',
    'planner.origin.label': 'Origen',
    'planner.destination.label': 'Destino',
    'planner.placeholder': 'Calle, número, estación o destino',
    'planner.help':
      'Elegir una sugerencia solo completa el punto de origen o destino: no te lleva a la ficha de la estación ni inicia una navegación real.',
    'planner.suggestions.label': 'Sugerencias',
    'planner.suggestions.loading': 'Cargando estaciones…',
    'planner.suggestions.empty':
      'Sin coincidencias locales. Pulsa «Sugerir estaciones» para buscar la dirección.',
    'planner.suggestion.station': 'Estación',
    'planner.suggestion.destination': 'Destino',
    'planner.suggestion.stationMeta': '{bikes} bicis · {anchors} huecos',
    'planner.suggestion.destinationMetaDistrict': '{category} · {district}',
    'planner.suggestion.destinationMeta': '{category}',
    'planner.suggestions.aria': 'Sugerencias para {field}',
    'planner.destinations.label': 'Destinos de {city}',
    'planner.destinations.hint':
      'Elige un destino del catálogo o escríbelo en el campo de destino.',
    'planner.destinations.chipAria': 'Usar {name} como destino',
    'planner.prefilled':
      'Destino precargado desde su ficha: {name}. Puedes cambiarlo cuando quieras.',
    'planner.swap': 'Intercambiar origen y destino',
    'planner.swap.visible': 'Intercambiar',
    'planner.useLocation': 'Usar mi ubicación como origen',
    'planner.location.loading': 'Obteniendo tu ubicación…',
    'planner.location.label': 'Tu ubicación',
    'planner.location.ready': 'Ubicación lista como origen',
    'planner.submit': 'Sugerir estaciones',
    'planner.submit.busy': 'Buscando…',
    'planner.loading': 'Calculando estaciones cercanas y disponibilidad…',
    'planner.error.required':
      'Escribe un origen y un destino (o usa tu ubicación como origen).',
    'planner.error.originNotFound':
      'No hemos encontrado el origen. Prueba con una calle y número o un lugar conocido.',
    'planner.error.destinationNotFound':
      'No hemos encontrado el destino. Prueba con una calle y número o un lugar conocido.',
    'planner.error.geolocationDenied':
      'No hemos podido acceder a tu ubicación. Escribe el origen a mano.',
    'planner.error.geolocationUnsupported':
      'Tu navegador no permite geolocalización. Escribe el origen a mano.',
    'planner.error.geolocationUnavailable':
      'No hemos podido obtener tu ubicación. Escribe el origen a mano.',
    'planner.error.geocodeNetwork':
      'No hemos podido consultar la búsqueda de direcciones. Inténtalo de nuevo en unos segundos.',
    'planner.error.stationsNetwork':
      'No hemos podido cargar la disponibilidad actual de las estaciones. Inténtalo de nuevo en unos segundos.',
    'planner.error.generic':
      'No hemos podido completar la búsqueda. Inténtalo de nuevo en unos segundos.',
    'planner.result.region': 'Resultado del trayecto',
    'planner.result.summary':
      'De {origin} a {destination}: unos {minutes} min en bici entre estaciones.',
    'planner.result.summaryNoRide': 'De {origin} a {destination}.',
    'planner.result.estimateNote':
      'Estimación en línea recta con un margen por las calles: no es una ruta real ni navegación giro a giro.',
    'planner.result.availabilityUpdated':
      'Disponibilidad de estaciones: último dato {date}.',
    'planner.result.stale.title': 'Disponibilidad desactualizada',
    'planner.result.stale.body':
      'El último dato de estaciones es del {date}. Lo mostramos como referencia, no como disponibilidad en tiempo real.',
    'planner.result.empty.title': 'Sin datos de estaciones',
    'planner.result.empty.body':
      'No hay datos de estaciones para calcular una sugerencia. No mostramos cifras inventadas.',
    'planner.pickup.title': 'Dónde coger la bici',
    'planner.dropoff.title': 'Dónde dejarla',
    'planner.pickup.empty':
      'Ahora mismo no hay ninguna estación con bicis disponibles.',
    'planner.dropoff.empty':
      'Ahora mismo no hay ninguna estación con huecos libres.',
    'planner.station.walk': '~{minutes} min a pie ({distance})',
    'planner.station.availabilityNow':
      'Ahora: {bikes} bicis y {anchors} huecos libres.',
    'planner.station.availabilityLast':
      'Último dato: {bikes} bicis y {anchors} huecos libres.',
    'planner.station.recordedAt': 'Registrado: {date}',
    'planner.station.prediction':
      'Estimación para dentro de ~{horizon} min (hora de llegada aproximada): {value}. Es una estimación basada en el histórico, no una garantía.',
    'planner.station.predictedBikes': 'unas {count} bicis',
    'planner.station.predictedAnchors': 'unos {count} huecos libres',
    'planner.alternatives.pickupTitle': 'Otras para coger',
    'planner.alternatives.dropoffTitle': 'Otras para dejar',
    'planner.alternatives.intro':
      'Alternativas reales ordenadas por distancia con la disponibilidad de la última muestra.',
    'planner.alternatives.itemMeta': '{bikes} bicis · {anchors} huecos',
    'planner.note.times':
      'Los tiempos son estimaciones: se calculan sobre la distancia en línea recta con un margen por las calles (a pie ~4,8 km/h, en bici ~14 km/h) y no tienen en cuenta semáforos ni el trazado real. No es una ruta real ni navegación giro a giro.',
    'planner.note.availability':
      'La disponibilidad puede cambiar mientras llegas; la estimación futura usa el histórico de la estación y no es una garantía.',
    'planner.note.geocoding':
      'La búsqueda de direcciones usa OpenStreetMap (Nominatim) solo para obtener las coordenadas. Las direcciones que escribes no se envían a analítica.',
  },
  en: {
    'planner.seo.title':
      'Plan a trip on {system} {city} | Where to pick up and drop off a bike',
    'planner.seo.description':
      'Enter an origin and destination and we suggest the nearest station with bikes to pick up and the nearest station with free docks to drop off, with walking distance and current status.',
    'planner.breadcrumb.home': 'Home',
    'planner.breadcrumb.planner': 'Plan a trip',
    'planner.hero.title': 'Plan a trip',
    'planner.hero.description':
      'Tell us where you are starting and where you are going: we suggest where to pick up a bike and where to drop it off based on current network availability. You can type an address or choose a suggested station or destination.',
    'planner.form.title': 'Origin and destination',
    'planner.origin.label': 'Origin',
    'planner.destination.label': 'Destination',
    'planner.placeholder': 'Street, number, station or destination',
    'planner.help':
      'Choosing a suggestion only fills the origin or destination point: it does not open the station page or start real navigation.',
    'planner.suggestions.label': 'Suggestions',
    'planner.suggestions.loading': 'Loading stations…',
    'planner.suggestions.empty':
      'No local matches. Press “Suggest stations” to search for the address.',
    'planner.suggestion.station': 'Station',
    'planner.suggestion.destination': 'Destination',
    'planner.suggestion.stationMeta': '{bikes} bikes · {anchors} free docks',
    'planner.suggestion.destinationMetaDistrict': '{category} · {district}',
    'planner.suggestion.destinationMeta': '{category}',
    'planner.suggestions.aria': 'Suggestions for {field}',
    'planner.destinations.label': 'Destinations in {city}',
    'planner.destinations.hint':
      'Choose a destination from the catalogue or type it in the destination field.',
    'planner.destinations.chipAria': 'Use {name} as destination',
    'planner.prefilled':
      'Destination preloaded from its page: {name}. You can change it at any time.',
    'planner.swap': 'Swap origin and destination',
    'planner.swap.visible': 'Swap',
    'planner.useLocation': 'Use my location as origin',
    'planner.location.loading': 'Getting your location…',
    'planner.location.label': 'Your location',
    'planner.location.ready': 'Location ready as origin',
    'planner.submit': 'Suggest stations',
    'planner.submit.busy': 'Searching…',
    'planner.loading': 'Calculating nearby stations and availability…',
    'planner.error.required':
      'Enter an origin and a destination (or use your location as origin).',
    'planner.error.originNotFound':
      'We could not find the origin. Try a street and number or a well-known place.',
    'planner.error.destinationNotFound':
      'We could not find the destination. Try a street and number or a well-known place.',
    'planner.error.geolocationDenied':
      'We could not access your location. Enter the origin manually.',
    'planner.error.geolocationUnsupported':
      'Your browser does not allow geolocation. Enter the origin manually.',
    'planner.error.geolocationUnavailable':
      'We could not get your location. Enter the origin manually.',
    'planner.error.geocodeNetwork':
      'We could not query the address search. Try again in a few seconds.',
    'planner.error.stationsNetwork':
      'We could not load current station availability. Try again in a few seconds.',
    'planner.error.generic':
      'We could not complete the search. Try again in a few seconds.',
    'planner.result.region': 'Trip result',
    'planner.result.summary':
      'From {origin} to {destination}: about {minutes} min by bike between stations.',
    'planner.result.summaryNoRide': 'From {origin} to {destination}.',
    'planner.result.estimateNote':
      'Straight-line estimate with a street detour margin: this is not a real route or turn-by-turn navigation.',
    'planner.result.availabilityUpdated':
      'Station availability: latest sample {date}.',
    'planner.result.stale.title': 'Outdated availability',
    'planner.result.stale.body':
      'The latest station sample is from {date}. We show it as a reference, not as real-time availability.',
    'planner.result.empty.title': 'No station data',
    'planner.result.empty.body':
      'There is no station data to calculate a suggestion. We do not show invented figures.',
    'planner.pickup.title': 'Where to pick up the bike',
    'planner.dropoff.title': 'Where to drop it off',
    'planner.pickup.empty': 'There are no stations with bikes available right now.',
    'planner.dropoff.empty': 'There are no stations with free docks right now.',
    'planner.station.walk': '~{minutes} min walk ({distance})',
    'planner.station.availabilityNow':
      'Now: {bikes} bikes and {anchors} free docks.',
    'planner.station.availabilityLast':
      'Latest sample: {bikes} bikes and {anchors} free docks.',
    'planner.station.recordedAt': 'Recorded: {date}',
    'planner.station.prediction':
      'Estimate for about {horizon} min from now (approximate arrival time): {value}. This is a historical estimate, not a guarantee.',
    'planner.station.predictedBikes': 'about {count} bikes',
    'planner.station.predictedAnchors': 'about {count} free docks',
    'planner.alternatives.pickupTitle': 'Other pickup options',
    'planner.alternatives.dropoffTitle': 'Other drop-off options',
    'planner.alternatives.intro':
      'Real alternatives ordered by distance with availability from the latest sample.',
    'planner.alternatives.itemMeta': '{bikes} bikes · {anchors} free docks',
    'planner.note.times':
      'Times are estimates: they use straight-line distance with a street detour margin (walking ~4.8 km/h, cycling ~14 km/h) and do not account for traffic lights or the real street layout. This is not a real route or turn-by-turn navigation.',
    'planner.note.availability':
      'Availability can change before you arrive; the future estimate uses the station history and is not a guarantee.',
    'planner.note.geocoding':
      'Address search uses OpenStreetMap (Nominatim) only to obtain coordinates. Addresses you type are never sent to analytics.',
  },
});

export type PlannerMessageKey = keyof typeof plannerMessages.es;
export type PlannerMessageParams = Record<string, string | number>;
export type PlannerTranslator = (
  key: PlannerMessageKey,
  params?: PlannerMessageParams,
) => string;

const CATALOGS: Record<Locale, Partial<Record<PlannerMessageKey, string>>> = {
  es: plannerMessages.es,
  en: plannerMessages.en,
};

function interpolate(template: string, params?: PlannerMessageParams): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

export function translatePlanner(
  locale: Locale,
  key: PlannerMessageKey,
  params?: PlannerMessageParams,
): string {
  const template = CATALOGS[locale][key] ?? plannerMessages.es[key];
  return interpolate(template, params);
}

export function createPlannerTranslator(
  locale: Locale = DEFAULT_LOCALE,
): PlannerTranslator {
  return (key, params) => translatePlanner(locale, key, params);
}

export function formatPlannerWalkDistance(
  walkMeters: number,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (!Number.isFinite(walkMeters) || walkMeters < 0) {
    return '—';
  }
  if (walkMeters >= 1000) {
    return `${formatDecimal(walkMeters / 1000, locale)} km`;
  }
  return `${formatInteger(Math.round(walkMeters / 10) * 10, locale)} m`;
}

export function formatPlannerWalk<T extends PlannerStation>(
  suggestion: StationSuggestion<T>,
  locale: Locale,
  t: PlannerTranslator,
): string {
  return t('planner.station.walk', {
    minutes: formatInteger(suggestion.walkMinutes, locale),
    distance: formatPlannerWalkDistance(suggestion.walkMeters, locale),
  });
}
