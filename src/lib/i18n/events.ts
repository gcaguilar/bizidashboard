import type {
  CityEventCategory,
  CityEventHolidayScope,
  CityEventStatus,
} from '@/lib/city-events';
import { getInstanceConfig } from '@/lib/instance-config';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { defineArea } from '@/lib/i18n/messages/define';

/**
 * Events dictionary (`src/app/eventos*`, event analysis and archive labels).
 * Kept outside the global `messages/index.ts` merge so the events area can be
 * integrated without touching the shared registry. Spanish is the source of
 * truth and preserves the copy of the Spanish pages verbatim; missing English
 * entries fall back to Spanish.
 */
export const eventMessages = defineArea({
  es: {
    'event.format.noData': 'Sin datos',
    'event.breadcrumb.home': 'Inicio',
    'event.breadcrumb.events': 'Eventos',

    'event.category.festivo': 'Festivo',
    'event.category.festival': 'Fiesta y festival',
    'event.category.deporte': 'Deporte',
    'event.category.cultura': 'Cultura',
    'event.category.educacion': 'Educación',
    'event.category.tradicion': 'Tradición',
    'event.category.servicio': 'Servicio',

    'event.status.scheduled': 'Programado',
    'event.status.completed': 'Finalizado',
    'event.status.cancelled': 'Cancelado',

    'event.scope.nacional': 'Ámbito nacional',
    'event.scope.autonomico': 'Ámbito autonómico',
    'event.scope.local': 'Ámbito local',
    'event.scope.nacional.lower': 'ámbito nacional',
    'event.scope.autonomico.lower': 'ámbito autonómico',
    'event.scope.local.lower': 'ámbito local',

    'event.yearNote.2026':
      'Calendario 2026 con festivos nacionales y de Aragón contrastados con Nager.Date. Las fechas escolares se verifican con el BOA, el inicio universitario con la Universidad de Zaragoza y la Final Six con FIBA; los festivos locales se apoyan en fuentes municipales.',
    'event.yearNote.2027':
      'Calendario oficial 2027 con festivos nacionales y de Aragón contrastados con Nager.Date y el BOE, incluido el traslado de la Asunción al 16 de agosto. Los festivos locales de Zaragoza (San Valero y Cincomarzada) se verifican con la resolución de fiestas locales del BOA; los acontecimientos aún no publicados se omiten hasta disponer de fuente oficial.',

    'event.source.ayuntamientoPregon': 'Ayuntamiento · pregón',
    'event.source.closing': 'Cierre',

    'event.archiveCategory.Especial': 'Especial',
    'event.archiveCategory.Alerta de calor': 'Alerta de calor',
    'event.archiveCategory.Partido': 'Partido',
    'event.archiveCategory.Ola de calor': 'Ola de calor',
    'event.archiveCategory.Huelga': 'Huelga',
    'event.archiveCategory.Festivo': 'Festivo',
    'event.archiveCategory.Deporte': 'Deporte',
    'event.archiveCategory.Corte de tráfico': 'Corte de tráfico',
    'event.archiveCategory.Servicio': 'Servicio',
    'event.archiveCategory.Celebración': 'Celebración',
    'event.archiveCategory.Concierto': 'Concierto',
    'event.archiveSource.ayuntamiento': 'Ayuntamiento de Zaragoza',
    'event.archiveSource.ayuntamientoPreglon':
      'Ayuntamiento de Zaragoza · pregón a clausura',
    'event.archiveSource.footballData': 'Football-Data · Segunda División (CSV)',

    'event.index.seo.title': 'Calendario de eventos y festivos en {city} | {brand}',
    'event.index.seo.description':
      'Calendario público de festivos laborales, fiestas y acontecimientos de {city} con fechas, fuentes y contexto para interpretar la actividad de {system}.',
    'event.index.ld.name': 'Calendario de eventos y festivos en {city}',
    'event.index.ld.description':
      'Calendario público de festivos laborales, fiestas y acontecimientos de {city} con fuentes y fechas de verificación.',
    'event.index.ld.itemListName': 'Calendarios anuales de {city}',
    'event.index.ld.yearItemName': 'Eventos y festivos de {year} en {city}',
    'event.index.error.eyebrow': 'Calendario de eventos',
    'event.index.error.title': 'No se pudo cargar el calendario',
    'event.index.error.body':
      'Intenta de nuevo en unos minutos. El calendario es una fuente de contexto y no depende de la disponibilidad en tiempo real de la red.',
    'event.index.error.back': 'Volver a eventos',
    'event.index.error.reports': 'Ver informes mensuales',
    'event.index.card.holiday': 'Festivo laboral',
    'event.index.card.pending': 'Por verificar',
    'event.index.card.cancelled': 'Cancelado',
    'event.index.year.eyebrow': 'Calendario {year}',
    'event.index.year.title': '{year} en {city}',
    'event.index.year.entries': '{count} entradas',
    'event.index.year.holidays': '{count} festivos laborales',
    'event.index.year.pending': '{count} por verificar',
    'event.index.year.open': 'Ver calendario de {year}',
    'event.index.hero.eyebrow': 'Calendario urbano',
    'event.index.hero.title': 'Acontecimientos y festivos en {city}',
    'event.index.hero.intro':
      'Consulta los festivos laborales, las fiestas, las vacaciones escolares y los grandes acontecimientos de la ciudad que ayudan a contextualizar la actividad de {system}. Cada ficha enlaza su fuente y separa las fechas verificadas de las que siguen pendientes de confirmación oficial.',
    'event.index.chip.years': '{count} años publicados',
    'event.index.chip.entries': '{count} entradas',
    'event.index.chip.separated': 'Festivos y acontecimientos separados',
    'event.index.action.press': 'Ver archivo de prensa',
    'event.index.action.methodology': 'Cómo medimos la actividad',
    'event.index.empty.title': 'Todavía no hay calendario publicado',
    'event.index.empty.body':
      'No hay entradas de calendario disponibles en este momento. Preferimos dejar esta sección vacía antes que mostrar fechas sin fuente o sin verificar. Puedes consultar el archivo municipal de prensa mientras tanto.',
    'event.index.empty.link': 'Abrir archivo de prensa',
    'event.index.methodology.title': 'Cómo leer este calendario',
    'event.index.methodology.holiday.lead': 'Festivo laboral frente a acontecimiento.',
    'event.index.methodology.holiday.body':
      'Solo las entradas marcadas como «Festivo laboral» figuran como días no laborables oficiales. Las fiestas, vacaciones escolares, citas deportivas o tradiciones son acontecimientos de contexto y no implican por sí mismos un festivo retribuido.',
    'event.index.methodology.sources.lead': 'Fuentes y verificación.',
    'event.index.methodology.sources.body':
      'Las fechas verificadas enlazan su fuente y la fecha de comprobación. Las entradas con «Por verificar» son fechas orientativas o pendientes de confirmación oficial y no se presentan como calendario oficial.',
    'event.index.methodology.limits.lead': 'Límites del análisis.',
    'event.index.methodology.limits.body':
      'Las fichas de evento comparan la actividad estimada de la red con días equivalentes de la misma semana. Son comparaciones descriptivas: la coincidencia con un acontecimiento no demuestra que sea su causa. Tampoco se usan como viajes oficiales ni como predicciones de disponibilidad.',
    'event.index.methodology.archive.lead': 'Archivo histórico.',
    'event.index.methodology.archive.body':
      'Cuando existe una edición anterior documentada en el archivo municipal se enlaza desde la ficha del evento en lugar de duplicar una entrada nueva.',

    'event.year.seo.title': 'Eventos y festivos en {city} en {year} | {brand}',
    'event.year.seo.titleEmpty': 'Sin calendario publicado para {year} | {brand}',
    'event.year.seo.description':
      'Calendario de {year} en {city}: festivos laborales, fiestas, vacaciones y acontecimientos con fuente y estado de verificación para contextualizar {system}.',
    'event.year.seo.descriptionEmpty':
      'No hay calendario de eventos publicado para el año {year} en {city}. Consulta los años disponibles o vuelve al índice de eventos.',
    'event.year.fallbackLabel': 'año',
    'event.year.error.eyebrow': 'Calendario anual',
    'event.year.error.title': 'No se pudo cargar este año',
    'event.year.error.body':
      'Intenta de nuevo en unos minutos o vuelve al índice de eventos para elegir otro año.',
    'event.year.error.back': 'Volver a eventos',
    'event.year.card.holiday': 'Festivo laboral',
    'event.year.card.event': 'Acontecimiento',
    'event.year.card.pending': 'Por verificar',
    'event.year.card.open': 'Ver ficha de {title}',
    'event.year.empty.eyebrow': 'Calendario anual',
    'event.year.empty.title': 'Sin calendario publicado para {year}',
    'event.year.empty.body':
      'No tenemos un calendario verificado de festivos y acontecimientos para ese año. Para no inventar fechas locales o autonómicas sin fuente oficial, preferimos no publicar entradas hasta contar con una referencia comprobable.',
    'event.year.empty.viewYear': 'Ver {year}',
    'event.year.empty.back': 'Volver al índice de eventos',
    'event.year.hero.eyebrow': 'Calendario {year}',
    'event.year.hero.title': 'Acontecimientos y festivos en {city} en {year}',
    'event.year.hero.intro':
      'Lista de referencia para contextualizar la actividad de {system}. Los festivos laborales se distinguen de los acontecimientos que no implican día no laborable y las entradas pendientes de verificación se señalan expresamente.',
    'event.year.chip.entries': '{count} entradas',
    'event.year.chip.holidays': '{count} festivos laborales',
    'event.year.chip.pending': '{count} por verificar',
    'event.year.action.allYears': 'Ver todos los años',
    'event.year.action.viewYear': 'Ver {year}',
    'event.year.archive.title': 'Otros periodos del archivo municipal en {year}',
    'event.year.archive.body':
      'Periodos adicionales ya documentados en el archivo de prensa y acontecimientos municipales que no duplican las entradas principales de este calendario.',
    'event.year.ld.name': 'Eventos y festivos en {city} en {year}',
    'event.year.ld.descriptionFallback':
      'Calendario de festivos y acontecimientos de {city} en {year}.',
    'event.year.ld.itemListName': 'Eventos y festivos de {city} en {year}',

    'event.year.explorer.title': 'Explorar el calendario de {year}',
    'event.year.view.label': 'Vista',
    'event.year.view.calendar': 'Calendario',
    'event.year.view.chronology': 'Cronología',
    'event.year.filter.label': 'Categoría',
    'event.year.filter.all': 'Todas',
    'event.year.filter.empty': 'No hay entradas de esta categoría en {year}.',
    'event.year.calendar.caption': 'Calendario de {month}',
    'event.year.calendar.dayWithEvents': '{date}: {events}',
    'event.year.calendar.legend': 'Leyenda del calendario',
    'event.year.temporal.future': 'Futuro',
    'event.year.temporal.ongoing': 'En curso',
    'event.year.chronology.label': 'Cronología de {year}',
    'event.year.card.verified': 'Fecha verificada',
    'event.year.card.verifiedOn': 'Verificada el {date}',
    'event.year.card.source': 'Fuente',

    'event.detail.seo.notFoundTitle': 'Evento no encontrado | {brand}',
    'event.detail.seo.notFoundDescription':
      'No hemos encontrado este acontecimiento en el calendario de {city}. Consulta los eventos publicados y sus fuentes.',
    'event.detail.seo.title': '{title} en {city} ({range}) | {brand}',
    'event.detail.seo.description':
      '{summary} Contexto, fuente y comparación descriptiva de la actividad de {system} en {city}.',
    'event.detail.notFound.eyebrow': 'Ficha de evento',
    'event.detail.notFound.title': 'No encontramos este acontecimiento',
    'event.detail.notFound.body':
      'No hay ninguna ficha publicada para esta combinación de año y evento. Puedes consultar el calendario completo o volver al índice por años.',
    'event.detail.notFound.back': 'Ver calendario de eventos',
    'event.detail.notFound.press': 'Abrir archivo de prensa',
    'event.detail.error.eyebrow': 'Ficha de evento',
    'event.detail.error.title': 'No se pudo cargar esta ficha',
    'event.detail.error.body':
      'Intenta de nuevo en unos minutos. El calendario y las fuentes siguen disponibles desde el índice de eventos.',
    'event.detail.error.back': 'Volver a eventos',
    'event.detail.status.future.title': 'Aún no hay resultados históricos',
    'event.detail.status.future.body':
      'Este acontecimiento todavía no ha ocurrido. Cuando termine, la ficha mostrará la comparación con días equivalentes anteriores y posteriores, siempre que existan muestras suficientes. No mostramos cifras provisionales ni estimaciones inventadas.',
    'event.detail.status.cancelled.title': 'Acontecimiento cancelado',
    'event.detail.status.cancelled.body':
      'La entrada figura como cancelada, así que no se calcula comparación histórica ni se presentan indicadores de actividad.',
    'event.detail.status.ongoing.title': 'Acontecimiento en curso',
    'event.detail.status.ongoing.body':
      'El periodo aún no ha terminado. Para no comparar un tramo parcial como si fuera completo, no se muestran resultados hasta que finalice.',
    'event.detail.status.insufficient.title': 'Cobertura insuficiente para comparar',
    'event.detail.status.insufficient.body':
      'No hay suficientes días completos del acontecimiento o de su línea base para construir una comparación fiable. No convertimos días sin muestras en actividad cero.',
    'event.detail.chart.eventAverage': 'Media diaria del evento',
    'event.detail.chart.baselineAverage': 'Media diaria de días equivalentes',
    'event.detail.chart.aria':
      'Actividad diaria media del evento: {event}; media de días equivalentes: {baseline}.',
    'event.detail.chart.noData': 'sin datos',
    'event.detail.chart.eventTooltip': '{hour} · evento: {value}',
    'event.detail.chart.baselineTooltip': '{hour} · línea base: {value}',
    'event.detail.hourly.title': 'Distribución horaria',
    'event.detail.hourly.body':
      'Actividad estimada media por hora local en los días del evento frente a los días equivalentes. Se comparan {hours} horas con muestras en ambos periodos; las horas sin datos no se rellenan con cero.',
    'event.detail.hourly.aria':
      'Evolución horaria de la actividad estimada media en {hours} horas comparables.',
    'event.detail.hourly.legend.event': 'Evento',
    'event.detail.hourly.legend.baseline': 'Línea base',
    'event.detail.hourly.missing':
      'Horas sin muestras comparables: {hours}. No se interpretan como actividad cero.',
    'event.detail.card.holiday': 'Festivo laboral',
    'event.detail.card.event': 'Acontecimiento',
    'event.detail.card.verified': 'Fecha verificada',
    'event.detail.card.pending': 'Por verificar',
    'event.detail.eyebrow': 'Ficha de acontecimiento · {year}',
    'event.detail.action.backToYear': 'Ver eventos de {year}',
    'event.detail.action.allYears': 'Todos los años',
    'event.detail.pending.title': 'Fecha pendiente de verificación oficial',
    'event.detail.pending.body':
      'Esta entrada se publica como referencia orientativa y no se presenta como calendario oficial. {note}',
    'event.detail.pending.fallbackNote':
      'Conviene contrastar fechas y denominación con la fuente oficial antes de usarla.',
    'event.detail.source.title': 'Fecha, ámbito y fuente',
    'event.detail.source.calendar': 'Calendario',
    'event.detail.source.officialScope': 'ámbito oficial',
    'event.detail.source.holidayDescription':
      'Festivo laboral de {scope}.',
    'event.detail.source.eventDescription':
      'Acontecimiento de contexto: no implica por sí mismo un festivo laboral.',
    'event.detail.source.location': 'Lugar de referencia: {location}',
    'event.detail.source.districts': 'Distritos mencionados: {districts}.',
    'event.detail.source.main': 'Fuente principal',
    'event.detail.source.lastVerified': 'Última verificación: {date}.',
    'event.detail.source.unverified': 'Sin fecha de verificación: pendiente de confirmación.',
    'event.detail.source.additional': 'Fuentes complementarias',
    'event.detail.source.verifiedOn': 'Verificada el {date}',
    'event.detail.analysis.heading': 'Contexto de actividad de {system}',
    'event.detail.analysis.days':
      'Días del acontecimiento: {days}. Cobertura disponible: {covered} de {total} días.',
    'event.detail.analysis.coverageChip': 'Cobertura del evento: {covered} de {total} días',
    'event.detail.analysis.baselineChip': 'Línea base: {count} días equivalentes',
    'event.detail.analysis.incompleteChip': '{count} días incompletos descartados',
    'event.detail.analysis.excludedChip': '{count} días excluidos por otros eventos',
    'event.detail.analysis.stat.eventActivity': 'Actividad diaria del evento',
    'event.detail.analysis.stat.baselineAverage': 'Media de días equivalentes',
    'event.detail.analysis.stat.absoluteDelta': 'Diferencia absoluta',
    'event.detail.analysis.stat.relativeDelta': 'Variación relativa',
    'event.detail.analysis.stat.sameWeekDays': '{count} días de la misma semana',
    'event.detail.analysis.stat.deltaCaption':
      'Actividad del evento frente a la línea base',
    'event.detail.analysis.relative.undefined': 'No definida',
    'event.detail.analysis.relative.zeroBase':
      'La base es cero o no permite calcular porcentaje.',
    'event.detail.analysis.relative.onBase': 'Sobre una base de {value}.',
    'event.detail.analysis.availability.bikes': 'Bicis disponibles de media',
    'event.detail.analysis.availability.anchors': 'Huecos libres de media',
    'event.detail.analysis.availability.summary':
      'Línea base: {baseline} · Diferencia {delta} · {relative}',
    'event.detail.analysis.availability.noPercentage': 'sin porcentaje',
    'event.detail.analysis.comparison.title': 'Comparación con días equivalentes',
    'event.detail.analysis.comparison.body':
      'Se compara cada día del acontecimiento con hasta cuatro días del mismo día de la semana anteriores. La referencia posterior usa hasta cuatro días equivalentes posteriores cuando ya existen datos. Los días sin muestras suficientes y otros acontecimientos se excluyen de la base.',
    'event.detail.analysis.comparison.posterior.title': 'Referencia posterior',
    'event.detail.analysis.comparison.posterior.body':
      'Media diaria posterior: {average} · {days} días · Diferencia absoluta {delta} · Variación {relative}.',
    'event.detail.analysis.comparison.posterior.relativeUndefined': 'no definida',
    'event.detail.analysis.comparison.noPosterior':
      'No hay suficientes días equivalentes posteriores con muestras para esta comparación; el acontecimiento puede ser reciente o coincidir con otros eventos.',
    'event.detail.analysis.stations.title': 'Estaciones destacadas',
    'event.detail.analysis.stations.body':
      'Estaciones con mayor diferencia de actividad estimada entre los días del evento y su línea base. Es una señal descriptiva, no una atribución causal.',
    'event.detail.analysis.stations.item': 'Evento {event} · Base {baseline}',
    'event.detail.analysis.stations.difference': 'Diferencia {delta}',
    'event.detail.analysis.districts.title': 'Barrios destacados',
    'event.detail.analysis.districts.item':
      'Evento {event} · Base {baseline} · Diferencia {delta}',
    'event.detail.limitations.title': 'Limitaciones y método',
    'event.detail.limitations.index':
      'El índice de actividad se calcula con los agregados de la red y no cuenta viajes oficiales ni personas usuarias: {units}.',
    'event.detail.limitations.incomplete':
      'Los días incompletos sin muestras suficientes se excluyen de la comparación y nunca se interpretan como actividad cero.',
    'event.detail.archive.title': 'Ediciones anteriores documentadas',
    'event.detail.archive.body':
      'Referencias históricas del archivo municipal reutilizadas para esta ficha sin duplicar una entrada nueva en el calendario.',
    'event.detail.reports.title': 'Informe mensual relacionado',
    'event.detail.reports.body':
      'Consulta el contexto completo del mes en el archivo de informes mensuales.',
    'event.detail.related.title': 'Eventos relacionados',

    'event.detail.chart.tableTitle': 'Ver tabla de la comparación',
    'event.detail.chart.tableCaption': 'Actividad diaria media del evento y de días equivalentes',
    'event.detail.chart.period': 'Periodo',
    'event.detail.chart.value': 'Valor',
    'event.detail.hourly.tableTitle': 'Ver tabla de datos horarios',
    'event.detail.hourly.tableCaption': 'Actividad estimada media por hora: evento y línea base',
    'event.detail.hourly.table.hour': 'Hora',
    'event.detail.hourly.table.event': 'Evento',
    'event.detail.hourly.table.baseline': 'Línea base',
    'event.detail.hourly.table.delta': 'Diferencia',
    'event.detail.analysis.districts.open': 'Abrir ficha del barrio {name}',
    'event.detail.timelapse.title': 'Timelapse de la red',
    'event.detail.timelapse.body':
      'Abre la evolución diaria existente en el fotograma de cada día del acontecimiento. El día seleccionado viaja en la URL con el parámetro date (YYYY-MM-DD) del contrato actual de /estadisticas/evolucion; es una observación histórica y no una predicción.',
    'event.detail.timelapse.dayLabel': 'Abrir {date} en el timelapse',
    'event.detail.timelapse.open': 'Abrir el timelapse de la red',
    'event.detail.timelapse.unavailable':
      'El acontecimiento aún no ha terminado o está cancelado; no se enlaza un día concreto ni se muestran resultados futuros.',
    'event.detail.press.title': 'Prensa y archivo',
    'event.detail.press.body':
      'Consulta el archivo de prensa municipal y los informes mensuales relacionados con el periodo del acontecimiento.',
    'event.detail.press.open': 'Abrir archivo de prensa',
    'event.detail.press.openDate': 'Abrir prensa del {date}',

    'event.analysis.limit.causality':
      'La comparación describe coincidencias temporales y no demuestra causalidad.',
    'event.analysis.reason.zeroBaseline':
      'La línea base tiene actividad cero; la variación relativa no está definida.',
    'event.analysis.reason.hourlyNoComparable':
      'No hay horas comparables con muestras en evento y línea base.',
    'event.analysis.reason.availabilityMissing':
      'Faltan muestras de disponibilidad de bicis o anclajes en alguno de los periodos.',
    'event.analysis.limit.dst.range':
      'El rango incluye un cambio de hora en {timeZone} el {date} ({summary}); {detail}.',
    'event.analysis.limit.dst.springSummary': 'se adelanta el reloj',
    'event.analysis.limit.dst.fallSummary': 'se atrasa el reloj',
    'event.analysis.limit.dst.springDetail':
      'la jornada tiene 23 horas reales y la hora inexistente no se cuenta como cero',
    'event.analysis.limit.dst.fallDetail':
      'la jornada tiene 25 horas reales; la cobertura exige los 25 huecos reales y la evolución por hora promedia las dos ocurrencias de la hora local repetida',
    'event.analysis.limit.future':
      'Acontecimiento futuro: solo se muestran contexto y fechas; no se calculan resultados históricos.',
    'event.analysis.limit.cancelled':
      'El acontecimiento figura como cancelado; no se calcula comparación histórica.',
    'event.analysis.limit.ongoing':
      'El acontecimiento aún no ha terminado: se evita comparar un periodo parcial como si fuera completo.',
    'event.analysis.limit.coverageRequirement':
      'La cobertura de red exige al menos el 90% de las estaciones activas actuales en cada hora real de la jornada; el denominador es la red activa actual y no reconstruye el número histórico de estaciones.',
    'event.analysis.limit.missingEventSamples':
      'Faltan muestras o cobertura completa (incluida la cobertura mínima del 90% de estaciones en cada hora real) en {missing} de {total} días del acontecimiento ({dates}); no se interpretan como actividad cero y no se calcula la comparación.',
    'event.analysis.limit.excludedDays':
      'Se excluyeron {count} días equivalentes por coincidir con el evento u otros acontecimientos.',
    'event.analysis.limit.incompleteDays':
      'Se descartaron {count} días equivalentes sin muestras o con cobertura horaria o de red insuficiente (se exige al menos el 90% de estaciones en cada hora real).',
    'event.analysis.limit.insufficientBaseline':
      'Cobertura insuficiente: se necesitan {required} días equivalentes anteriores por cada día de evento y solo hay {available} días válidos.',
    'event.analysis.limit.comparisonNotBuilt':
      'No se pudo construir la comparación con la línea base disponible.',
    'event.analysis.limit.posteriorUnavailable':
      'No hay {required} días equivalentes posteriores por día de evento con muestras (el evento es reciente o coincide con otros acontecimientos); la referencia posterior queda fuera.',
    'event.analysis.limit.hourlyMissing':
      'No hay agregados horarios suficientes para comparar la evolución por horas.',
    'event.analysis.limit.availabilityMissing':
      'No hay datos de disponibilidad de bicis y anclajes para el acontecimiento y su línea base.',
    'event.analysis.limit.stationsMissing':
      'No hay datos por estación suficientes (días comunes completos y variación mínima del {percent} %) para señalar estaciones destacadas.',
    'event.analysis.limit.districtsMissing':
      'No hay datos por barrio suficientes (días comunes completos y variación mínima del {percent} %) para señalar barrios destacados.',
    'event.analysis.limit.districtsUnavailable':
      'El desglose por barrio no está disponible porque no hay distritos cargados para asignar las estaciones.',
  },
  en: {
    'event.format.noData': 'No data',
    'event.breadcrumb.home': 'Home',
    'event.breadcrumb.events': 'Events',

    'event.category.festivo': 'Public holiday',
    'event.category.festival': 'Festivals and celebrations',
    'event.category.deporte': 'Sport',
    'event.category.cultura': 'Culture',
    'event.category.educacion': 'Education',
    'event.category.tradicion': 'Tradition',
    'event.category.servicio': 'Service',

    'event.status.scheduled': 'Scheduled',
    'event.status.completed': 'Completed',
    'event.status.cancelled': 'Cancelled',

    'event.scope.nacional': 'National scope',
    'event.scope.autonomico': 'Regional scope',
    'event.scope.local': 'Local scope',
    'event.scope.nacional.lower': 'national scope',
    'event.scope.autonomico.lower': 'regional scope',
    'event.scope.local.lower': 'local scope',

    'event.yearNote.2026':
      '2026 calendar with national and Aragon public holidays checked against Nager.Date. School dates are verified with the BOA, the start of university classes with the University of Zaragoza and the Final Six with FIBA; local holidays are backed by municipal sources.',
    'event.yearNote.2027':
      'Official 2027 calendar with national and Aragon public holidays checked against Nager.Date and the BOE, including the transfer of the Assumption to 16 August. Zaragoza local holidays (San Valero and Cincomarzada) are verified against the BOA local holidays resolution; events not yet published are omitted until an official source is available.',

    'event.source.ayuntamientoPregon': 'City Council · proclamation',
    'event.source.closing': 'Closing',

    'event.archiveCategory.Especial': 'Special',
    'event.archiveCategory.Alerta de calor': 'Heat alert',
    'event.archiveCategory.Partido': 'Match',
    'event.archiveCategory.Ola de calor': 'Heatwave',
    'event.archiveCategory.Huelga': 'Strike',
    'event.archiveCategory.Festivo': 'Public holiday',
    'event.archiveCategory.Deporte': 'Sport',
    'event.archiveCategory.Corte de tráfico': 'Traffic closure',
    'event.archiveCategory.Servicio': 'Service',
    'event.archiveCategory.Celebración': 'Celebration',
    'event.archiveCategory.Concierto': 'Concert',
    'event.archiveSource.ayuntamiento': 'Zaragoza City Council',
    'event.archiveSource.ayuntamientoPreglon':
      'Zaragoza City Council · proclamation to closing',
    'event.archiveSource.footballData': 'Football-Data · Segunda División (CSV)',

    'event.index.seo.title': 'Events and public holiday calendar in {city} | {brand}',
    'event.index.seo.description':
      'Public calendar of public holidays, festivals and events in {city} with dates, sources and context to interpret the activity of {system}.',
    'event.index.ld.name': 'Events and public holiday calendar in {city}',
    'event.index.ld.description':
      'Public calendar of public holidays, festivals and events in {city} with sources and verification dates.',
    'event.index.ld.itemListName': 'Annual calendars for {city}',
    'event.index.ld.yearItemName': 'Events and public holidays in {year} in {city}',
    'event.index.error.eyebrow': 'Events calendar',
    'event.index.error.title': 'Could not load the calendar',
    'event.index.error.body':
      'Try again in a few minutes. The calendar is a source of context and does not depend on real-time network availability.',
    'event.index.error.back': 'Back to events',
    'event.index.error.reports': 'View monthly reports',
    'event.index.card.holiday': 'Public holiday',
    'event.index.card.pending': 'Pending verification',
    'event.index.card.cancelled': 'Cancelled',
    'event.index.year.eyebrow': 'Calendar {year}',
    'event.index.year.title': '{year} in {city}',
    'event.index.year.entries': '{count} entries',
    'event.index.year.holidays': '{count} public holidays',
    'event.index.year.pending': '{count} pending verification',
    'event.index.year.open': 'View {year} calendar',
    'event.index.hero.eyebrow': 'City calendar',
    'event.index.hero.title': 'Events and public holidays in {city}',
    'event.index.hero.intro':
      'Browse public holidays, festivals, school holidays and major city events that help contextualise the activity of {system}. Each page links to its source and separates verified dates from those still pending official confirmation.',
    'event.index.chip.years': '{count} published years',
    'event.index.chip.entries': '{count} entries',
    'event.index.chip.separated': 'Holidays and events kept separate',
    'event.index.action.press': 'View press archive',
    'event.index.action.methodology': 'How we measure activity',
    'event.index.empty.title': 'No calendar published yet',
    'event.index.empty.body':
      'There are no calendar entries available right now. We prefer to leave this section empty rather than show dates without a source or verification. You can browse the municipal press archive in the meantime.',
    'event.index.empty.link': 'Open press archive',
    'event.index.methodology.title': 'How to read this calendar',
    'event.index.methodology.holiday.lead': 'Public holiday versus event.',
    'event.index.methodology.holiday.body':
      'Only entries marked as a «public holiday» are official non-working days. Festivals, school holidays, sporting events or traditions are context events and do not by themselves imply a paid public holiday.',
    'event.index.methodology.sources.lead': 'Sources and verification.',
    'event.index.methodology.sources.body':
      'Verified dates link to their source and the date they were checked. Entries marked «pending verification» are indicative dates or dates awaiting official confirmation and are not presented as an official calendar.',
    'event.index.methodology.limits.lead': 'Analysis limits.',
    'event.index.methodology.limits.body':
      'Event pages compare the estimated network activity with equivalent days in the same week. They are descriptive comparisons: a coincidence with an event does not prove it was the cause. They are not official trips or availability forecasts either.',
    'event.index.methodology.archive.lead': 'Historical archive.',
    'event.index.methodology.archive.body':
      'When a previous edition documented in the municipal archive exists, it is linked from the event page instead of duplicating a new entry.',

    'event.year.seo.title': 'Events and public holidays in {city} in {year} | {brand}',
    'event.year.seo.titleEmpty': 'No calendar published for {year} | {brand}',
    'event.year.seo.description':
      'Calendar for {year} in {city}: public holidays, festivals, holidays and events with source and verification status to contextualise {system}.',
    'event.year.seo.descriptionEmpty':
      'There is no events calendar published for the year {year} in {city}. Check the available years or return to the events index.',
    'event.year.fallbackLabel': 'year',
    'event.year.error.eyebrow': 'Annual calendar',
    'event.year.error.title': 'Could not load this year',
    'event.year.error.body':
      'Try again in a few minutes or return to the events index to choose another year.',
    'event.year.error.back': 'Back to events',
    'event.year.card.holiday': 'Public holiday',
    'event.year.card.event': 'Event',
    'event.year.card.pending': 'Pending verification',
    'event.year.card.open': 'View {title} details',
    'event.year.empty.eyebrow': 'Annual calendar',
    'event.year.empty.title': 'No calendar published for {year}',
    'event.year.empty.body':
      'We do not have a verified calendar of holidays and events for that year. Rather than invent local or regional dates without an official source, we prefer not to publish entries until we have a checkable reference.',
    'event.year.empty.viewYear': 'View {year}',
    'event.year.empty.back': 'Back to the events index',
    'event.year.hero.eyebrow': 'Calendar {year}',
    'event.year.hero.title': 'Events and public holidays in {city} in {year}',
    'event.year.hero.intro':
      'Reference list to contextualise the activity of {system}. Public holidays are kept separate from events that do not involve a non-working day, and entries pending verification are clearly marked.',
    'event.year.chip.entries': '{count} entries',
    'event.year.chip.holidays': '{count} public holidays',
    'event.year.chip.pending': '{count} pending verification',
    'event.year.action.allYears': 'View all years',
    'event.year.action.viewYear': 'View {year}',
    'event.year.archive.title': 'Other municipal archive periods in {year}',
    'event.year.archive.body':
      'Additional periods already documented in the press archive and municipal events that do not duplicate the main entries in this calendar.',
    'event.year.ld.name': 'Events and public holidays in {city} in {year}',
    'event.year.ld.descriptionFallback':
      'Calendar of holidays and events in {city} in {year}.',
    'event.year.ld.itemListName': 'Events and public holidays in {city} in {year}',

    'event.year.explorer.title': 'Explore the {year} calendar',
    'event.year.view.label': 'View',
    'event.year.view.calendar': 'Calendar',
    'event.year.view.chronology': 'Chronology',
    'event.year.filter.label': 'Category',
    'event.year.filter.all': 'All',
    'event.year.filter.empty': 'There are no entries in this category for {year}.',
    'event.year.calendar.caption': 'Calendar for {month}',
    'event.year.calendar.dayWithEvents': '{date}: {events}',
    'event.year.calendar.legend': 'Calendar legend',
    'event.year.temporal.future': 'Future',
    'event.year.temporal.ongoing': 'Ongoing',
    'event.year.chronology.label': 'Chronology of {year}',
    'event.year.card.verified': 'Date verified',
    'event.year.card.verifiedOn': 'Verified on {date}',
    'event.year.card.source': 'Source',

    'event.detail.seo.notFoundTitle': 'Event not found | {brand}',
    'event.detail.seo.notFoundDescription':
      'We could not find this event in the {city} calendar. Check the published events and their sources.',
    'event.detail.seo.title': '{title} in {city} ({range}) | {brand}',
    'event.detail.seo.description':
      '{summary} Context, source and descriptive comparison of the activity of {system} in {city}.',
    'event.detail.notFound.eyebrow': 'Event details',
    'event.detail.notFound.title': 'We could not find this event',
    'event.detail.notFound.body':
      'There is no published page for this year and event combination. You can browse the full calendar or return to the index by year.',
    'event.detail.notFound.back': 'View events calendar',
    'event.detail.notFound.press': 'Open press archive',
    'event.detail.error.eyebrow': 'Event details',
    'event.detail.error.title': 'Could not load this event page',
    'event.detail.error.body':
      'Try again in a few minutes. The calendar and sources remain available from the events index.',
    'event.detail.error.back': 'Back to events',
    'event.detail.status.future.title': 'No historical results yet',
    'event.detail.status.future.body':
      'This event has not happened yet. Once it ends, the page will show the comparison with previous and subsequent equivalent days, provided there are enough samples. We do not show provisional figures or made-up estimates.',
    'event.detail.status.cancelled.title': 'Event cancelled',
    'event.detail.status.cancelled.body':
      'The entry is marked as cancelled, so no historical comparison is calculated and no activity indicators are shown.',
    'event.detail.status.ongoing.title': 'Event in progress',
    'event.detail.status.ongoing.body':
      'The period has not finished yet. To avoid comparing a partial stretch as if it were complete, no results are shown until it ends.',
    'event.detail.status.insufficient.title': 'Insufficient coverage to compare',
    'event.detail.status.insufficient.body':
      'There are not enough complete days for the event or its baseline to build a reliable comparison. We do not turn days without samples into zero activity.',
    'event.detail.chart.eventAverage': 'Average event daily activity',
    'event.detail.chart.baselineAverage': 'Average of equivalent days',
    'event.detail.chart.aria':
      'Average daily event activity: {event}; average of equivalent days: {baseline}.',
    'event.detail.chart.noData': 'no data',
    'event.detail.chart.eventTooltip': '{hour} · event: {value}',
    'event.detail.chart.baselineTooltip': '{hour} · baseline: {value}',
    'event.detail.hourly.title': 'Hourly distribution',
    'event.detail.hourly.body':
      'Estimated average activity by local hour on event days versus equivalent days. {hours} hours with samples in both periods are compared; hours without data are not filled with zero.',
    'event.detail.hourly.aria':
      'Hourly evolution of estimated average activity across {hours} comparable hours.',
    'event.detail.hourly.legend.event': 'Event',
    'event.detail.hourly.legend.baseline': 'Baseline',
    'event.detail.hourly.missing':
      'Hours without comparable samples: {hours}. They are not treated as zero activity.',
    'event.detail.card.holiday': 'Public holiday',
    'event.detail.card.event': 'Event',
    'event.detail.card.verified': 'Date verified',
    'event.detail.card.pending': 'Pending verification',
    'event.detail.eyebrow': 'Event details · {year}',
    'event.detail.action.backToYear': 'View events in {year}',
    'event.detail.action.allYears': 'All years',
    'event.detail.pending.title': 'Date awaiting official verification',
    'event.detail.pending.body':
      'This entry is published as an indicative reference and is not presented as an official calendar. {note}',
    'event.detail.pending.fallbackNote':
      'Check dates and names against the official source before using them.',
    'event.detail.source.title': 'Date, scope and source',
    'event.detail.source.calendar': 'Calendar',
    'event.detail.source.officialScope': 'official scope',
    'event.detail.source.holidayDescription':
      'Public holiday with {scope}.',
    'event.detail.source.eventDescription':
      'Context event: it does not by itself imply a paid public holiday.',
    'event.detail.source.location': 'Reference location: {location}',
    'event.detail.source.districts': 'Districts mentioned: {districts}.',
    'event.detail.source.main': 'Main source',
    'event.detail.source.lastVerified': 'Last verified: {date}.',
    'event.detail.source.unverified': 'No verification date: pending confirmation.',
    'event.detail.source.additional': 'Additional sources',
    'event.detail.source.verifiedOn': 'Verified on {date}',
    'event.detail.analysis.heading': '{system} activity context',
    'event.detail.analysis.days':
      'Event days: {days}. Available coverage: {covered} of {total} days.',
    'event.detail.analysis.coverageChip': 'Event coverage: {covered} of {total} days',
    'event.detail.analysis.baselineChip': 'Baseline: {count} equivalent days',
    'event.detail.analysis.incompleteChip': '{count} incomplete days discarded',
    'event.detail.analysis.excludedChip': '{count} days excluded because of other events',
    'event.detail.analysis.stat.eventActivity': 'Event daily activity',
    'event.detail.analysis.stat.baselineAverage': 'Average of equivalent days',
    'event.detail.analysis.stat.absoluteDelta': 'Absolute difference',
    'event.detail.analysis.stat.relativeDelta': 'Relative change',
    'event.detail.analysis.stat.sameWeekDays': '{count} same-week days',
    'event.detail.analysis.stat.deltaCaption': 'Event activity versus baseline',
    'event.detail.analysis.relative.undefined': 'Undefined',
    'event.detail.analysis.relative.zeroBase':
      'The baseline is zero or does not allow a percentage to be calculated.',
    'event.detail.analysis.relative.onBase': 'On a baseline of {value}.',
    'event.detail.analysis.availability.bikes': 'Average bikes available',
    'event.detail.analysis.availability.anchors': 'Average free docks',
    'event.detail.analysis.availability.summary':
      'Baseline: {baseline} · Difference {delta} · {relative}',
    'event.detail.analysis.availability.noPercentage': 'without percentage',
    'event.detail.analysis.comparison.title': 'Comparison with equivalent days',
    'event.detail.analysis.comparison.body':
      'Each event day is compared with up to four previous days on the same weekday. The subsequent reference uses up to four later equivalent days when data already exists. Days without enough samples and other events are excluded from the baseline.',
    'event.detail.analysis.comparison.posterior.title': 'Subsequent reference',
    'event.detail.analysis.comparison.posterior.body':
      'Average on later days: {average} · {days} days · Absolute difference {delta} · Change {relative}.',
    'event.detail.analysis.comparison.posterior.relativeUndefined': 'undefined',
    'event.detail.analysis.comparison.noPosterior':
      'There are not enough later equivalent days with samples for this comparison; the event may be recent or overlap other events.',
    'event.detail.analysis.stations.title': 'Notable stations',
    'event.detail.analysis.stations.body':
      'Stations with the largest difference in estimated activity between event days and their baseline. This is a descriptive signal, not a causal attribution.',
    'event.detail.analysis.stations.item': 'Event {event} · Baseline {baseline}',
    'event.detail.analysis.stations.difference': 'Difference {delta}',
    'event.detail.analysis.districts.title': 'Notable districts',
    'event.detail.analysis.districts.item':
      'Event {event} · Baseline {baseline} · Difference {delta}',
    'event.detail.limitations.title': 'Limitations and method',
    'event.detail.limitations.index':
      'The activity index is calculated from network aggregates and does not count official trips or users: {units}.',
    'event.detail.limitations.incomplete':
      'Incomplete days without enough samples are excluded from the comparison and are never treated as zero activity.',
    'event.detail.archive.title': 'Documented previous editions',
    'event.detail.archive.body':
      'Historical references from the municipal archive reused for this page without duplicating a new entry in the calendar.',
    'event.detail.reports.title': 'Related monthly report',
    'event.detail.reports.body':
      'Browse the full context of the month in the monthly reports archive.',
    'event.detail.related.title': 'Related events',

    'event.detail.chart.tableTitle': 'View comparison table',
    'event.detail.chart.tableCaption': 'Average daily activity for the event and equivalent days',
    'event.detail.chart.period': 'Period',
    'event.detail.chart.value': 'Value',
    'event.detail.hourly.tableTitle': 'View hourly data table',
    'event.detail.hourly.tableCaption': 'Estimated average activity by hour: event and baseline',
    'event.detail.hourly.table.hour': 'Hour',
    'event.detail.hourly.table.event': 'Event',
    'event.detail.hourly.table.baseline': 'Baseline',
    'event.detail.hourly.table.delta': 'Difference',
    'event.detail.analysis.districts.open': 'Open district page for {name}',
    'event.detail.timelapse.title': 'Network timelapse',
    'event.detail.timelapse.body':
      'Open the existing daily evolution at the frame for each day of the event. The selected day travels in the URL through the date parameter (YYYY-MM-DD) of the current /estadisticas/evolucion contract; it is a historical observation, not a forecast.',
    'event.detail.timelapse.dayLabel': 'Open {date} in the timelapse',
    'event.detail.timelapse.open': 'Open the network timelapse',
    'event.detail.timelapse.unavailable':
      'The event has not finished yet or is cancelled; no specific day is linked and no future results are shown.',
    'event.detail.press.title': 'Press and archive',
    'event.detail.press.body':
      'Browse the municipal press archive and the monthly reports related to the event period.',
    'event.detail.press.open': 'Open press archive',
    'event.detail.press.openDate': 'Open press for {date}',

    'event.analysis.limit.causality':
      'The comparison describes temporal coincidences and does not prove causality.',
    'event.analysis.reason.zeroBaseline':
      'The baseline has zero activity; the relative change is undefined.',
    'event.analysis.reason.hourlyNoComparable':
      'There are no comparable hours with samples in both the event and the baseline.',
    'event.analysis.reason.availabilityMissing':
      'Availability samples for bikes or docks are missing in one of the periods.',
    'event.analysis.limit.dst.range':
      'The range includes a clock change in {timeZone} on {date} ({summary}); {detail}.',
    'event.analysis.limit.dst.springSummary': 'the clocks go forward',
    'event.analysis.limit.dst.fallSummary': 'the clocks go back',
    'event.analysis.limit.dst.springDetail':
      'the day has 23 real hours and the non-existent hour is not counted as zero',
    'event.analysis.limit.dst.fallDetail':
      'the day has 25 real hours; coverage requires all 25 real slots and the hourly evolution averages both occurrences of the repeated local hour',
    'event.analysis.limit.future':
      'Future event: only context and dates are shown; no historical results are calculated.',
    'event.analysis.limit.cancelled':
      'The event is marked as cancelled; no historical comparison is calculated.',
    'event.analysis.limit.ongoing':
      'The event has not finished yet: a partial period is not compared as if it were complete.',
    'event.analysis.limit.coverageRequirement':
      'Network coverage requires at least 90% of the current active stations in every real hour of the day; the denominator is the current active network and does not reconstruct the historical number of stations.',
    'event.analysis.limit.missingEventSamples':
      'Samples or full coverage (including the minimum 90% station coverage in every real hour) are missing for {missing} of {total} event days ({dates}); they are not treated as zero activity and the comparison is not calculated.',
    'event.analysis.limit.excludedDays':
      '{count} equivalent days were excluded because they matched the event or other events.',
    'event.analysis.limit.incompleteDays':
      '{count} equivalent days without samples or with insufficient hourly or network coverage were discarded (at least 90% of stations are required in every real hour).',
    'event.analysis.limit.insufficientBaseline':
      'Insufficient coverage: {required} previous equivalent days are needed per event day and only {available} valid days are available.',
    'event.analysis.limit.comparisonNotBuilt':
      'The comparison could not be built with the available baseline.',
    'event.analysis.limit.posteriorUnavailable':
      'There are no {required} subsequent equivalent days per event day with samples (the event is recent or overlaps other events); the subsequent reference is left out.',
    'event.analysis.limit.hourlyMissing':
      'There are not enough hourly aggregates to compare the hourly evolution.',
    'event.analysis.limit.availabilityMissing':
      'There is no bike and dock availability data for the event and its baseline.',
    'event.analysis.limit.stationsMissing':
      'There are not enough per-station data (complete common days and a minimum variation of {percent} %) to highlight notable stations.',
    'event.analysis.limit.districtsMissing':
      'There are not enough per-district data (complete common days and a minimum variation of {percent} %) to highlight notable districts.',
    'event.analysis.limit.districtsUnavailable':
      'The district breakdown is not available because no districts are loaded to assign stations.',
  },
});

