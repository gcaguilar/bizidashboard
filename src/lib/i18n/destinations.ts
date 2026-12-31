import { formatDateLabel, formatDateTimeLabel } from '@/lib/format';
import { getInstanceConfig } from '@/lib/instance-config';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { defineArea } from '@/lib/i18n/messages/define';

/**
 * Destinations dictionary (`src/app/destinos/**`). Kept outside the global
 * `messages/index.ts` merge so the destination area can be integrated without
 * touching the shared registry. Spanish is the source of truth and preserves
 * the copy of the Spanish pages verbatim; missing English entries fall back to
 * Spanish.
 */
export const destinationMessages = defineArea({
  es: {
    'destination.breadcrumb.home': 'Inicio',
    'destination.breadcrumb.index': 'Destinos',
    'destination.action.openBiciradar': 'Abrir Biciradar',
    'destination.viewSystemStatus': 'Ver estado del sistema',
    'destination.recordedAt': 'Último dato de estaciones: {date}{suffix}',
    'destination.recordedAt.suffix.stale': ' (desactualizado)',
    'destination.recordedAt.suffix.other': ' (no actualizado)',
    'destination.format.noData': 'Sin datos',
    'destination.dataState.subject': 'la disponibilidad de estaciones',
    'destination.dataState.staleNotice.body':
      'Los datos de estaciones no están actualizados{datePart}. No mostramos bicis ni huecos como cifras actuales; consulta la red en Biciradar o revisa el estado del sistema.',
    'destination.dataState.staleNotice.datePart': ' (último dato: {date})',
    'destination.dataState.partialNotice.body':
      'La cobertura de estaciones es parcial; las cifras pueden no representar toda la red.',
    'destination.dataState.action': 'Ver estado del sistema',

    'destination.stat.nearbyStations': 'Estaciones cercanas',
    'destination.stat.bikes': 'Bicis disponibles',
    'destination.stat.anchors': 'Huecos libres',
    'destination.stat.capacity': 'Capacidad',
    'destination.stat.withBoth': 'Con bicis y huecos',

    'destination.index.error.eyebrow': 'Destinos no disponible',
    'destination.index.error.title': 'No se pudo cargar la lista de destinos',
    'destination.index.error.body':
      'Intenta de nuevo en unos minutos o consulta la red completa de estaciones.',
    'destination.index.error.primary': 'Abrir Biciradar',
    'destination.index.error.secondary': 'Ver estaciones',
    'destination.index.seo.title':
      'Destinos de {system} en {city}: estaciones cercanas por zona | {brand}',
    'destination.index.seo.description':
      'Explora destinos de {city} con estaciones de {system} cerca: disponibilidad de bicis y huecos, alternativas, mejores horarios y acceso al mapa.',
    'destination.index.ld.name': 'Destinos de {system} en {city}',
    'destination.index.ld.description.current':
      'Lugares de {city} con estaciones de {system} cercanas, disponibilidad actual y mejores horarios.',
    'destination.index.ld.description.stale':
      'Lugares de {city} con estaciones de {system} cercanas y datos de disponibilidad desactualizados.',
    'destination.index.ld.description.other':
      'Lugares de {city} con estaciones de {system} cercanas e información sobre el estado de disponibilidad.',
    'destination.index.hero.eyebrow': 'Guía por destinos',
    'destination.index.hero.title': 'Destinos de {system} en {city}',
    'destination.index.hero.intro.current':
      'Consulta qué estaciones de {system} hay cerca de puntos clave de la ciudad, cuántas bicis y huecos tienen ahora mismo y qué alternativas puedes usar si la más cercana no está disponible.',
    'destination.index.hero.intro.other':
      'Consulta qué estaciones de {system} hay cerca de puntos clave de la ciudad y el estado de actualización de la disponibilidad. Cuando los datos no son actuales no mostramos bicis ni huecos como cifras vigentes.',
    'destination.index.viewAllStations': 'Ver todas las estaciones',
    'destination.index.unavailable.title': 'Disponibilidad no disponible ahora mismo',
    'destination.index.unavailable.body':
      'No hemos podido cargar los datos actuales de estaciones. Los destinos siguen publicados, pero no mostramos cifras de bicis ni huecos para no inducir a error.',
    'destination.index.card.stale.title': 'Datos de estaciones desactualizados',
    'destination.index.card.stale.reference':
      'Última referencia: {stationName}, a {distance}. ',
    'destination.index.card.stale.body':
      '{reference}Último dato: {date}. No mostramos bicis ni huecos como cifras actuales.',
    'destination.index.card.stale.invalidDate': 'sin fecha válida',
    'destination.index.card.unavailable':
      'Disponibilidad de estaciones no disponible ahora mismo.',
    'destination.index.card.summary.one':
      'A {distance} · {count} estación en {radius} m · {bikes} bicis · {anchors} huecos',
    'destination.index.card.summary.other':
      'A {distance} · {count} estaciones en {radius} m · {bikes} bicis · {anchors} huecos',
    'destination.index.card.noStations':
      'Sin estaciones dentro del radio de búsqueda de {radius} m en este momento.',
    'destination.index.card.detailLink': 'Ver detalle de {name}',
    'destination.index.guide.title': 'Cómo leer estos destinos',
    'destination.index.guide.p1':
      'Cada ficha reúne las estaciones de {system} que caen dentro de un radio de búsqueda alrededor del destino. Las distancias que ves son la distancia geográfica aproximada en línea recta, no la longitud real del recorrido a pie o en bici.',
    'destination.index.guide.p2':
      'La disponibilidad cambia con el uso de la red. Si una estación está vacía o llena, revisa las alternativas de la ficha o abre Biciradar para localizar la opción más cercana en el mapa.',
    'destination.index.guide.explore': 'Explorar estaciones por disponibilidad',
    'destination.index.guide.districts': 'Comparar barrios',

    'destination.detail.error.eyebrow': 'Destino no disponible',
    'destination.detail.error.title': 'No se pudo cargar esta ficha de destino',
    'destination.detail.error.body':
      'Intenta de nuevo en unos minutos o vuelve a la lista de destinos.',
    'destination.detail.error.back': 'Ver destinos',
    'destination.detail.error.status': 'Ver estado',
    'destination.detail.notFound.eyebrow': 'Ficha de destino',
    'destination.detail.notFound.title': 'No encontramos este destino',
    'destination.detail.notFound.body':
      'No hay ninguna ficha publicada para «{slug}». Puedes consultar la lista de destinos disponibles o abrir Biciradar para buscar estaciones cerca de ti.',
    'destination.detail.notFound.back': 'Ver destinos publicados',
    'destination.detail.seo.title':
      '{name}: estaciones Bizi cercanas y disponibilidad | {brand}',
    'destination.detail.seo.notFoundTitle': 'Destino no encontrado: {name} | {brand}',
    'destination.detail.seo.description.current':
      '{description} Consulta estaciones de {system} cercanas, bicis y huecos disponibles y mejores horarios.',
    'destination.detail.seo.description.other':
      '{description} Consulta estaciones de {system} cercanas y el estado de actualización de la disponibilidad.',
    'destination.detail.seo.notFoundDescription':
      'No hemos encontrado el destino {name} en {city}. Consulta el resto de destinos publicados.',
    'destination.detail.hero.eyebrow': 'Ficha de destino',
    'destination.detail.hero.searchRadius': 'Radio de búsqueda: {radius} m',
    'destination.detail.viewDistrict': 'Ver barrio {district}',
    'destination.detail.share.text':
      'Estaciones de {system} cerca de {name}, en {city}',
    'destination.detail.noUpdateDate': 'Sin fecha de actualización de las estaciones',
    'destination.detail.availabilityHeading.current':
      'Disponibilidad actual cerca de {name}',
    'destination.detail.availabilityHeading.other':
      'Estado de la disponibilidad cerca de {name}',
    'destination.detail.unavailable.title': 'Disponibilidad no disponible ahora mismo',
    'destination.detail.unavailable.body':
      'No hemos podido cargar los datos de la red de estaciones. Para no mostrar cifras engañosas, no enseñamos bicis ni huecos hasta que vuelva la información.',
    'destination.detail.stale.title': 'Datos de estaciones desactualizados',
    'destination.detail.stale.body.withDate':
      'El último dato disponible es del {date}. Para no presentar información obsoleta como actual, no mostramos cifras de bicis ni huecos. Puedes consultar la red en Biciradar o revisar el estado del sistema.',
    'destination.detail.stale.body.withoutDate':
      'El último dato disponible no tiene una fecha válida. Para no presentar información obsoleta como actual, no mostramos cifras de bicis ni huecos. Puedes consultar la red en Biciradar o revisar el estado del sistema.',
    'destination.detail.noNearby.title': 'Sin estaciones cercanas dentro del radio',
    'destination.detail.noNearby.body':
      'No consta ninguna estación de {system} dentro de los {radius} m alrededor de {name}. Puede que la zona quede fuera de la red o que el radio de búsqueda necesite revisión; no mostramos bicis ni huecos porque no hay estaciones que sumar.',
    'destination.detail.noNearby.search': 'Buscar en Biciradar',
    'destination.detail.noNearby.directory': 'Ver directorio de estaciones',
    'destination.detail.insufficient.title': 'Sin datos de disponibilidad suficientes',
    'destination.detail.insufficient.body':
      'No hay datos de disponibilidad completos para las estaciones cercanas a {name}. No mostramos bicis ni huecos para no convertirlos en cero.',
    'destination.detail.nearest.label': 'Estación más cercana',
    'destination.detail.nearest.distance':
      'A {distance} · Distancia geográfica aproximada en línea recta',
    'destination.detail.nearest.link': 'Ver ficha de la estación',
    'destination.detail.alternatives.title': 'Estaciones alternativas',
    'destination.detail.alternatives.intro':
      'Si la estación más cercana no tiene bicis o huecos, estas opciones también están dentro del radio de búsqueda. Las distancias son geográficas aproximadas en línea recta.',
    'destination.detail.alternatives.item':
      'A {distance} · {bikes} bicis · {anchors} huecos',
    'destination.detail.comparison.title': 'Comparación entre estaciones cercanas',
    'destination.detail.comparison.intro.one':
      'Dentro de los {radius} m alrededor de {name} hay {count} estación. La más cercana es {nearest}{distancePart}.',
    'destination.detail.comparison.intro.other':
      'Dentro de los {radius} m alrededor de {name} hay {count} estaciones. La más cercana es {nearest}{distancePart}.',
    'destination.detail.comparison.distancePart': ', a {distance}',
    'destination.detail.comparison.bikes.none':
      'No hay datos de bicis disponibles para comparar las estaciones cercanas.',
    'destination.detail.comparison.bikes.some':
      'La estación con más bicis disponibles ahora es {station} ({count}).',
    'destination.detail.comparison.bikes.zero':
      'Ahora mismo ninguna de las estaciones cercanas tiene bicis disponibles.',
    'destination.detail.comparison.anchors.none':
      'No hay datos de huecos libres disponibles para comparar las estaciones cercanas.',
    'destination.detail.comparison.anchors.some':
      'La que más huecos libres tiene es {station} ({count}).',
    'destination.detail.comparison.anchors.zero':
      'Ahora mismo ninguna de las estaciones cercanas tiene huecos libres.',
    'destination.detail.comparison.average':
      'La distancia media aproximada es {distance}.',
    'destination.detail.comparison.station':
      'A {distance} · {bikes} bicis · {anchors} huecos · {capacity} plazas',
    'destination.detail.bestTimes.title': 'Mejores franjas horarias',
    'destination.detail.bestTimes.intro':
      'Según los perfiles horarios agregados de las estaciones cercanas. Son medias históricas y no garantizan la disponibilidad de hoy.',
    'destination.detail.bestTimes.bikesTitle': 'Horas con más bicis de media',
    'destination.detail.bestTimes.anchorsTitle':
      'Horas con más huecos libres de media',
    'destination.detail.bestTimes.bikesItem': '{hours} · {avg} bicis de media',
    'destination.detail.bestTimes.anchorsItem': '{hours} · {avg} huecos de media',
    'destination.detail.bestTimes.empty':
      'Todavía no hay suficientes perfiles horarios agregados para las estaciones cercanas a {name}. Cuando haya más muestras, esta sección mostrará las mejores franjas.',
    'destination.detail.history.title': 'Resumen histórico',
    'destination.detail.history.intro.one':
      'Agregados de {days} día con datos{range} para las estaciones cercanas.',
    'destination.detail.history.intro.other':
      'Agregados de {days} días con datos{range} para las estaciones cercanas.',
    'destination.detail.history.range': ' ({start} – {end})',
    'destination.detail.history.demand': 'Demanda media diaria',
    'destination.detail.history.occupancy': 'Ocupación media histórica',
    'destination.detail.history.days': 'Días con datos',
    'destination.detail.history.samples': 'Muestras',
    'destination.detail.history.empty':
      'No hay agregados históricos suficientes para las estaciones cercanas a {name}. No mostramos cifras históricas hasta tener datos.',
    'destination.detail.map.title': 'Mapa y localización',
    'destination.detail.map.intro':
      'Abre la zona de {name} en OpenStreetMap o consulta la disponibilidad de la red en el mapa de Biciradar.',
    'destination.detail.map.open': 'Ver zona en OpenStreetMap',
    'destination.detail.map.coordinates':
      'Coordenadas aproximadas: {lat}, {lon}. {sourceNote}',
    'destination.detail.faq.title': 'Preguntas frecuentes sobre {name}',
    'destination.detail.other.title': 'Otros destinos',

    'destination.action.planTrip': 'Planificar trayecto',
    'destination.index.search.label': 'Buscar destino',
    'destination.index.search.placeholder': 'Nombre, alias, barrio o categoría',
    'destination.index.search.clear': 'Limpiar búsqueda',
    'destination.index.category.label': 'Filtrar por categoría',
    'destination.index.category.all': 'Todas',
    'destination.index.results.one': '{count} destino',
    'destination.index.results.other': '{count} destinos',
    'destination.index.filter.empty.title': 'Ningún destino coincide con estos filtros',
    'destination.index.filter.empty.body':
      'Prueba con otro nombre, alias o categoría. Puedes restablecer los filtros para ver todos los destinos publicados.',
    'destination.index.filter.clear': 'Limpiar filtros',
    'destination.index.card.plan': 'Planificar trayecto a {name}',
    'destination.detail.mode.label': '¿Llegas o sales?',
    'destination.detail.mode.arrive': 'Llegar',
    'destination.detail.mode.arriveHint': 'Necesito un hueco libre para dejar la bici',
    'destination.detail.mode.depart': 'Salir',
    'destination.detail.mode.departHint': 'Necesito una bici disponible para cogerla',
    'destination.detail.mode.priority.arrive': 'Prioridad actual: huecos libres',
    'destination.detail.mode.priority.depart': 'Prioridad actual: bicis disponibles',
    'destination.detail.plan.title': 'Mejor opción y alternativas',
    'destination.detail.plan.intro.arrive':
      'Priorizamos huecos libres y distancia. La mejor opción es la estación real más cercana con hueco ahora mismo; el resto de estaciones del radio son alternativas reales.',
    'destination.detail.plan.intro.depart':
      'Priorizamos bicis disponibles y distancia. La mejor opción es la estación real más cercana con bici ahora mismo; el resto de estaciones del radio son alternativas reales.',
    'destination.detail.plan.bestLabel': 'Mejor opción',
    'destination.detail.plan.bestReason.arrive':
      'La opción más cercana con huecos libres ahora mismo.',
    'destination.detail.plan.bestReason.depart':
      'La opción más cercana con bicis disponibles ahora mismo.',
    'destination.detail.plan.bestUnavailable.arrive':
      'Ninguna estación cercana tiene huecos libres ahora mismo; mostramos la más cercana como referencia.',
    'destination.detail.plan.bestUnavailable.depart':
      'Ninguna estación cercana tiene bicis disponibles ahora mismo; mostramos la más cercana como referencia.',
    'destination.detail.plan.alternativesTitle': 'Alternativas reales',
    'destination.detail.plan.alternativesNote':
      'Solo estaciones reales dentro de {radius} m; no se proponen opciones fuera del radio de búsqueda.',
    'destination.detail.plan.alternativesNone':
      'No hay más estaciones dentro del radio de búsqueda.',
    'destination.detail.plan.stationLink': 'Ver ficha de {name}',
    'destination.detail.plan.stationMap': 'Ver {name} en OpenStreetMap',
    'destination.detail.plan.risk.title': 'Riesgo histórico a esta hora ({hours})',
    'destination.detail.plan.risk.arrive':
      'Riesgo de quedarse sin huecos: {level} ({percent})',
    'destination.detail.plan.risk.depart':
      'Riesgo de quedarse sin bicis: {level} ({percent})',
    'destination.detail.plan.risk.level.low': 'bajo',
    'destination.detail.plan.risk.level.medium': 'medio',
    'destination.detail.plan.risk.level.high': 'alto',
    'destination.detail.plan.risk.noData':
      'Sin datos horarios suficientes para esta hora',
    'destination.detail.plan.risk.disclaimer':
      'Estimación con perfiles horarios agregados de 30 días; no garantiza la disponibilidad exacta al llegar.',
    'destination.detail.plan.planLink': 'Planificar trayecto a {name}',
    'destination.detail.plan.map.title': 'Mapa local: destino y mejor opción',
    'destination.detail.plan.map.intro':
      'Esquema aproximado sin escala con las coordenadas reales del destino y las estaciones del plan. La estrella marca la mejor opción según el modo elegido.',
    'destination.detail.plan.map.loading': 'Cargando mapa local…',
    'destination.detail.plan.map.destinationPoint': 'Destino: {name}',
    'destination.detail.plan.map.selected.arrive': 'Mejor opción para llegar: {name}',
    'destination.detail.plan.map.selected.depart': 'Mejor opción para salir: {name}',
    'destination.detail.plan.map.legend':
      '★ Mejor opción seleccionada · números = destino y estaciones alternativas reales · distancias aproximadas desde la mejor opción.',
    'destination.detail.bestTimes.priority.arrive':
      'Mostramos primero las horas con más huecos libres porque has elegido llegar.',
    'destination.detail.bestTimes.priority.depart':
      'Mostramos primero las horas con más bicis disponibles porque has elegido salir.',

    'destination.faq.nearby.question': '¿Qué estaciones de Bizi hay cerca de {name}?',
    'destination.faq.nearby.unavailable':
      'No hay datos de la red de estaciones disponibles en este momento, así que no podemos confirmar qué estaciones de Bizi hay cerca de {name}.',
    'destination.faq.nearby.stale':
      'Los datos de estaciones no están actualizados{staleDate}, así que no podemos confirmar qué estaciones de Bizi hay cerca de {name} en este momento.',
    'destination.faq.nearby.none':
      'Ahora mismo no consta ninguna estación de Bizi dentro del radio de búsqueda de {radius} m alrededor de {name}. Puedes consultar la red completa en el mapa de Biciradar.',
    'destination.faq.nearby.one':
      'Hay {count} estación de Bizi dentro de {radius} m. La más cercana es {stationName}, a {distance} (distancia geográfica aproximada en línea recta).',
    'destination.faq.nearby.other':
      'Hay {count} estaciones de Bizi dentro de {radius} m. La más cercana es {stationName}, a {distance} (distancia geográfica aproximada en línea recta).',
    'destination.faq.availability.question':
      '¿Hay bicis y huecos libres cerca de {name}?',
    'destination.faq.availability.unavailable':
      'No hay datos de disponibilidad disponibles en este momento para las estaciones cercanas a {name}.',
    'destination.faq.availability.stale':
      'Los datos de disponibilidad cerca de {name} están desactualizados{staleDate}; no mostramos cifras de bicis ni huecos para no presentarlas como actuales.',
    'destination.faq.availability.none':
      'No hay estaciones cercanas con datos de disponibilidad que sumar para {name}.',
    'destination.faq.availability.noData':
      'No hay datos de disponibilidad de las estaciones cercanas a {name}.',
    'destination.faq.availability.total':
      'Según el último dato disponible en las estaciones cercanas, hay {bikes} bicis y {anchors} huecos libres en total. Comprueba la ficha de cada estación antes de salir.',
    'destination.faq.bestTimes.question': '¿Cuándo es mejor ir en Bizi a {name}?',
    'destination.faq.bestTimes.ok':
      'Según los perfiles horarios agregados, las horas con más bicis de media son {bikesHours}; las que suelen tener más huecos libres son {anchorHours}.',
    'destination.faq.bestTimes.empty':
      'Todavía no hay suficientes perfiles horarios agregados para las estaciones cercanas a {name}.',
    'destination.faq.alternative.question':
      '¿Qué alternativa hay si la estación más cercana a {name} está vacía o llena?',
    'destination.faq.alternative.unavailable':
      'No hay datos suficientes en este momento para proponer alternativas cerca de {name}.',
    'destination.faq.alternative.stale':
      'Los datos de estaciones no están actualizados{staleDate}; no podemos proponer alternativas fiables cerca de {name}.',
    'destination.faq.alternative.list':
      'Si la estación más cercana no está disponible, puedes probar {alternatives}. Las distancias son aproximadas en línea recta.',
    'destination.faq.alternative.item': '{name} (a {distance})',
    'destination.faq.alternative.none':
      'No consta otra estación de Bizi dentro del radio de búsqueda de {radius} m alrededor de {name}.',
    'destination.faq.staleDate': ' (último dato: {date})',
  },
  en: {
    'destination.breadcrumb.home': 'Home',
    'destination.breadcrumb.index': 'Destinations',
    'destination.action.openBiciradar': 'Open Biciradar',
    'destination.viewSystemStatus': 'View system status',
    'destination.recordedAt': 'Latest station data: {date}{suffix}',
    'destination.recordedAt.suffix.stale': ' (out of date)',
    'destination.recordedAt.suffix.other': ' (not up to date)',
    'destination.format.noData': 'No data',
    'destination.dataState.subject': 'station availability',
    'destination.dataState.staleNotice.body':
      'Station data is not up to date{datePart}. We do not show bikes or free docks as current figures; check the network on Biciradar or review the system status.',
    'destination.dataState.staleNotice.datePart': ' (last data: {date})',
    'destination.dataState.partialNotice.body':
      'Station coverage is partial; figures may not represent the whole network.',
    'destination.dataState.action': 'View system status',

    'destination.stat.nearbyStations': 'Nearby stations',
    'destination.stat.bikes': 'Available bikes',
    'destination.stat.anchors': 'Free docks',
    'destination.stat.capacity': 'Capacity',
    'destination.stat.withBoth': 'With bikes and docks',

    'destination.index.error.eyebrow': 'Destinations unavailable',
    'destination.index.error.title': 'Could not load the destinations list',
    'destination.index.error.body':
      'Try again in a few minutes or check the full station network.',
    'destination.index.error.primary': 'Open Biciradar',
    'destination.index.error.secondary': 'View stations',
    'destination.index.seo.title':
      'Destinations for {system} in {city}: nearby stations by area | {brand}',
    'destination.index.seo.description':
      'Explore destinations in {city} with nearby {system} stations: bike and free dock availability, alternatives, best times and map access.',
    'destination.index.ld.name': 'Destinations for {system} in {city}',
    'destination.index.ld.description.current':
      'Places in {city} with nearby {system} stations, current availability and best times.',
    'destination.index.ld.description.stale':
      'Places in {city} with nearby {system} stations and out-of-date availability data.',
    'destination.index.ld.description.other':
      'Places in {city} with nearby {system} stations and information on availability status.',
    'destination.index.hero.eyebrow': 'Destination guide',
    'destination.index.hero.title': 'Destinations for {system} in {city}',
    'destination.index.hero.intro.current':
      'Check which {system} stations are near key places in the city, how many bikes and free docks they have right now and which alternatives you can use if the nearest one is unavailable.',
    'destination.index.hero.intro.other':
      'Check which {system} stations are near key places in the city and the update status of availability. When data is not current, we do not show bikes or free docks as live figures.',
    'destination.index.viewAllStations': 'View all stations',
    'destination.index.unavailable.title': 'Availability unavailable right now',
    'destination.index.unavailable.body':
      'We could not load the current station data. Destinations remain published, but we do not show bike or free dock figures to avoid misleading you.',
    'destination.index.card.stale.title': 'Station data out of date',
    'destination.index.card.stale.reference':
      'Last reference: {stationName}, {distance} away. ',
    'destination.index.card.stale.body':
      '{reference}Last data: {date}. We do not show bikes or free docks as current figures.',
    'destination.index.card.stale.invalidDate': 'no valid date',
    'destination.index.card.unavailable':
      'Station availability unavailable right now.',
    'destination.index.card.summary.one':
      '{distance} away · {count} station within {radius} m · {bikes} bikes · {anchors} free docks',
    'destination.index.card.summary.other':
      '{distance} away · {count} stations within {radius} m · {bikes} bikes · {anchors} free docks',
    'destination.index.card.noStations':
      'No stations within the {radius} m search radius right now.',
    'destination.index.card.detailLink': 'View details for {name}',
    'destination.index.guide.title': 'How to read these destinations',
    'destination.index.guide.p1':
      'Each sheet gathers the {system} stations that fall within a search radius around the destination. The distances shown are the approximate straight-line geographic distance, not the actual length of the walk or bike ride.',
    'destination.index.guide.p2':
      'Availability changes as the network is used. If a station is empty or full, check the alternatives on the sheet or open Biciradar to find the closest option on the map.',
    'destination.index.guide.explore': 'Explore stations by availability',
    'destination.index.guide.districts': 'Compare districts',

    'destination.detail.error.eyebrow': 'Destination unavailable',
    'destination.detail.error.title': 'This destination sheet could not be loaded',
    'destination.detail.error.body':
      'Try again in a few minutes or go back to the destinations list.',
    'destination.detail.error.back': 'View destinations',
    'destination.detail.error.status': 'View status',
    'destination.detail.notFound.eyebrow': 'Destination sheet',
    'destination.detail.notFound.title': 'We could not find this destination',
    'destination.detail.notFound.body':
      'There is no published sheet for “{slug}”. You can check the list of available destinations or open Biciradar to find stations near you.',
    'destination.detail.notFound.back': 'View published destinations',
    'destination.detail.seo.title':
      '{name}: nearby Bizi stations and availability | {brand}',
    'destination.detail.seo.notFoundTitle': 'Destination not found: {name} | {brand}',
    'destination.detail.seo.description.current':
      '{description} Check nearby {system} stations, available bikes and free docks and the best times.',
    'destination.detail.seo.description.other':
      '{description} Check nearby {system} stations and the update status of availability.',
    'destination.detail.seo.notFoundDescription':
      'We could not find the destination {name} in {city}. Check the other published destinations.',
    'destination.detail.hero.eyebrow': 'Destination sheet',
    'destination.detail.hero.searchRadius': 'Search radius: {radius} m',
    'destination.detail.viewDistrict': 'View {district} district',
    'destination.detail.share.text':
      '{system} stations near {name}, in {city}',
    'destination.detail.noUpdateDate': 'No station update date',
    'destination.detail.availabilityHeading.current':
      'Current availability near {name}',
    'destination.detail.availabilityHeading.other':
      'Availability status near {name}',
    'destination.detail.unavailable.title': 'Availability unavailable right now',
    'destination.detail.unavailable.body':
      'We could not load the station network data. To avoid showing misleading figures, we do not display bikes or free docks until the information is available again.',
    'destination.detail.stale.title': 'Station data out of date',
    'destination.detail.stale.body.withDate':
      'The latest available data is from {date}. To avoid presenting outdated information as current, we do not show bike or dock figures. You can check the network on Biciradar or review the system status.',
    'destination.detail.stale.body.withoutDate':
      'The latest available data does not have a valid date. To avoid presenting outdated information as current, we do not show bike or dock figures. You can check the network on Biciradar or review the system status.',
    'destination.detail.noNearby.title': 'No nearby stations within the radius',
    'destination.detail.noNearby.body':
      'No {system} station is recorded within {radius} m around {name}. The area may be outside the network or the search radius may need review; we do not show bikes or free docks because there are no stations to add up.',
    'destination.detail.noNearby.search': 'Search on Biciradar',
    'destination.detail.noNearby.directory': 'View station directory',
    'destination.detail.insufficient.title': 'Not enough availability data',
    'destination.detail.insufficient.body':
      'There is no complete availability data for the stations near {name}. We do not show bikes or free docks so they are not turned into zero.',
    'destination.detail.nearest.label': 'Nearest station',
    'destination.detail.nearest.distance':
      '{distance} away · Approximate straight-line geographic distance',
    'destination.detail.nearest.link': 'View station sheet',
    'destination.detail.alternatives.title': 'Alternative stations',
    'destination.detail.alternatives.intro':
      'If the nearest station has no bikes or free docks, these options are also within the search radius. Distances are approximate straight-line geographic distances.',
    'destination.detail.alternatives.item':
      '{distance} away · {bikes} bikes · {anchors} free docks',
    'destination.detail.comparison.title': 'Comparison between nearby stations',
    'destination.detail.comparison.intro.one':
      'Within {radius} m around {name} there is {count} station. The nearest is {nearest}{distancePart}.',
    'destination.detail.comparison.intro.other':
      'Within {radius} m around {name} there are {count} stations. The nearest is {nearest}{distancePart}.',
    'destination.detail.comparison.distancePart': ', {distance} away',
    'destination.detail.comparison.bikes.none':
      'There is no bike data available to compare nearby stations.',
    'destination.detail.comparison.bikes.some':
      'The station with the most bikes available right now is {station} ({count}).',
    'destination.detail.comparison.bikes.zero':
      'None of the nearby stations has bikes available right now.',
    'destination.detail.comparison.anchors.none':
      'There is no free dock data available to compare nearby stations.',
    'destination.detail.comparison.anchors.some':
      'The station with the most free docks is {station} ({count}).',
    'destination.detail.comparison.anchors.zero':
      'None of the nearby stations has free docks right now.',
    'destination.detail.comparison.average':
      'The approximate average distance is {distance}.',
    'destination.detail.comparison.station':
      '{distance} away · {bikes} bikes · {anchors} free docks · {capacity} spaces',
    'destination.detail.bestTimes.title': 'Best time slots',
    'destination.detail.bestTimes.intro':
      "Based on the aggregated hourly profiles of the nearby stations. These are historical averages and do not guarantee today's availability.",
    'destination.detail.bestTimes.bikesTitle':
      'Hours with the most bikes on average',
    'destination.detail.bestTimes.anchorsTitle':
      'Hours with the most free docks on average',
    'destination.detail.bestTimes.bikesItem':
      '{hours} · {avg} bikes on average',
    'destination.detail.bestTimes.anchorsItem':
      '{hours} · {avg} free docks on average',
    'destination.detail.bestTimes.empty':
      'There are not yet enough aggregated hourly profiles for the stations near {name}. Once there are more samples, this section will show the best time slots.',
    'destination.detail.history.title': 'Historical summary',
    'destination.detail.history.intro.one':
      'Aggregates from {days} day with data{range} for the nearby stations.',
    'destination.detail.history.intro.other':
      'Aggregates from {days} days with data{range} for the nearby stations.',
    'destination.detail.history.range': ' ({start} – {end})',
    'destination.detail.history.demand': 'Average daily demand',
    'destination.detail.history.occupancy': 'Historical average occupancy',
    'destination.detail.history.days': 'Days with data',
    'destination.detail.history.samples': 'Samples',
    'destination.detail.history.empty':
      'There are not enough historical aggregates for the stations near {name}. We do not show historical figures until there is data.',
    'destination.detail.map.title': 'Map and location',
    'destination.detail.map.intro':
      'Open the area around {name} on OpenStreetMap or check network availability on the Biciradar map.',
    'destination.detail.map.open': 'View area on OpenStreetMap',
    'destination.detail.map.coordinates':
      'Approximate coordinates: {lat}, {lon}. {sourceNote}',
    'destination.detail.faq.title': 'Frequently asked questions about {name}',
    'destination.detail.other.title': 'Other destinations',

    'destination.action.planTrip': 'Plan a trip',
    'destination.index.search.label': 'Search destinations',
    'destination.index.search.placeholder': 'Name, alias, district or category',
    'destination.index.search.clear': 'Clear search',
    'destination.index.category.label': 'Filter by category',
    'destination.index.category.all': 'All',
    'destination.index.results.one': '{count} destination',
    'destination.index.results.other': '{count} destinations',
    'destination.index.filter.empty.title': 'No destination matches these filters',
    'destination.index.filter.empty.body':
      'Try another name, alias or category. You can reset the filters to see all published destinations.',
    'destination.index.filter.clear': 'Clear filters',
    'destination.index.card.plan': 'Plan a trip to {name}',
    'destination.detail.mode.label': 'Are you arriving or leaving?',
    'destination.detail.mode.arrive': 'Arrive',
    'destination.detail.mode.arriveHint': 'I need a free dock to leave the bike',
    'destination.detail.mode.depart': 'Leave',
    'destination.detail.mode.departHint': 'I need an available bike to pick up',
    'destination.detail.mode.priority.arrive': 'Current priority: free docks',
    'destination.detail.mode.priority.depart': 'Current priority: available bikes',
    'destination.detail.plan.title': 'Best option and alternatives',
    'destination.detail.plan.intro.arrive':
      'We prioritise free docks and distance. The best option is the nearest real station with a free dock right now; the other stations within the radius are real alternatives.',
    'destination.detail.plan.intro.depart':
      'We prioritise available bikes and distance. The best option is the nearest real station with a bike right now; the other stations within the radius are real alternatives.',
    'destination.detail.plan.bestLabel': 'Best option',
    'destination.detail.plan.bestReason.arrive':
      'The nearest option with free docks right now.',
    'destination.detail.plan.bestReason.depart':
      'The nearest option with available bikes right now.',
    'destination.detail.plan.bestUnavailable.arrive':
      'No nearby station has free docks right now; we show the nearest one as a reference.',
    'destination.detail.plan.bestUnavailable.depart':
      'No nearby station has bikes available right now; we show the nearest one as a reference.',
    'destination.detail.plan.alternativesTitle': 'Real alternatives',
    'destination.detail.plan.alternativesNote':
      'Real stations only within {radius} m; no options outside the search radius are suggested.',
    'destination.detail.plan.alternativesNone':
      'There are no more stations within the search radius.',
    'destination.detail.plan.stationLink': 'View {name} sheet',
    'destination.detail.plan.stationMap': 'View {name} on OpenStreetMap',
    'destination.detail.plan.risk.title': 'Historical risk at this hour ({hours})',
    'destination.detail.plan.risk.arrive':
      'Risk of no free docks: {level} ({percent})',
    'destination.detail.plan.risk.depart': 'Risk of no bikes: {level} ({percent})',
    'destination.detail.plan.risk.level.low': 'low',
    'destination.detail.plan.risk.level.medium': 'medium',
    'destination.detail.plan.risk.level.high': 'high',
    'destination.detail.plan.risk.noData':
      'Not enough hourly data for this hour',
    'destination.detail.plan.risk.disclaimer':
      'Estimate from 30-day aggregated hourly profiles; it does not guarantee exact availability on arrival.',
    'destination.detail.plan.planLink': 'Plan a trip to {name}',
    'destination.detail.plan.map.title': 'Local map: destination and best option',
    'destination.detail.plan.map.intro':
      'Approximate, not-to-scale sketch with the real coordinates of the destination and the plan stations. The star marks the best option for the selected mode.',
    'destination.detail.plan.map.loading': 'Loading local map…',
    'destination.detail.plan.map.destinationPoint': 'Destination: {name}',
    'destination.detail.plan.map.selected.arrive': 'Best option for arriving: {name}',
    'destination.detail.plan.map.selected.depart': 'Best option for leaving: {name}',
    'destination.detail.plan.map.legend':
      '★ Selected best option · numbers = destination and real alternative stations · approximate distances from the best option.',
    'destination.detail.bestTimes.priority.arrive':
      'We show hours with the most free docks first because you chose to arrive.',
    'destination.detail.bestTimes.priority.depart':
      'We show hours with the most bikes first because you chose to leave.',

    'destination.faq.nearby.question': 'What Bizi stations are near {name}?',
    'destination.faq.nearby.unavailable':
      'There is no station network data available right now, so we cannot confirm which Bizi stations are near {name}.',
    'destination.faq.nearby.stale':
      'Station data is not up to date{staleDate}, so we cannot confirm which Bizi stations are near {name} right now.',
    'destination.faq.nearby.none':
      'There are currently no Bizi stations recorded within the {radius} m search radius around {name}. You can check the full network on the Biciradar map.',
    'destination.faq.nearby.one':
      'There is {count} Bizi station within {radius} m. The nearest is {stationName}, {distance} away (approximate straight-line geographic distance).',
    'destination.faq.nearby.other':
      'There are {count} Bizi stations within {radius} m. The nearest is {stationName}, {distance} away (approximate straight-line geographic distance).',
    'destination.faq.availability.question':
      'Are there bikes and free docks near {name}?',
    'destination.faq.availability.unavailable':
      'There is no availability data available right now for the stations near {name}.',
    'destination.faq.availability.stale':
      'Availability data near {name} is out of date{staleDate}; we do not show bike or dock figures so they are not presented as current.',
    'destination.faq.availability.none':
      'There are no nearby stations with availability data to add up for {name}.',
    'destination.faq.availability.noData':
      'There is no availability data for the stations near {name}.',
    'destination.faq.availability.total':
      'According to the latest data available for the nearby stations, there are {bikes} bikes and {anchors} free docks in total. Check each station page before you leave.',
    'destination.faq.bestTimes.question': 'When is the best time to ride Bizi to {name}?',
    'destination.faq.bestTimes.ok':
      'According to the aggregated hourly profiles, the hours with the most bikes on average are {bikesHours}; those that usually have the most free docks are {anchorHours}.',
    'destination.faq.bestTimes.empty':
      'There are not yet enough aggregated hourly profiles for the stations near {name}.',
    'destination.faq.alternative.question':
      'What alternative is there if the station nearest {name} is empty or full?',
    'destination.faq.alternative.unavailable':
      'There is not enough data right now to suggest alternatives near {name}.',
    'destination.faq.alternative.stale':
      'Station data is not up to date{staleDate}; we cannot suggest reliable alternatives near {name}.',
    'destination.faq.alternative.list':
      'If the nearest station is not available, you can try {alternatives}. Distances are approximate straight-line distances.',
    'destination.faq.alternative.item': '{name} ({distance} away)',
    'destination.faq.alternative.none':
      'No other Bizi station is recorded within the {radius} m search radius around {name}.',
    'destination.faq.staleDate': ' (last data: {date})',
  },
});

