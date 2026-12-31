import { defineArea } from './define';

/**
 * Station sheet page body and head (`src/app/estadisticas/estaciones/$stationId.tsx`).
 * Also holds the copy of the sheet children: prediction card, district
 * comparison, best time, citizen status labels, favorite/share buttons and the
 * generic data-state notice.
 */
export const stationMessages = defineArea({
  es: {
    'station.seo.title': '{name} | Estación {system} {city} | {brand}',
    'station.seo.description':
      'Consulta bicis, huecos, ocupación y patrones de uso de {name}, estación de {system} en {city}.',
    'station.ld.name': '{name} | {brand}',
    'station.ld.description':
      'Ficha pública de {name} con disponibilidad actual y patrones de uso.',
    'station.breadcrumb.home': 'Inicio',
    'station.breadcrumb.stats': 'Estadísticas',
    'station.breadcrumb.stations': 'Estaciones',
    'station.error.eyebrow': 'Estación no disponible',
    'station.error.title': 'No se pudo cargar esta estación',
    'station.error.body':
      'Intenta de nuevo en unos minutos o vuelve al listado público de estaciones.',
    'station.error.viewStations': 'Ver estaciones',
    'station.error.viewStatus': 'Ver estado',
    'station.notFound.eyebrow': 'Estación no encontrada',
    'station.notFound.title': 'No encontramos la estación {id}',
    'station.notFound.body':
      'No existe ninguna ficha pública para esta estación. Puede que el identificador no sea válido o que no pertenezca a la red.',
    'station.notFound.viewAll': 'Ver todas las estaciones',
    'station.occupancy.nearAverage': 'muy cerca de la media de la ciudad',
    'station.occupancy.aboveAverage': 'por encima de la media de {city}',
    'station.occupancy.belowAverage': 'por debajo de la media de {city}',
    'station.dayType.weekday': 'Entre semana',
    'station.dayType.weekend': 'Fin de semana',
    'station.dayType.unknown': 'Día desconocido',
    'station.action.empty': '{name} está vacía ahora. No encontrarás bicis disponibles.',
    'station.action.full': '{name} está llena ahora. No podrás dejar bicicleta.',
    'station.action.good':
      '{name} tiene {bikes} bicis y {anchors} huecos libres. Buena opción ahora.',
    'station.action.default': '{name} tiene {bikes} bicis y {anchors} huecos libres.',
    'station.faq.easyBike.question': '¿Cuándo suele ser más fácil encontrar bici?',
    'station.faq.easyBike.answer':
      '{dayType} sobre {hours}, con una ocupación media del {percent}.',
    'station.faq.easyBike.none':
      'Todavía no hay un patrón histórico suficientemente estable para responderlo con precisión.',
    'station.faq.easyDock.question': '¿Cuándo suele haber más huecos para devolver?',
    'station.faq.easyDock.answer':
      '{dayType} sobre {hours}, cuando la ocupación media baja a {percent}.',
    'station.faq.easyDock.none':
      'La serie disponible todavía no permite marcar una franja clara con más anclajes libres.',
    'station.faq.average.question': '¿Está por encima o por debajo de la media de {city}?',
    'station.faq.average.answer':
      'La ocupación actual está {delta}: {current} frente a {average} en la ciudad.',
    'station.hero.eyebrow': 'Ficha pública de estación',
    'station.hero.intro':
      'Consulta si esta estación tiene bicis o huecos ahora, cómo suele comportarse y qué alternativas tienes cerca.',
    'station.hero.openMap': 'Ver en mapa avanzado',
    'station.hero.viewDistrict': 'Ver barrio',
    'station.share.text': 'Disponibilidad de {name} en {system} {city}',
    'station.stat.bikes': 'Bicis disponibles',
    'station.stat.anchors': 'Huecos libres',
    'station.stat.capacity': 'Capacidad',
    'station.stat.occupancy': 'Ocupación',
    'station.current.heading': 'Estado actual',
    'station.current.updated': 'Última observación: {time}',
    'station.current.updatedUnknown': 'Hora de observación no disponible',
    'station.current.progressLabel': 'Ocupación de la estación: {percent}',
    'station.hero.stationNumber': 'Nº {number}',
    'station.action.directions': 'Cómo llegar',
    'station.action.compare': 'Comparar',
    'station.map.title': 'Mapa local',
    'station.map.intro':
      'Posición relativa de esta estación y sus alternativas cercanas. Esquema sin escala.',
    'station.map.aria':
      'Mapa local de {name} con {count} alternativas cercanas',
    'station.map.stationLabel': 'Estación seleccionada',
    'station.map.noCoords':
      'No hay coordenadas disponibles para dibujar el mapa local.',
    'station.map.openOsm': 'Ver en OpenStreetMap',
    'station.related.distance': 'a {distance} en línea recta',
    'station.related.emptyTitle': 'Sin alternativas cercanas',
    'station.related.emptyBody':
      'No hay otras estaciones con coordenadas disponibles para mostrar alternativas.',
    'station.related.emptyStationHint':
      'Esta estación está vacía ahora. Estas alternativas muestran su disponibilidad actual.',
    'station.related.fullStationHint':
      'Esta estación está llena ahora. Estas alternativas muestran su disponibilidad actual.',
    'station.district.title': 'Barrio',
    'station.district.body':
      'Esta estación forma parte de {district}. Consulta el contexto del barrio y su comparación con la ciudad.',
    'station.district.none':
      'Esta estación no tiene un barrio asignado en el catálogo actual.',
    'station.reliability.heading': 'Fiabilidad',
    'station.reliability.subject': 'la fiabilidad de esta estación',
    'station.reliability.period': 'Periodo: {period}',
    'station.reliability.emptyTitle': 'Sin datos de fiabilidad',
    'station.reliability.emptyDescription':
      'Todavía no hay histórico de disponibilidad suficiente para esta estación.',
    'station.reliability.noData': 'Sin datos',
    'station.reliability.partialDescription':
      'Solo hay parte de los indicadores de disponibilidad para esta estación.',
    'station.reliability.hours': '{hours} h observadas',
    'station.reliability.note':
      'Calculado con el histórico de disponibilidad de la estación en la ventana indicada. No es una predicción.',
    'station.discoveries.title': 'Descubrimientos relacionados',
    'station.loading.text': 'Preparando datos de la estación...',
    'station.alert.empty': '⚠️ Esta estación está vacía ahora. No encontrarás bicis disponibles.',
    'station.alert.full': '⚠️ Esta estación está llena ahora. No podrás dejar bicicleta.',
    'station.alert.good': '✅ Buena opción: {bikes} bicis y {anchors} huecos libres.',
    'station.summary.title': 'En resumen',
    'station.summary.body':
      'Su ocupación actual está {delta}. Esta ficha te da una lectura rápida; abre el mapa si quieres ver alertas, rutas y más detalle.',
    'station.slots.title': 'Cuándo suele ser más fácil usarla',
    'station.slots.easyBike': 'Suele ser más fácil encontrar bici',
    'station.slots.easyDock': 'Suele ser más fácil devolverla',
    'station.related.title': 'Alternativas cercanas',
    'station.related.intro': 'Si esta estación no te sirve, estas son opciones cercanas:',
    'station.related.availability': '{bikes} bicis · {anchors} huecos',
    'station.destinations.title': 'Destinos cercanos',
    'station.destinations.intro':
      'Lugares de la ciudad a los que puedes acercarte desde esta estación:',
    'station.destinations.distance': 'a {distance} aproximados en línea recta',
    'station.prediction.heading': 'Qué podría pasar después',
    'station.prediction.badge': 'Estimación',
    'station.prediction.subject': 'la predicción de esta estación',
    'station.prediction.disclaimer':
      'Estimación basada en el comportamiento histórico de esta estación a esa hora. No es un dato observado ni una garantía.',
    'station.prediction.insufficientTitle': 'Aún no hay histórico suficiente para estimar',
    'station.prediction.insufficientDescription':
      'Esta estación no tiene todavía suficientes observaciones para esa franja horaria, así que no mostramos una cifra.',
    'station.prediction.lowConfidenceTitle': 'Estimación poco fiable',
    'station.prediction.lowConfidenceDescription':
      'Hay pocas observaciones históricas de esta franja; tómalo solo como orientación.',
    'station.prediction.accuracyUnmeasuredTitle': 'Precisión aún no medida',
    'station.prediction.accuracyUnmeasuredDescription':
      'Todavía no hay histórico suficiente para comprobar cuánto acierta esta predicción en esta estación.',
    'station.prediction.anchors': 'Huecos libres previstos: {anchors}',
    'station.prediction.adviceFillsSoon':
      'Puede llenarse pronto. Busca una alternativa si necesitas dejar bici.',
    'station.prediction.adviceEmptiesSoon':
      'Puede quedarse vacía pronto. Busca una alternativa si necesitas coger bici.',
    'station.prediction.adviceStable': 'Se espera que siga disponible la próxima hora.',
    'station.prediction.confidence.baja': 'confianza baja',
    'station.prediction.confidence.media': 'confianza media',
    'station.prediction.confidence.alta': 'confianza alta',
    'station.prediction.noun.one': 'bici',
    'station.prediction.noun.other': 'bicis',
    'station.prediction.range': ' (entre {low} y {high})',
    'station.prediction.sentence':
      'A las {time} habrá probablemente {bikes} {noun}{range}, {confidence}.',
    'station.prediction.accuracy':
      'A {minutes} min acierta ±1 bici el {percent} % de las veces (medido en su histórico reciente).',
    'station.insights.district.heading': 'Frente a tu barrio',
    'station.insights.district.subject': 'la comparación con el barrio',
    'station.insights.district.emptyTitle': 'Sin comparación con el barrio',
    'station.insights.district.emptyDescription':
      'No hay estaciones suficientes con histórico en este barrio para comparar. Lo mostraremos cuando haya datos.',
    'station.insights.district.note':
      'Medias de las demás estaciones del barrio sobre la ventana de histórico disponible. Es una comparación orientativa.',
    'station.insights.district.metric.occupancy': 'Ocupación ahora',
    'station.insights.district.metric.emptyShare': 'Tiempo sin bicis',
    'station.insights.district.metric.fullShare': 'Tiempo sin huecos',
    'station.insights.district.metric.movement': 'Índice de actividad ({units})',
    'station.insights.district.verdict.above': 'Por encima',
    'station.insights.district.verdict.similar': 'Similar',
    'station.insights.district.verdict.below': 'Por debajo',
    'station.insights.district.peers.one': 'Media de {count} estación de {district}',
    'station.insights.district.peers.other': 'Media de {count} estaciones de {district}',
    'station.insights.district.thisStation': 'Esta estación:',
    'station.insights.district.district': 'Barrio:',
    'station.insights.bestTime.heading': 'Mejor hora para ir',
    'station.insights.bestTime.subject': 'las mejores horas para ir',
    'station.insights.bestTime.emptyTitle': 'Aún no hay horas recomendables',
    'station.insights.bestTime.emptyDescription':
      'El histórico por hora de esta estación todavía no es suficiente para sugerir franjas. Lo mostraremos cuando haya más datos.',
    'station.insights.bestTime.note':
      'Estimación a partir de medias históricas por hora; el día concreto puede ser distinto. Comprueba el estado actual antes de salir.',
    'station.insights.bestTime.noBikes': 'Suele estar sin bicis',
    'station.insights.bestTime.noAnchors': 'Suele estar sin huecos',
    'station.insights.bestTime.better': 'Suele haber bicis y huecos',
    'station.insights.bestTime.noIssues': 'Sin franjas problemáticas en el histórico',
    'station.insights.bestTime.noBetter': 'Sin franjas claramente mejores en el histórico',
    'station.insights.bestTime.dayEmpty': 'Sin datos suficientes para este tipo de día.',
    'status.citizen.balanced.label': 'Equilibrio',
    'status.citizen.balanced.description': '3 o más bicis y 3 o más huecos',
    'status.citizen.low.label': 'Poca disponibilidad',
    'status.citizen.low.description': 'menos de 3 bicis o menos de 3 huecos',
    'status.citizen.depleted.label': 'Agotada',
    'status.citizen.depleted.description': 'sin bicis o sin huecos',
    'status.citizen.noData.label': 'Sin datos',
    'status.citizen.noData.description': 'estación sin capacidad declarada',
    'status.citizen.detail.noBikes': 'Sin bicis',
    'status.citizen.detail.noAnchors': 'Sin huecos',
    'status.citizen.detail.fewBikes': 'Pocas bicis',
    'status.citizen.detail.fewAnchors': 'Pocos huecos',
    'favorite.add': 'Guardar en mis estaciones',
    'favorite.remove': 'Quitar de mis estaciones',
    'favorite.labeledOn': '★ Favorita',
    'favorite.labeledOff': '☆ Marcar favorita',
    'share.button': 'Compartir',
    'share.whatsapp': 'Compartir por WhatsApp',
    'share.copyLink': 'Copiar enlace',
    'share.copied': 'Enlace copiado',
    'dataState.defaultSubject': 'los datos',
    'dataState.viewDetail': 'Ver detalle',
    'dataState.loading.label': 'Cargando',
    'dataState.loading.title': 'Estamos cargando los datos',
    'dataState.loading.description': 'Estamos preparando {subject}.',
    'dataState.empty.label': 'Sin datos',
    'dataState.empty.title': 'No hay datos para mostrar',
    'dataState.empty.description': 'No hay datos disponibles para {subject} ahora mismo.',
    'dataState.no_coverage.label': 'Sin cobertura',
    'dataState.no_coverage.title': 'Aún no hay cobertura suficiente',
    'dataState.no_coverage.description':
      'Todavía no hay histórico suficiente para mostrar {subject} con confianza.',
    'dataState.insufficient.label': 'Insuficiente',
    'dataState.insufficient.title': 'Cobertura insuficiente',
    'dataState.insufficient.description':
      'Hay algunas muestras para {subject}, pero no alcanzan los umbrales mínimos. Los días sin muestras no cuentan como cero.',
    'dataState.partial.label': 'Datos parciales',
    'dataState.partial.title': 'La cobertura es parcial',
    'dataState.partial.description':
      'Hay datos para {subject}, pero la ventana disponible todavía no esta completa.',
    'dataState.provisional.label': 'Provisional',
    'dataState.provisional.title': 'Datos provisionales',
    'dataState.provisional.description':
      'Los datos de {subject} corresponden a un periodo en curso o a una muestra que aún puede cambiar; no se tratan como resultado final.',
    'dataState.stale.label': 'Datos antiguos',
    'dataState.stale.title': 'Los datos no estan frescos',
    'dataState.stale.description':
      'Los datos disponibles para {subject} pueden estar desactualizados. Revisa la hora de la última muestra antes de usarlos.',
    'dataState.error.label': 'Error',
    'dataState.error.title': 'No hemos podido cargar los datos',
    'dataState.error.description':
      'No se han podido cargar {subject} ahora mismo. Intentalo de nuevo o revisa el estado del sistema.',
    'dataState.ok.label': 'Completo',
    'dataState.ok.title': 'Datos listos para consultar',
    'dataState.ok.description': '{subject} estan disponibles y son consistentes.',
  },
  en: {
    'station.seo.title': '{name} | {system} {city} station | {brand}',
    'station.seo.description':
      'Check bikes, free docks, occupancy and usage patterns of {name}, a {system} station in {city}.',
    'station.ld.name': '{name} | {brand}',
    'station.ld.description':
      'Public sheet for {name} with current availability and usage patterns.',
    'station.breadcrumb.home': 'Home',
    'station.breadcrumb.stats': 'Statistics',
    'station.breadcrumb.stations': 'Stations',
    'station.error.eyebrow': 'Station unavailable',
    'station.error.title': 'This station could not be loaded',
    'station.error.body': 'Try again in a few minutes or go back to the public list of stations.',
    'station.error.viewStations': 'View stations',
    'station.error.viewStatus': 'View status',
    'station.notFound.eyebrow': 'Station not found',
    'station.notFound.title': 'We could not find station {id}',
    'station.notFound.body':
      'There is no public sheet for this station. The identifier may be invalid or the station may not belong to the network.',
    'station.notFound.viewAll': 'View all stations',
    'station.occupancy.nearAverage': 'very close to the city average',
    'station.occupancy.aboveAverage': 'above the {city} average',
    'station.occupancy.belowAverage': 'below the {city} average',
    'station.dayType.weekday': 'Weekdays',
    'station.dayType.weekend': 'Weekends',
    'station.dayType.unknown': 'Unknown day',
    'station.action.empty': '{name} is empty right now. You will not find any bikes.',
    'station.action.full': '{name} is full right now. You will not be able to return a bike.',
    'station.action.good':
      '{name} has {bikes} bikes and {anchors} free docks. A good option right now.',
    'station.action.default': '{name} has {bikes} bikes and {anchors} free docks.',
    'station.faq.easyBike.question': 'When is it usually easiest to find a bike?',
    'station.faq.easyBike.answer': '{dayType} around {hours}, with an average occupancy of {percent}.',
    'station.faq.easyBike.none':
      'There is not yet a stable enough historical pattern to answer this precisely.',
    'station.faq.easyDock.question': 'When are there usually more free docks to return a bike?',
    'station.faq.easyDock.answer':
      '{dayType} around {hours}, when average occupancy drops to {percent}.',
    'station.faq.easyDock.none':
      'The available series does not yet allow marking a clear window with more free docks.',
    'station.faq.average.question': 'Is it above or below the {city} average?',
    'station.faq.average.answer':
      'Current occupancy is {delta}: {current} compared with {average} across the city.',
    'station.hero.eyebrow': 'Public station sheet',
    'station.hero.intro':
      'Check whether this station has bikes or free docks now, how it usually behaves and what alternatives are nearby.',
    'station.hero.openMap': 'View on the advanced map',
    'station.hero.viewDistrict': 'View district',
    'station.share.text': 'Availability of {name} at {system} {city}',
    'station.stat.bikes': 'Available bikes',
    'station.stat.anchors': 'Free docks',
    'station.stat.capacity': 'Capacity',
    'station.stat.occupancy': 'Occupancy',
    'station.current.heading': 'Current status',
    'station.current.updated': 'Last observation: {time}',
    'station.current.updatedUnknown': 'Observation time unavailable',
    'station.current.progressLabel': 'Station occupancy: {percent}',
    'station.hero.stationNumber': 'No. {number}',
    'station.action.directions': 'Directions',
    'station.action.compare': 'Compare',
    'station.map.title': 'Local map',
    'station.map.intro':
      'Relative position of this station and its nearby alternatives. Not to scale.',
    'station.map.aria':
      'Local map of {name} with {count} nearby alternatives',
    'station.map.stationLabel': 'Selected station',
    'station.map.noCoords':
      'There are no coordinates available to draw the local map.',
    'station.map.openOsm': 'View on OpenStreetMap',
    'station.related.distance': 'about {distance} as the crow flies',
    'station.related.emptyTitle': 'No nearby alternatives',
    'station.related.emptyBody':
      'There are no other stations with coordinates available to show alternatives.',
    'station.related.emptyStationHint':
      'This station is empty right now. These alternatives show their current availability.',
    'station.related.fullStationHint':
      'This station is full right now. These alternatives show their current availability.',
    'station.district.title': 'District',
    'station.district.body':
      'This station belongs to {district}. Check the district context and how it compares with the city.',
    'station.district.none':
      'This station has no district assigned in the current catalogue.',
    'station.reliability.heading': 'Reliability',
    'station.reliability.subject': 'this station\'s reliability',
    'station.reliability.period': 'Period: {period}',
    'station.reliability.emptyTitle': 'No reliability data',
    'station.reliability.emptyDescription':
      'There is not enough availability history for this station yet.',
    'station.reliability.noData': 'No data',
    'station.reliability.partialDescription':
      'Only part of the availability indicators are available for this station.',
    'station.reliability.hours': '{hours} observed hours',
    'station.reliability.note':
      'Calculated from the station\'s historical availability over the stated window. It is not a forecast.',
    'station.discoveries.title': 'Related discoveries',
    'station.loading.text': 'Preparing station data...',
    'station.alert.empty': '⚠️ This station is empty right now. You will not find any bikes.',
    'station.alert.full': '⚠️ This station is full right now. You will not be able to return a bike.',
    'station.alert.good': '✅ Good option: {bikes} bikes and {anchors} free docks.',
    'station.summary.title': 'Summary',
    'station.summary.body':
      'Its current occupancy is {delta}. This sheet gives you a quick read; open the map for alerts, routes and more detail.',
    'station.slots.title': 'When it is usually easiest to use',
    'station.slots.easyBike': 'Usually easier to find a bike',
    'station.slots.easyDock': 'Usually easier to return one',
    'station.related.title': 'Nearby alternatives',
    'station.related.intro': 'If this station does not work for you, here are some nearby options:',
    'station.related.availability': '{bikes} bikes · {anchors} docks',
    'station.destinations.title': 'Nearby destinations',
    'station.destinations.intro':
      'Places in the city you can reach from this station:',
    'station.destinations.distance': 'about {distance} as the crow flies',
    'station.prediction.heading': 'What could happen next',
    'station.prediction.badge': 'Estimate',
    'station.prediction.subject': 'the prediction for this station',
    'station.prediction.disclaimer':
      "Estimate based on this station's historical behaviour at that time of day. It is not observed data nor a guarantee.",
    'station.prediction.insufficientTitle': 'Not enough history yet to estimate',
    'station.prediction.insufficientDescription':
      'This station does not have enough observations for that time slot yet, so we do not show a figure.',
    'station.prediction.lowConfidenceTitle': 'Low-reliability estimate',
    'station.prediction.lowConfidenceDescription':
      'There are few historical observations for this time slot; take it as guidance only.',
    'station.prediction.accuracyUnmeasuredTitle': 'Accuracy not measured yet',
    'station.prediction.accuracyUnmeasuredDescription':
      'There is not enough history yet to check how accurate this prediction is for this station.',
    'station.prediction.anchors': 'Predicted free docks: {anchors}',
    'station.prediction.adviceFillsSoon':
      'It may fill up soon. Look for an alternative if you need to return a bike.',
    'station.prediction.adviceEmptiesSoon':
      'It may run out of bikes soon. Look for an alternative if you need to pick one up.',
    'station.prediction.adviceStable': 'It is expected to stay available over the next hour.',
    'station.prediction.confidence.baja': 'low confidence',
    'station.prediction.confidence.media': 'medium confidence',
    'station.prediction.confidence.alta': 'high confidence',
    'station.prediction.noun.one': 'bike',
    'station.prediction.noun.other': 'bikes',
    'station.prediction.range': ' (between {low} and {high})',
    'station.prediction.sentence':
      'At {time} there will probably be {bikes} {noun}{range}, {confidence}.',
    'station.prediction.accuracy':
      'At {minutes} min it is within ±1 bike {percent}% of the time (measured on its recent history).',
    'station.insights.district.heading': 'Compared with your district',
    'station.insights.district.subject': 'the comparison with the district',
    'station.insights.district.emptyTitle': 'No district comparison',
    'station.insights.district.emptyDescription':
      'There are not enough stations with history in this district to compare. We will show it once there is data.',
    'station.insights.district.note':
      'Averages of the other stations in the district over the available history window. It is an indicative comparison.',
    'station.insights.district.metric.occupancy': 'Occupancy now',
    'station.insights.district.metric.emptyShare': 'Time without bikes',
    'station.insights.district.metric.fullShare': 'Time without free docks',
    'station.insights.district.metric.movement': 'Activity index ({units})',
    'station.insights.district.verdict.above': 'Above',
    'station.insights.district.verdict.similar': 'Similar',
    'station.insights.district.verdict.below': 'Below',
    'station.insights.district.peers.one': 'Average of {count} station in {district}',
    'station.insights.district.peers.other': 'Average of {count} stations in {district}',
    'station.insights.district.thisStation': 'This station:',
    'station.insights.district.district': 'District:',
    'station.insights.bestTime.heading': 'Best time to go',
    'station.insights.bestTime.subject': 'the best times to go',
    'station.insights.bestTime.emptyTitle': 'No recommended times yet',
    'station.insights.bestTime.emptyDescription':
      "This station's hourly history is not yet enough to suggest time windows. We will show them once there is more data.",
    'station.insights.bestTime.note':
      'Estimate based on historical hourly averages; the actual day may differ. Check the current status before you leave.',
    'station.insights.bestTime.noBikes': 'Usually without bikes',
    'station.insights.bestTime.noAnchors': 'Usually without free docks',
    'station.insights.bestTime.better': 'Usually has bikes and free docks',
    'station.insights.bestTime.noIssues': 'No problematic windows in the history',
    'station.insights.bestTime.noBetter': 'No clearly better windows in the history',
    'station.insights.bestTime.dayEmpty': 'Not enough data for this type of day.',
    'status.citizen.balanced.label': 'Balanced',
    'status.citizen.balanced.description': '3 or more bikes and 3 or more free docks',
    'status.citizen.low.label': 'Low availability',
    'status.citizen.low.description': 'fewer than 3 bikes or fewer than 3 free docks',
    'status.citizen.depleted.label': 'Depleted',
    'status.citizen.depleted.description': 'no bikes or no free docks',
    'status.citizen.noData.label': 'No data',
    'status.citizen.noData.description': 'station without declared capacity',
    'status.citizen.detail.noBikes': 'No bikes',
    'status.citizen.detail.noAnchors': 'No free docks',
    'status.citizen.detail.fewBikes': 'Few bikes',
    'status.citizen.detail.fewAnchors': 'Few free docks',
    'favorite.add': 'Save to my stations',
    'favorite.remove': 'Remove from my stations',
    'favorite.labeledOn': '★ Favorite',
    'favorite.labeledOff': '☆ Mark as favorite',
    'share.button': 'Share',
    'share.whatsapp': 'Share on WhatsApp',
    'share.copyLink': 'Copy link',
    'share.copied': 'Link copied',
    'dataState.defaultSubject': 'the data',
    'dataState.viewDetail': 'View details',
    'dataState.loading.label': 'Loading',
    'dataState.loading.title': 'We are loading the data',
    'dataState.loading.description': 'We are preparing {subject}.',
    'dataState.empty.label': 'No data',
    'dataState.empty.title': 'There is no data to show',
    'dataState.empty.description': 'There is no data available for {subject} right now.',
    'dataState.no_coverage.label': 'No coverage',
    'dataState.no_coverage.title': 'There is not enough coverage yet',
    'dataState.no_coverage.description':
      'There is not enough history yet to show {subject} with confidence.',
    'dataState.insufficient.label': 'Insufficient',
    'dataState.insufficient.title': 'Insufficient coverage',
    'dataState.insufficient.description':
      'Some samples exist for {subject}, but they do not meet the minimum thresholds. Days without samples are not counted as zero.',
    'dataState.partial.label': 'Partial data',
    'dataState.partial.title': 'Coverage is partial',
    'dataState.partial.description':
      'There is data for {subject}, but the available window is not complete yet.',
    'dataState.provisional.label': 'Provisional',
    'dataState.provisional.title': 'Provisional data',
    'dataState.provisional.description':
      'The data for {subject} covers a period in progress or a sample that may still change; it is not treated as a final result.',
    'dataState.stale.label': 'Outdated data',
    'dataState.stale.title': 'The data is not fresh',
    'dataState.stale.description':
      'The data available for {subject} may be out of date. Check the time of the latest sample before using it.',
    'dataState.error.label': 'Error',
    'dataState.error.title': 'We could not load the data',
    'dataState.error.description':
      'Could not load {subject} right now. Try again or check the system status.',
    'dataState.ok.label': 'Complete',
    'dataState.ok.title': 'Data ready to explore',
    'dataState.ok.description': '{subject} is available and consistent.',
  },
});