export type EventMessageKey = keyof typeof eventMessages.es;
export type EventMessageParams = Record<string, string | number>;
export type EventTranslator = (
  key: EventMessageKey,
  params?: EventMessageParams,
) => string;

const CATALOGS: Record<Locale, Partial<Record<EventMessageKey, string>>> = {
  es: eventMessages.es,
  en: eventMessages.en,
};

function interpolate(template: string, params?: EventMessageParams): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

function defaultEventParams(): EventMessageParams {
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

/** Translates an events key; missing English entries fall back to Spanish. */
export function translateEvent(
  locale: Locale,
  key: EventMessageKey,
  params?: EventMessageParams,
): string {
  const template = CATALOGS[locale][key] ?? eventMessages.es[key];
  return interpolate(template, { ...defaultEventParams(), ...params });
}

export function createEventTranslator(
  locale: Locale = DEFAULT_LOCALE,
): EventTranslator {
  return (key, params) => translateEvent(locale, key, params);
}

export function getEventCategoryLabel(
  category: CityEventCategory,
  locale: Locale = DEFAULT_LOCALE,
): string {
  return translateEvent(locale, `event.category.${category}` as EventMessageKey);
}

export function getEventStatusLabel(
  status: CityEventStatus,
  locale: Locale = DEFAULT_LOCALE,
): string {
  return translateEvent(locale, `event.status.${status}` as EventMessageKey);
}

export function getEventHolidayScopeLabel(
  scope: CityEventHolidayScope,
  locale: Locale = DEFAULT_LOCALE,
  options: { lower?: boolean } = {},
): string {
  const key = options.lower
    ? (`event.scope.${scope}.lower` as EventMessageKey)
    : (`event.scope.${scope}` as EventMessageKey);
  return translateEvent(locale, key);
}

const ARCHIVE_CATEGORY_KEYS: Record<string, EventMessageKey> = {
  Especial: 'event.archiveCategory.Especial',
  'Alerta de calor': 'event.archiveCategory.Alerta de calor',
  Partido: 'event.archiveCategory.Partido',
  'Ola de calor': 'event.archiveCategory.Ola de calor',
  Huelga: 'event.archiveCategory.Huelga',
  Festivo: 'event.archiveCategory.Festivo',
  Deporte: 'event.archiveCategory.Deporte',
  'Corte de tráfico': 'event.archiveCategory.Corte de tráfico',
  Servicio: 'event.archiveCategory.Servicio',
  Celebración: 'event.archiveCategory.Celebración',
  Concierto: 'event.archiveCategory.Concierto',
};

export function translateArchiveCategory(
  category: string,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (locale === 'es') return category;
  const key = ARCHIVE_CATEGORY_KEYS[category];
  return key ? translateEvent(locale, key) : category;
}

const ARCHIVE_SOURCE_KEYS: Record<string, EventMessageKey> = {
  'Ayuntamiento de Zaragoza': 'event.archiveSource.ayuntamiento',
  'Ayuntamiento de Zaragoza · pregón a clausura': 'event.archiveSource.ayuntamientoPreglon',
  'Football-Data · Segunda División (CSV)': 'event.archiveSource.footballData',
};

export function translateArchiveSource(
  source: string,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (locale === 'es') return source;
  const key = ARCHIVE_SOURCE_KEYS[source];
  return key ? translateEvent(locale, key) : source;
}