export type DestinationMessageKey = keyof typeof destinationMessages.es;
export type DestinationMessageParams = Record<string, string | number>;
export type DestinationTranslator = (
  key: DestinationMessageKey,
  params?: DestinationMessageParams,
) => string;

const CATALOGS: Record<Locale, Partial<Record<DestinationMessageKey, string>>> = {
  es: destinationMessages.es,
  en: destinationMessages.en,
};

function interpolate(template: string, params?: DestinationMessageParams): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

function defaultDestinationParams(): DestinationMessageParams {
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

/** Translates a destinations key; missing English entries fall back to Spanish. */
export function translateDestination(
  locale: Locale,
  key: DestinationMessageKey,
  params?: DestinationMessageParams,
): string {
  const template = CATALOGS[locale][key] ?? destinationMessages.es[key];
  return interpolate(template, { ...defaultDestinationParams(), ...params });
}

export function createDestinationTranslator(
  locale: Locale = DEFAULT_LOCALE,
): DestinationTranslator {
  return (key, params) => translateDestination(locale, key, params);
}

const INTL_LOCALE: Record<Locale, string> = { es: 'es-ES', en: 'en-US' };

/**
 * Date labels for destinations. Spanish delegates to the shared formatters so
 * its output is byte-identical; English formats with `en-US`.
 */
export function formatDestinationDateLabel(
  value: string | Date,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (locale === 'es') {
    return formatDateLabel(value);
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return translateDestination(locale, 'destination.format.noData');
  }
  return date.toLocaleDateString(INTL_LOCALE[locale], {
    timeZone: getInstanceConfig().timezone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDestinationDateTimeLabel(
  value: string | Date,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (locale === 'es') {
    return formatDateTimeLabel(value);
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return translateDestination(locale, 'destination.format.noData');
  }
  return date.toLocaleString(INTL_LOCALE[locale], {
    timeZone: getInstanceConfig().timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
