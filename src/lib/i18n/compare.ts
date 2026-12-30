import { getInstanceConfig } from '@/lib/instance-config';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { defineArea } from '@/lib/i18n/messages/define';

/**
 * Interactive comparator dictionary (`src/app/comparar.tsx`,
 * `src/app/comparar/_components/**`, `src/lib/comparison-hub-builders.ts` and
 * the localized verdict). Spanish preserves the existing copy verbatim;
 * missing English entries fall back to Spanish.
 */
export const compareMessages = defineArea({
  es: {
    'compare.breadcrumb.home': 'Inicio',
    'compare.breadcrumb.compare': 'Comparar',

    'compare.seo.title': 'Comparar estaciones y barrios de {system} {city}',
    'compare.seo.socialTitle': 'Comparador de {system} {city} | {brand}',
    'compare.seo.description':
      'Compara estaciones, barrios, meses y horarios para entender cómo cambia la disponibilidad y la actividad de {system} {city}.',

    'compare.error.eyebrow': 'Comparador no disponible',
    'compare.error.title': 'No se pudo cargar el comparador',
    'compare.error.body':
      'Vuelve a intentarlo en unos minutos o revisa el estado general de cobertura.',
    'compare.error.status': 'Ver estado',
    'compare.error.explore': 'Ir a explorar',

    'compare.page.viewMap': 'Ver más detalle en el mapa',
    'compare.page.exploreTools': 'Explorar otras herramientas',

    'compare.dataState.subject': 'las comparativas del hub',
    'compare.dataState.description':
      'El comparador usa los mismos datos que el mapa, los informes y la API. Si falta parte del histórico o los datos son antiguos, alguna comparación puede estar incompleta.',
    'compare.dataState.action': 'Revisar estado',

    'compare.ld.name': 'Comparador {city}',
    'compare.ld.description':
      'Comparativas activas entre estaciones, barrios, periodos y cambios del sistema.',

    'compare.hub.section.eyebrow': 'Más comparativas automáticas',
    'compare.hub.section.title': 'Lecturas que ya vienen calculadas',
    'compare.hub.section.body':
      'Si quieres ir más allá de tu selección, estas tarjetas resumen los cambios más relevantes de la red.',

    'compare.common.noData': 'Sin datos',
    'compare.common.noComparison': 'Sin referencia comparable',
    'compare.common.noDate': 'sin fecha',
    'compare.common.unavailableSummary':
      'Todavía no hay suficiente dato agregado para esta comparativa.',
    'compare.common.unavailableMetricA': 'Sin muestra suficiente',
    'compare.common.unavailableMetricB': 'Sin referencia previa',
    'compare.common.unavailableDelta': 'Pendiente de cobertura',

    'compare.panel.eyebrow': 'Comparador interactivo',
    'compare.panel.emptyTitle': 'Elige dos lados y compáralos manualmente',
    'compare.panel.emptyNoDimensions':
      'El comparador libre ya está preparado, pero esta instalación todavía no tiene suficiente cobertura para poblar selectores manuales en esta vista.',
    'compare.panel.emptyNoOptions':
      'No hay suficientes datos agregados para completar esta comparación todavía.',
    'compare.panel.title': 'Elige dos lados y compáralos',
    'compare.panel.intro':
      'Sin registro: compara estaciones, barrios o periodos y lee la conclusión en lenguaje claro. Tus estaciones guardadas se quedan en este dispositivo.',
    'compare.panel.chipDimensions': '{count} dimensiones comparables',
    'compare.panel.chipOptions': '{count} opciones en {dimension}',
    'compare.panel.more': 'Más comparativas',
    'compare.panel.scope': 'Ámbito',
    'compare.panel.tabStations': '2 Estaciones',
    'compare.panel.tabDistricts': '2 Barrios',
    'compare.panel.tabPeriods': '2 Periodos',
    'compare.panel.sideLeft': 'Lado A',
    'compare.panel.sideRight': 'Lado B',
    'compare.panel.selectEntityAria': '{side}: seleccionar entidad',
    'compare.panel.searchStation': 'Buscar estación por nombre o ID',
    'compare.panel.searchDistrict': 'Buscar barrio',
    'compare.panel.favoriteRemove': 'Quitar de guardadas',
    'compare.panel.favoriteAdd': 'Guardar estación',
    'compare.panel.favoriteTitleRemove': 'Quitar de guardadas',
    'compare.panel.favoriteTitleAdd': 'Guardar en este dispositivo',
    'compare.panel.openEntity': 'Abrir {name}',
    'compare.panel.presetsTitle': 'Comparaciones rápidas',
    'compare.panel.presetsDisabledFavorites':
      'Guarda al menos dos estaciones con la estrella para compararlas aquí.',
    'compare.panel.noteOneFavorite':
      'Solo hay una estación guardada: la comparamos con la más cercana.',
    'compare.panel.noteNoFavorites':
      'Guarda al menos dos estaciones con la estrella para usar este acceso.',
    'compare.panel.noteWalkDistance':
      '{anchor} está a ~{minutes} min a pie de {nearest}{suffix}.',
    'compare.panel.noteWalkDistanceLong': ' (algo más de 5 min)',
    'compare.panel.noteAlternative': 'Alternativa a {nearest}: {anchor}.',
    'compare.panel.geoLocating': 'Buscando tu ubicación para la estación más cercana…',
    'compare.panel.geoUnavailable':
      'Sin acceso a tu ubicación: usamos la estación principal como referencia.',
    'compare.panel.shareTitle': 'URL compartible',
    'compare.panel.copyLink': 'Copiar enlace',
    'compare.panel.openSelection': 'Abrir esta selección',
    'compare.panel.copied': 'Enlace copiado al portapapeles.',
    'compare.panel.copyError':
      'No se pudo copiar automáticamente. Selecciona y copia la URL compartible de arriba.',
    'compare.panel.savedTitle': 'Comparaciones guardadas',
    'compare.panel.savedSubtitle': 'Se guardan en este dispositivo, sin cuenta ni registro.',
    'compare.panel.savedRemove': '★ Quitar de guardadas',
    'compare.panel.savedSave': '☆ Guardar esta comparación',
    'compare.panel.savedRemoveAria': 'Quitar {left} vs {right}',
    'compare.panel.savedEmpty':
      'Aún no has guardado ninguna comparación. Guarda las que uses a menudo para volver a ellas con un clic.',

    'compare.select.placeholder': 'Selecciona una opción',
    'compare.select.search': 'Buscar…',
    'compare.select.suggestions': 'Sugerencias populares y favoritas',
    'compare.select.empty': 'Sin coincidencias.',

    'compare.bands.title': 'Efecto marea por franjas',
    'compare.bands.intro': '{legend}. Así cambia la disponibilidad a lo largo del día.',
    'compare.bands.noData': 'Sin datos suficientes',
    'compare.bands.noDataShort': 'Sin datos',
    'compare.bands.availability': '{bikes} bicis · {anchors} huecos',
    'compare.bands.critical': 'Crítico ~{hour}:00',
    'compare.bands.morning': 'Mañana',

    'compare.verdict.label': 'Conclusión',
    'compare.verdict.noDataHeadline':
      'Todavía no hay datos suficientes para comparar {left} y {right}.',
    'compare.verdict.noDataDetail':
      'Prueba con otras opciones o revisa el estado de cobertura.',
    'compare.verdict.tieHeadline': '{left} y {right} empatan en {label}.',
    'compare.verdict.tieDetail':
      'Ambos registran {value}. Elige por cercanía o por tus horas habituales.',
    'compare.verdict.metricActivity': 'actividad',
    'compare.verdict.metricRotation': 'rotación',
    'compare.verdict.percentSame': 'prácticamente la misma',
    'compare.verdict.leaderPercent':
      '{leader} tiene un {percent} más de {metric} que {trailer}.',
    'compare.verdict.leaderAhead':
      '{leader} va por delante de {trailer} en {label}.',
    'compare.verdict.availabilityDetail':
      'Pero {worse} acumula {worseValue} h sin servicio frente a {betterValue} h de {better}.',
    'compare.verdict.bandStateRed': 'en rojo',
    'compare.verdict.bandStateAmber': 'en naranja',
    'compare.verdict.bandSentence':
      '{label} está {state} en la franja de {band} ({range}){hourHint}',
    'compare.verdict.bandHourHint':
      ', con el momento crítico sobre las {hour}:00',
    'compare.verdict.bandJoin': ', y ',
    'compare.verdict.recommendationLeader':
      'Para tus desplazamientos, {recommended} sale mejor parada: lidera el uso y no pierde fiabilidad.',
    'compare.verdict.recommendationEarlier':
      'Para desplazamientos a primera hora, {recommended} ofrece mayor fiabilidad aunque tenga {less}.',
    'compare.verdict.lessActivity': 'menos actividad',
    'compare.verdict.lessRotation': 'menos rotación',

    'compare.section.current.title': 'Comparativas operativas',
    'compare.section.current.description':
      'Lecturas directas para comparar estaciones, barrios, franjas horarias y comportamiento laboral frente al fin de semana.',
    'compare.section.historical.title': 'Comparativas históricas',
    'compare.section.historical.description':
      'Cortes temporales para comparar meses, años, periodos y grandes cambios en la red o en la demanda.',
    'compare.section.changes.title': 'Cambios detectados',
    'compare.section.changes.description':
      'Deltas recientes de rankings, demanda y balance para entender si el sistema mejora, empeora o gira de lideres.',

    'compare.card.station.title': 'Estación vs estación',
    'compare.card.station.eyebrow': 'Comparativa operativa',
    'compare.card.station.summary':
      '{leader} lidera el uso relativo frente a {trailer}.',
    'compare.card.station.metric':
      '{name}: giro {turnover} · {bikes}/{capacity} bicis',
    'compare.card.station.delta': 'Brecha de actividad {delta}',
    'compare.card.station.note':
      'Riesgo de disponibilidad: {top} vs {second} horas problema.',

    'compare.card.district.title': 'Barrio vs barrio',
    'compare.card.district.eyebrow': 'Lectura territorial',
    'compare.card.district.summary':
      '{top} concentra más índice de actividad, mientras {bottom} es el extremo más tranquilo.',
    'compare.card.district.metric':
      '{name}: {turnover} {unit} · {count} estaciones',
    'compare.card.district.delta': 'Brecha territorial {delta}',
    'compare.card.district.note':
      '{top} bicis disponibles ahora mismo frente a {bottom}.',

    'compare.card.weekday.title': 'Laboral vs fin de semana',
    'compare.card.weekday.eyebrow': 'Patrón de uso',
    'compare.card.weekday.summaryWeekend':
      'La red muestra más índice de actividad el fin de semana que entre semana.',
    'compare.card.weekday.summaryWeekday':
      'La red muestra más índice de actividad entre semana que el fin de semana.',
    'compare.card.weekday.metricWeekday':
      'Laboral: {demand} {unit} · ocupación {occupancy}',
    'compare.card.weekday.metricWeekend':
      'Fin de semana: {demand} {unit} · ocupación {occupancy}',
    'compare.card.weekday.delta': 'Diferencia relativa {delta}',
    'compare.card.weekday.note':
      '{weekday} días laborables comparados con {weekend} días de fin de semana.',

    'compare.card.hour.title': 'Hora vs hora',
    'compare.card.hour.eyebrow': 'Ritmo intradia',
    'compare.card.hour.summary':
      'La hora {hour}:00 concentra más índice de actividad que la franja más tranquila.',
    'compare.card.hour.metric':
      '{hour}:00 · {bikes} bicis disponibles · ocupación {occupancy}',
    'compare.card.hour.delta': 'Brecha horaria {delta}',
    'compare.card.hour.note': '{count} muestras agregadas en la hora pico.',

    'compare.card.month.title': 'Mes vs mes',
    'compare.card.month.eyebrow': 'Cambio mensual',
    'compare.card.month.summary':
      '{latest} se compara con {previous} usando {period}.',
    'compare.card.month.summaryNone':
      '{latest} no tiene todavía una comparación mensual equivalente.',
    'compare.card.month.metric':
      '{month}: {score} {unit} · ocupación {occupancy}',
    'compare.card.month.deltaComparable':
      'Índice de actividad comparable {delta}',
    'compare.card.month.deltaUnavailable': 'Comparación no disponible todavía',
    'compare.card.month.note':
      '{leftLabel} · {period} · {coverage}. {reason}',
    'compare.card.month.coverage': '{covered} de {expected} días disponibles',

    'compare.card.year.title': 'Año vs año',
    'compare.card.year.eyebrow': 'Lectura anual',
    'compare.card.year.summaryComparable':
      '{year} agrega {score} puntos de demanda frente a {other}.',
    'compare.card.year.summaryNone':
      'No hay dos años cerrados con doce meses disponibles para comparar {year} y {other}.',
    'compare.card.year.metric':
      '{year}: {score} {unit} · ocupación media {occupancy}',
    'compare.card.year.delta': 'Variación anual {delta}',
    'compare.card.year.noteMean':
      'Red media de {latest} estaciones activas frente a {previous}.',
    'compare.card.year.noteMonths':
      '{latest} de 12 meses disponibles en {latestYear}; {previous} de 12 en {previousYear}.',

    'compare.card.periods.title': 'Periodos',
    'compare.card.periods.eyebrow': 'Ventanas comparables',
    'compare.card.periods.summary':
      'La última semana se compara con la base movil previa de treinta días para detectar aceleraciones o frenadas.',
    'compare.card.periods.metricLast':
      'Últimos 7 días: {demand} {unit} · ocupación {occupancy}',
    'compare.card.periods.metricBaseline':
      'Base previa 30 días: {demand} {unit} · ocupación {occupancy}',
    'compare.card.periods.delta': 'Cambio de periodo {delta}',
    'compare.card.periods.note':
      'Cobertura reciente: {days} días históricos en total.',

    'compare.card.expansion.title': 'Antes vs después ampliación',
    'compare.card.expansion.eyebrow': 'Hito detectado',
    'compare.card.expansion.summary':
      'Se detecta la mayor ampliación proxy en {month} por un salto de {count} estaciones activas.',
    'compare.card.expansion.metricBefore':
      'Antes: {demand} {unit} · {stations} estaciones medias',
    'compare.card.expansion.metricAfter':
      'Después: {demand} {unit} · {stations} estaciones medias',
    'compare.card.expansion.delta': 'Cambio tras ampliación {delta}',
    'compare.card.expansion.note':
      'La fecha se infiere por el mayor salto en estaciones activas, no por un calendario externo de hitos.',
    'compare.card.expansion.noteUnavailable':
      'Hace falta un salto claro en estaciones activas o un calendario de hitos para fijar el corte.',

    'compare.card.events.title': 'Eventos vs normal',
    'compare.card.events.eyebrow': 'Pico anomalo',
    'compare.card.events.summary':
      'El día {day} marca el mayor pico reciente y se compara con un día normal medio del mismo tramo.',
    'compare.card.events.metricPeak':
      'Pico anomalo: {score} {unit} · ocupación {occupancy}',
    'compare.card.events.metricNormal':
      'Día normal: {score} {unit} · ocupación {occupancy}',
    'compare.card.events.delta': 'Exceso sobre normal {delta}',
    'compare.card.events.note':
      'Esta lectura usa un pico estadistico reciente como proxy de evento; no consume un calendario oficial de eventos.',

    'compare.card.ranking.title': 'Ranking cambios',
    'compare.card.ranking.eyebrow': 'Movimiento de lideres',
    'compare.card.ranking.summaryKeep':
      '{name} mantiene el liderato mensual por demanda media.',
    'compare.card.ranking.summaryChange':
      'El lider cambia de {previous} a {latest}.',
    'compare.card.ranking.summaryNone':
      'No hay suficiente ranking mensual para medir cambios.',
    'compare.card.ranking.metricLeader':
      '{month}: {name} · {value} {unit}',
    'compare.card.ranking.noLeaderRecent': 'Sin lider mensual reciente',
    'compare.card.ranking.noLeaderPrevious': 'Sin lider mensual previo',
    'compare.card.ranking.delta':
      '{overlap}/5 estaciones coinciden entre ambos top 5',
    'compare.card.ranking.note':
      'La comparativa usa el top de estaciones por demanda media entre meses consecutivos.',

    'compare.card.demand.title': 'Demanda cambios',
    'compare.card.demand.eyebrow': 'Pulso reciente',
    'compare.card.demand.summary':
      'Cambio de demanda comparando la última ventana de siete días frente a la anterior.',
    'compare.card.demand.metricLast': 'Últimos 7 días: {value} {unit}',
    'compare.card.demand.metricPrevious': '7 días previos: {value} {unit}',
    'compare.card.demand.delta': 'Cambio de demanda {delta}',
    'compare.card.demand.note': 'Última cobertura útil {date}.',

    'compare.card.balance.title': 'Balance cambios',
    'compare.card.balance.eyebrow': 'Equilibrio del sistema',
    'compare.card.balance.summary':
      'Evolución del índice de equilibrio comparando la última semana con la anterior.',
    'compare.card.balance.metricLast':
      'Últimos 7 días: {value} índice medio',
    'compare.card.balance.metricPrevious':
      'Semana previa: {value} índice medio',
    'compare.card.balance.delta': 'Cambio de balance {delta}',
    'compare.card.balance.note': 'Series con {count} muestras recientes.',

    'compare.band.dawn.label': 'Madrugada',
    'compare.band.dawn.range': '00–03 h',
    'compare.band.early-morning.label': 'Primera mañana',
    'compare.band.early-morning.range': '04–07 h',
    'compare.band.morning.label': 'Mañana',
    'compare.band.morning.range': '08–11 h',
    'compare.band.midday.label': 'Mediodía',
    'compare.band.midday.range': '12–15 h',
    'compare.band.afternoon.label': 'Tarde',
    'compare.band.afternoon.range': '16–19 h',
    'compare.band.night.label': 'Noche',
    'compare.band.night.range': '20–23 h',

    'compare.metric.bikesAvg.label': 'Bicis disponibles (media)',
    'compare.metric.valueBikes': '{value} bicis',
    'compare.metric.capacityHint': 'Capacidad {capacity} anclajes',
    'compare.metric.anchorsAvg.label': 'Huecos libres (media)',
    'compare.metric.valueAnchors': '{value} huecos',
    'compare.metric.availability.label': 'Horas sin servicio',
    'compare.metric.availability.hint': 'Vacía o llena en el periodo',
    'compare.metric.tension.label': 'Tensión por anclaje',
    'compare.metric.tension.value': '{value} {unit} por anclaje',
    'compare.metric.bikesNow.label': 'Bicis disponibles ahora',
    'compare.metric.anchorsNow.label': 'Huecos libres ahora',
    'compare.metric.availabilityRisk.label': 'Riesgo medio de disponibilidad',
    'compare.metric.availabilityRisk.hint':
      'Media de horas sin servicio por estación',
    'compare.metric.avgTurnover.label': 'Giro medio por estación',
    'compare.metric.stationsHint': '{count} estaciones',

    'compare.option.cityAverageLabel': 'Media de {city}',
    'compare.option.primaryTurnover': 'Giro medio',
    'compare.option.primaryTurnoverShort': 'Giro',
    'compare.option.primaryMonthlyDemand': 'Demanda mensual',
    'compare.option.primaryYearlyDemand': 'Demanda anual',
    'compare.option.primaryDemandAverage': 'Demanda media',
    'compare.option.primaryBikes': 'Bicis disponibles',
    'compare.option.secondaryStations': 'Estaciones',
    'compare.option.secondarySnapshot': 'Snapshot',
    'compare.option.secondaryOccupancy': 'Ocupación media',
    'compare.option.secondaryCoverage': 'Cobertura',
    'compare.option.tertiaryBikes': 'Bicis disponibles',
    'compare.option.tertiaryOfflineHours': 'Horas sin servicio',
    'compare.option.tertiaryActiveStations': 'Estaciones activas',
    'compare.option.tertiaryAvgActiveStations': 'Estaciones activas medias',
    'compare.option.tertiarySamples': 'Muestras',
    'compare.option.stationsValue': '{count} estaciones',
    'compare.option.bikesValue': '{count} bicis',
    'compare.option.samplesValue': '{count} muestras',
    'compare.option.noteCityAverage':
      'Referencia agregada de toda la red de {city}',
    'compare.option.noteLastSample': 'Última muestra {date}',
    'compare.option.noteDistrictRisk':
      'Riesgo medio {value} h sin servicio',
    'compare.option.noteAggregatedSamples': '{count} muestras agregadas',
    'compare.option.noteMonthsWithData': '{count} meses con datos',

    'compare.dimension.stations.label': 'Estaciones',
    'compare.dimension.stations.description':
      'Compara dos estaciones concretas por giro, fiabilidad y disponibilidad franja a franja.',
    'compare.dimension.districts.label': 'Barrios',
    'compare.dimension.districts.description':
      'Enfrenta dos barrios (o un barrio con la media de la ciudad) con estaciones, disponibilidad y giro medio.',
    'compare.dimension.months.label': 'Meses',
    'compare.dimension.months.description':
      'Permite elegir dos meses concretos del histórico publicado y comparar demanda, ocupación y red activa.',
    'compare.dimension.years.label': 'Años',
    'compare.dimension.years.description':
      'Compara dos años completos agregando los meses disponibles para cada periodo.',
    'compare.dimension.hours.label': 'Horas',
    'compare.dimension.hours.description':
      'Selecciona dos horas del día para comparar ritmo medio, ocupación y muestras acumuladas.',
    'compare.dimension.periods.label': 'Periodos',
    'compare.dimension.periods.description':
      'Compara dos periodos del mismo ámbito: hoy, el mismo día de la semana anterior o ventanas móviles.',

    'compare.period.today': 'Hoy',
    'compare.period.sameWeekdayLastWeek': 'Mismo día de la semana anterior',
    'compare.period.yesterday': 'Ayer',
    'compare.period.last7d': 'Últimos 7 días',
    'compare.period.previous7d': '7 días previos',
    'compare.period.last30d': 'Últimos 30 días',
    'compare.period.previous30d': '30 días previos',
    'compare.period.noteLatestDay': 'Día más reciente con datos',
    'compare.period.noteSameWeek': 'Misma jornada, hace una semana',
    'compare.period.notePreviousDay': 'Jornada anterior',
    'compare.period.noteRecentWindow': 'Ventana reciente',
    'compare.period.notePreviousWindow': 'Ventana previa',
    'compare.period.scopeAllNetwork': 'Toda la red',

    'compare.preset.nearest.label': 'Estación A vs. su alternativa más cercana',
    'compare.preset.nearest.description':
      'Disponibilidad y fiabilidad frente a la estación más próxima.',
    'compare.preset.districtVsCity.label': 'Un barrio vs. media de {city}',
    'compare.preset.districtVsCity.description':
      'Contextualiza un distrito frente al conjunto de la red.',
    'compare.preset.todayVsLastWeek.label':
      'Hoy vs. mismo día de la semana anterior',
    'compare.preset.todayVsLastWeek.description':
      'Comprueba si la saturación de hoy es un hecho aislado o un patrón semanal.',
    'compare.preset.saved.label': 'Estaciones guardadas en este dispositivo',
    'compare.preset.saved.description':
      'Vuelve a tus comparaciones frecuentes guardadas con la estrella.',
  },
  en: {
    'compare.breadcrumb.home': 'Home',
    'compare.breadcrumb.compare': 'Compare',

    'compare.seo.title': 'Compare stations and districts in {system} {city}',
    'compare.seo.socialTitle': '{system} {city} comparator | {brand}',
    'compare.seo.description':
      'Compare stations, districts, months and time slots to understand how availability and activity change in {system} {city}.',

    'compare.error.eyebrow': 'Comparator unavailable',
    'compare.error.title': 'Could not load the comparator',
    'compare.error.body':
      'Try again in a few minutes or check the overall coverage status.',
    'compare.error.status': 'View status',
    'compare.error.explore': 'Go to Explore',

    'compare.page.viewMap': 'See more detail on the map',
    'compare.page.exploreTools': 'Explore other tools',

    'compare.dataState.subject': 'the hub comparisons',
    'compare.dataState.description':
      'The comparator uses the same data as the map, reports and API. If part of the history is missing or data is old, some comparisons may be incomplete.',
    'compare.dataState.action': 'Review status',

    'compare.ld.name': '{city} comparator',
    'compare.ld.description':
      'Interactive comparisons across stations, districts, periods and system changes.',

    'compare.hub.section.eyebrow': 'More automatic comparisons',
    'compare.hub.section.title': 'Readings that come pre-calculated',
    'compare.hub.section.body':
      'If you want to go beyond your selection, these cards summarise the most relevant changes in the network.',

    'compare.common.noData': 'No data',
    'compare.common.noComparison': 'No comparable reference',
    'compare.common.noDate': 'no date',
    'compare.common.unavailableSummary':
      'There is not enough aggregated data for this comparison yet.',
    'compare.common.unavailableMetricA': 'Not enough samples',
    'compare.common.unavailableMetricB': 'No previous reference',
    'compare.common.unavailableDelta': 'Coverage pending',

    'compare.panel.eyebrow': 'Interactive comparator',
    'compare.panel.emptyTitle': 'Choose two sides and compare them manually',
    'compare.panel.emptyNoDimensions':
      'The free comparator is ready, but this installation does not yet have enough coverage to populate manual selectors in this view.',
    'compare.panel.emptyNoOptions':
      'There is not enough aggregated data to complete this comparison yet.',
    'compare.panel.title': 'Choose two sides and compare them',
    'compare.panel.intro':
      'No sign-up: compare stations, districts or periods and read the conclusion in plain language. Your saved stations stay on this device.',
    'compare.panel.chipDimensions': '{count} comparable dimensions',
    'compare.panel.chipOptions': '{count} options in {dimension}',
    'compare.panel.more': 'More comparisons',
    'compare.panel.scope': 'Scope',
    'compare.panel.tabStations': '2 Stations',
    'compare.panel.tabDistricts': '2 Districts',
    'compare.panel.tabPeriods': '2 Periods',
    'compare.panel.sideLeft': 'Side A',
    'compare.panel.sideRight': 'Side B',
    'compare.panel.selectEntityAria': '{side}: select entity',
    'compare.panel.searchStation': 'Search station by name or ID',
    'compare.panel.searchDistrict': 'Search district',
    'compare.panel.favoriteRemove': 'Remove from saved',
    'compare.panel.favoriteAdd': 'Save station',
    'compare.panel.favoriteTitleRemove': 'Remove from saved',
    'compare.panel.favoriteTitleAdd': 'Save on this device',
    'compare.panel.openEntity': 'Open {name}',
    'compare.panel.presetsTitle': 'Quick comparisons',
    'compare.panel.presetsDisabledFavorites':
      'Save at least two stations with the star to compare them here.',
    'compare.panel.noteOneFavorite':
      'Only one station is saved: we compare it with the nearest one.',
    'compare.panel.noteNoFavorites':
      'Save at least two stations with the star to use this shortcut.',
    'compare.panel.noteWalkDistance':
      '{anchor} is about {minutes} min on foot from {nearest}{suffix}.',
    'compare.panel.noteWalkDistanceLong': ' (a little over 5 min)',
    'compare.panel.noteAlternative': 'Alternative to {nearest}: {anchor}.',
    'compare.panel.geoLocating': 'Finding your location for the nearest station…',
    'compare.panel.geoUnavailable':
      'No access to your location: we use the main station as a reference.',
    'compare.panel.shareTitle': 'Shareable URL',
    'compare.panel.copyLink': 'Copy link',
    'compare.panel.openSelection': 'Open this selection',
    'compare.panel.copied': 'Link copied to clipboard.',
    'compare.panel.copyError':
      'Could not copy automatically. Select and copy the shareable URL above.',
    'compare.panel.savedTitle': 'Saved comparisons',
    'compare.panel.savedSubtitle': 'Saved on this device, with no account or registration.',
    'compare.panel.savedRemove': '★ Remove from saved',
    'compare.panel.savedSave': '☆ Save this comparison',
    'compare.panel.savedRemoveAria': 'Remove {left} vs {right}',
    'compare.panel.savedEmpty':
      'You have not saved any comparison yet. Save the ones you use often to return to them in one click.',

    'compare.select.placeholder': 'Select an option',
    'compare.select.search': 'Search…',
    'compare.select.suggestions': 'Popular and favourite suggestions',
    'compare.select.empty': 'No matches.',

    'compare.bands.title': 'Tidal effect by time band',
    'compare.bands.intro': '{legend}. This is how availability changes through the day.',
    'compare.bands.noData': 'Not enough data',
    'compare.bands.noDataShort': 'No data',
    'compare.bands.availability': '{bikes} bikes · {anchors} free docks',
    'compare.bands.critical': 'Critical ~{hour}:00',
    'compare.bands.morning': 'Morning',

    'compare.verdict.label': 'Conclusion',
    'compare.verdict.noDataHeadline':
      'There is not enough data yet to compare {left} and {right}.',
    'compare.verdict.noDataDetail':
      'Try other options or check the coverage status.',
    'compare.verdict.tieHeadline': '{left} and {right} tie on {label}.',
    'compare.verdict.tieDetail':
      'Both record {value}. Choose by proximity or by your usual hours.',
    'compare.verdict.metricActivity': 'activity',
    'compare.verdict.metricRotation': 'rotation',
    'compare.verdict.percentSame': 'practically the same',
    'compare.verdict.leaderPercent':
      '{leader} has {percent} more {metric} than {trailer}.',
    'compare.verdict.leaderAhead': '{leader} is ahead of {trailer} on {label}.',
    'compare.verdict.availabilityDetail':
      'However, {worse} accumulates {worseValue} h without service versus {betterValue} h for {better}.',
    'compare.verdict.bandStateRed': 'in red',
    'compare.verdict.bandStateAmber': 'in amber',
    'compare.verdict.bandSentence':
      '{label} is {state} in the {band} band ({range}){hourHint}',
    'compare.verdict.bandHourHint': ', with the critical moment around {hour}:00',
    'compare.verdict.bandJoin': ' and ',
    'compare.verdict.recommendationLeader':
      'For your trips, {recommended} comes out better: it leads usage and does not lose reliability.',
    'compare.verdict.recommendationEarlier':
      'For early trips, {recommended} offers greater reliability even with {less}.',
    'compare.verdict.lessActivity': 'less activity',
    'compare.verdict.lessRotation': 'less rotation',

    'compare.section.current.title': 'Operational comparisons',
    'compare.section.current.description':
      'Direct readings to compare stations, districts, time bands and weekday versus weekend behaviour.',
    'compare.section.historical.title': 'Historical comparisons',
    'compare.section.historical.description':
      'Temporal cuts to compare months, years, periods and major changes in the network or demand.',
    'compare.section.changes.title': 'Detected changes',
    'compare.section.changes.description':
      'Recent deltas in rankings, demand and balance to understand whether the system is improving, worsening or changing leaders.',

    'compare.card.station.title': 'Station vs station',
    'compare.card.station.eyebrow': 'Operational comparison',
    'compare.card.station.summary':
      '{leader} leads relative use compared with {trailer}.',
    'compare.card.station.metric':
      '{name}: turnover {turnover} · {bikes}/{capacity} bikes',
    'compare.card.station.delta': 'Activity gap {delta}',
    'compare.card.station.note':
      'Availability risk: {top} vs {second} problem hours.',

    'compare.card.district.title': 'District vs district',
    'compare.card.district.eyebrow': 'Territorial reading',
    'compare.card.district.summary':
      '{top} concentrates a higher activity index, while {bottom} is the quietest end.',
    'compare.card.district.metric':
      '{name}: {turnover} {unit} · {count} stations',
    'compare.card.district.delta': 'Territorial gap {delta}',
    'compare.card.district.note':
      '{top} bikes available right now versus {bottom}.',

    'compare.card.weekday.title': 'Weekday vs weekend',
    'compare.card.weekday.eyebrow': 'Usage pattern',
    'compare.card.weekday.summaryWeekend':
      'The network shows a higher activity index at weekends than on weekdays.',
    'compare.card.weekday.summaryWeekday':
      'The network shows a higher activity index on weekdays than at weekends.',
    'compare.card.weekday.metricWeekday':
      'Weekday: {demand} {unit} · occupancy {occupancy}',
    'compare.card.weekday.metricWeekend':
      'Weekend: {demand} {unit} · occupancy {occupancy}',
    'compare.card.weekday.delta': 'Relative difference {delta}',
    'compare.card.weekday.note':
      '{weekday} weekdays compared with {weekend} weekend days.',

    'compare.card.hour.title': 'Hour vs hour',
    'compare.card.hour.eyebrow': 'Intraday rhythm',
    'compare.card.hour.summary':
      'The {hour}:00 hour concentrates a higher activity index than the quietest band.',
    'compare.card.hour.metric':
      '{hour}:00 · {bikes} bikes available · occupancy {occupancy}',
    'compare.card.hour.delta': 'Hourly gap {delta}',
    'compare.card.hour.note': '{count} aggregated samples in the peak hour.',

    'compare.card.month.title': 'Month vs month',
    'compare.card.month.eyebrow': 'Monthly change',
    'compare.card.month.summary':
      '{latest} is compared with {previous} using {period}.',
    'compare.card.month.summaryNone':
      '{latest} does not yet have an equivalent monthly comparison.',
    'compare.card.month.metric':
      '{month}: {score} {unit} · occupancy {occupancy}',
    'compare.card.month.deltaComparable': 'Comparable activity index {delta}',
    'compare.card.month.deltaUnavailable': 'Comparison not available yet',
    'compare.card.month.note':
      '{leftLabel} · {period} · {coverage}. {reason}',
    'compare.card.month.coverage': '{covered} of {expected} days available',

    'compare.card.year.title': 'Year vs year',
    'compare.card.year.eyebrow': 'Yearly reading',
    'compare.card.year.summaryComparable':
      '{year} aggregates {score} demand points versus {other}.',
    'compare.card.year.summaryNone':
      'There are no two closed years with twelve available months to compare {year} and {other}.',
    'compare.card.year.metric':
      '{year}: {score} {unit} · average occupancy {occupancy}',
    'compare.card.year.delta': 'Yearly change {delta}',
    'compare.card.year.noteMean':
      'Average network of {latest} active stations versus {previous}.',
    'compare.card.year.noteMonths':
      '{latest} of 12 months available in {latestYear}; {previous} of 12 in {previousYear}.',

    'compare.card.periods.title': 'Periods',
    'compare.card.periods.eyebrow': 'Comparable windows',
    'compare.card.periods.summary':
      'The last week is compared with the previous 30-day moving baseline to detect acceleration or slowdown.',
    'compare.card.periods.metricLast':
      'Last 7 days: {demand} {unit} · occupancy {occupancy}',
    'compare.card.periods.metricBaseline':
      'Previous 30-day baseline: {demand} {unit} · occupancy {occupancy}',
    'compare.card.periods.delta': 'Period change {delta}',
    'compare.card.periods.note':
      'Recent coverage: {days} historical days in total.',

    'compare.card.expansion.title': 'Before vs after expansion',
    'compare.card.expansion.eyebrow': 'Detected milestone',
    'compare.card.expansion.summary':
      'The largest proxy expansion is detected in {month} due to a jump of {count} active stations.',
    'compare.card.expansion.metricBefore':
      'Before: {demand} {unit} · {stations} average stations',
    'compare.card.expansion.metricAfter':
      'After: {demand} {unit} · {stations} average stations',
    'compare.card.expansion.delta': 'Change after expansion {delta}',
    'compare.card.expansion.note':
      'The date is inferred from the largest jump in active stations, not from an external milestone calendar.',
    'compare.card.expansion.noteUnavailable':
      'A clear jump in active stations or a milestone calendar is needed to set the cut-off.',

    'compare.card.events.title': 'Events vs normal',
    'compare.card.events.eyebrow': 'Anomalous peak',
    'compare.card.events.summary':
      'The day {day} marks the largest recent peak and is compared with an average normal day in the same period.',
    'compare.card.events.metricPeak':
      'Anomalous peak: {score} {unit} · occupancy {occupancy}',
    'compare.card.events.metricNormal':
      'Normal day: {score} {unit} · occupancy {occupancy}',
    'compare.card.events.delta': 'Excess over normal {delta}',
    'compare.card.events.note':
      'This reading uses a recent statistical peak as an event proxy; it does not consume an official events calendar.',

    'compare.card.ranking.title': 'Ranking changes',
    'compare.card.ranking.eyebrow': 'Leadership movement',
    'compare.card.ranking.summaryKeep':
      '{name} keeps the monthly lead by average demand.',
    'compare.card.ranking.summaryChange':
      'The leader changes from {previous} to {latest}.',
    'compare.card.ranking.summaryNone':
      'There is not enough monthly ranking to measure changes.',
    'compare.card.ranking.metricLeader':
      '{month}: {name} · {value} {unit}',
    'compare.card.ranking.noLeaderRecent': 'No recent monthly leader',
    'compare.card.ranking.noLeaderPrevious': 'No previous monthly leader',
    'compare.card.ranking.delta':
      '{overlap}/5 stations match between both top 5',
    'compare.card.ranking.note':
      'The comparison uses the top stations by average demand across consecutive months.',

    'compare.card.demand.title': 'Demand changes',
    'compare.card.demand.eyebrow': 'Recent pulse',
    'compare.card.demand.summary':
      'Demand change comparing the last seven-day window with the previous one.',
    'compare.card.demand.metricLast': 'Last 7 days: {value} {unit}',
    'compare.card.demand.metricPrevious': 'Previous 7 days: {value} {unit}',
    'compare.card.demand.delta': 'Demand change {delta}',
    'compare.card.demand.note': 'Latest useful coverage {date}.',

    'compare.card.balance.title': 'Balance changes',
    'compare.card.balance.eyebrow': 'System balance',
    'compare.card.balance.summary':
      'Balance index evolution comparing the last week with the previous one.',
    'compare.card.balance.metricLast':
      'Last 7 days: {value} average index',
    'compare.card.balance.metricPrevious':
      'Previous week: {value} average index',
    'compare.card.balance.delta': 'Balance change {delta}',
    'compare.card.balance.note': 'Series with {count} recent samples.',

    'compare.band.dawn.label': 'Dawn',
    'compare.band.dawn.range': '00–03',
    'compare.band.early-morning.label': 'Early morning',
    'compare.band.early-morning.range': '04–07',
    'compare.band.morning.label': 'Morning',
    'compare.band.morning.range': '08–11',
    'compare.band.midday.label': 'Midday',
    'compare.band.midday.range': '12–15',
    'compare.band.afternoon.label': 'Afternoon',
    'compare.band.afternoon.range': '16–19',
    'compare.band.night.label': 'Night',
    'compare.band.night.range': '20–23',

    'compare.metric.bikesAvg.label': 'Available bikes (average)',
    'compare.metric.valueBikes': '{value} bikes',
    'compare.metric.capacityHint': 'Capacity {capacity} docks',
    'compare.metric.anchorsAvg.label': 'Free docks (average)',
    'compare.metric.valueAnchors': '{value} free docks',
    'compare.metric.availability.label': 'Hours without service',
    'compare.metric.availability.hint': 'Empty or full during the period',
    'compare.metric.tension.label': 'Tension per dock',
    'compare.metric.tension.value': '{value} {unit} per dock',
    'compare.metric.bikesNow.label': 'Bikes available now',
    'compare.metric.anchorsNow.label': 'Free docks now',
    'compare.metric.availabilityRisk.label': 'Average availability risk',
    'compare.metric.availabilityRisk.hint':
      'Average hours without service per station',
    'compare.metric.avgTurnover.label': 'Average turnover per station',
    'compare.metric.stationsHint': '{count} stations',

    'compare.option.cityAverageLabel': '{city} average',
    'compare.option.primaryTurnover': 'Average turnover',
    'compare.option.primaryTurnoverShort': 'Turnover',
    'compare.option.primaryMonthlyDemand': 'Monthly demand',
    'compare.option.primaryYearlyDemand': 'Yearly demand',
    'compare.option.primaryDemandAverage': 'Average demand',
    'compare.option.primaryBikes': 'Available bikes',
    'compare.option.secondaryStations': 'Stations',
    'compare.option.secondarySnapshot': 'Snapshot',
    'compare.option.secondaryOccupancy': 'Average occupancy',
    'compare.option.secondaryCoverage': 'Coverage',
    'compare.option.tertiaryBikes': 'Available bikes',
    'compare.option.tertiaryOfflineHours': 'Hours without service',
    'compare.option.tertiaryActiveStations': 'Active stations',
    'compare.option.tertiaryAvgActiveStations': 'Average active stations',
    'compare.option.tertiarySamples': 'Samples',
    'compare.option.stationsValue': '{count} stations',
    'compare.option.bikesValue': '{count} bikes',
    'compare.option.samplesValue': '{count} samples',
    'compare.option.noteCityAverage':
      'Aggregated benchmark for the whole {city} network',
    'compare.option.noteLastSample': 'Last sample {date}',
    'compare.option.noteDistrictRisk':
      'Average risk {value} h without service',
    'compare.option.noteAggregatedSamples': '{count} aggregated samples',
    'compare.option.noteMonthsWithData': '{count} months with data',

    'compare.dimension.stations.label': 'Stations',
    'compare.dimension.stations.description':
      'Compare two specific stations by turnover, reliability and time-band availability.',
    'compare.dimension.districts.label': 'Districts',
    'compare.dimension.districts.description':
      'Compare two districts (or a district with the city average) by stations, availability and average turnover.',
    'compare.dimension.months.label': 'Months',
    'compare.dimension.months.description':
      'Choose two specific months from the published history and compare demand, occupancy and active network.',
    'compare.dimension.years.label': 'Years',
    'compare.dimension.years.description':
      'Compare two full years by aggregating the available months for each period.',
    'compare.dimension.hours.label': 'Hours',
    'compare.dimension.hours.description':
      'Select two hours of the day to compare average rhythm, occupancy and accumulated samples.',
    'compare.dimension.periods.label': 'Periods',
    'compare.dimension.periods.description':
      'Compare two periods in the same scope: today, the same weekday last week or moving windows.',

    'compare.period.today': 'Today',
    'compare.period.sameWeekdayLastWeek': 'Same weekday last week',
    'compare.period.yesterday': 'Yesterday',
    'compare.period.last7d': 'Last 7 days',
    'compare.period.previous7d': 'Previous 7 days',
    'compare.period.last30d': 'Last 30 days',
    'compare.period.previous30d': 'Previous 30 days',
    'compare.period.noteLatestDay': 'Most recent day with data',
    'compare.period.noteSameWeek': 'Same weekday, one week earlier',
    'compare.period.notePreviousDay': 'Previous day',
    'compare.period.noteRecentWindow': 'Recent window',
    'compare.period.notePreviousWindow': 'Previous window',
    'compare.period.scopeAllNetwork': 'Whole network',

    'compare.preset.nearest.label': 'Station A vs its nearest alternative',
    'compare.preset.nearest.description':
      'Availability and reliability versus the nearest station.',
    'compare.preset.districtVsCity.label': 'A district vs the {city} average',
    'compare.preset.districtVsCity.description':
      'Put a district in context against the whole network.',
    'compare.preset.todayVsLastWeek.label': 'Today vs same weekday last week',
    'compare.preset.todayVsLastWeek.description':
      'Check whether today’s saturation is an isolated event or a weekly pattern.',
    'compare.preset.saved.label': 'Stations saved on this device',
    'compare.preset.saved.description':
      'Return to your frequent comparisons saved with the star.',
  },
});

export type CompareMessageKey = keyof typeof compareMessages.es;
export type CompareMessageParams = Record<string, string | number>;
export type CompareTranslator = (
  key: CompareMessageKey,
  params?: CompareMessageParams,
) => string;

const CATALOGS: Record<Locale, Partial<Record<CompareMessageKey, string>>> = {
  es: compareMessages.es,
  en: compareMessages.en,
};

function interpolate(template: string, params?: CompareMessageParams): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

function defaultCompareParams(): CompareMessageParams {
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

export function translateCompare(
  locale: Locale,
  key: CompareMessageKey,
  params?: CompareMessageParams,
): string {
  const template = CATALOGS[locale][key] ?? compareMessages.es[key];
  return interpolate(template, { ...defaultCompareParams(), ...params });
}

export function createCompareTranslator(
  locale: Locale = DEFAULT_LOCALE,
): CompareTranslator {
  return (key, params) => translateCompare(locale, key, params);
}
