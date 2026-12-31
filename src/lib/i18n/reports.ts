import { formatDateLabel, formatInteger, formatRatioDelta, formatRatioMagnitude } from '@/lib/format';
import { getInstanceTimezone } from '@/lib/instance-config';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { defineArea } from '@/lib/i18n/messages/define';
import { formatMonthLabel } from '@/lib/months';
import type {
  MonthlyReport,
  MonthlyReportComparison,
  ReportBalance,
} from '@/lib/monthly-report-types';
import { getActivityIndexUnits } from '@/lib/product-copy';

/**
 * Reports dictionary (`src/app/informes/**`, monthly report narrative and
 * exports UI). Kept outside the global `messages/index.ts` merge so the
 * reports area can be integrated without touching the shared registry.
 *
 * Spanish is the source of truth and preserves the existing copy verbatim;
 * missing English entries fall back to Spanish. Historical report snapshots
 * are stored in Spanish and are localised on read from their structured fields
 * and narrative templates (see `localizeMonthlyReport`).
 */
export const reportMessages = defineArea({
  es: {
    'report.breadcrumb.home': 'Inicio',
    'report.breadcrumb.reports': 'Informes',

    'report.index.seo.title': 'Informes mensuales de {system} {city} | Archivo histórico',
    'report.index.seo.description':
      'Archivo de informes mensuales de {system} {city} con enlaces estables, comparativas y acceso directo a cada mes publicado.',
    'report.index.ld.name': 'Informes {system} {city} por mes',
    'report.index.ld.description':
      'Archivo historico de informes mensuales de {system} {city} con enlaces persistentes por mes y acceso al dashboard filtrado.',
    'report.index.ld.itemListName': 'Archivo de informes mensuales',
    'report.index.ld.itemName': 'Informe {month}',

    'report.index.hero.eyebrow': 'Archivo mensual',
    'report.index.hero.title': 'Informes mensuales de {system} {city}',
    'report.index.hero.intro':
      'Consulta cómo cambió la red cada mes: índice de actividad, ocupación, estaciones activas y acceso al análisis de cada periodo.',
    'report.index.openLatest': 'Abrir último informe: {month}',
    'report.index.chip.monthsOne': '{count} meses publicados',
    'report.index.chip.monthsOther': '{count} meses publicados',
    'report.index.chip.coverage': '{label} · {covered} de {expected} días disponibles',
    'report.index.chip.trendUp': 'Sube',
    'report.index.chip.trendDown': 'Baja',
    'report.index.trend.vsSameDays': 'vs mismos días del mes anterior',
    'report.index.trend.vsPreviousMonth': 'frente al mes anterior',
    'report.index.action.viewMonthlyEvolution': 'Ver evolución mensual',
    'report.index.press.title': '¿Qué cambió en una fecha concreta?',
    'report.index.press.body':
      'Compara la disponibilidad con días similares, consulta los especiales y los rankings anuales por estación y barrio, y descarga gráficos y datos para citar.',
    'report.index.press.action': 'Explorar el archivo de prensa',
    'report.index.dataState.subject': 'el archivo mensual',
    'report.index.dataState.description':
      'Los informes mensuales usan los mismos datos que la API y el dashboard. Si falta cobertura o los datos son parciales, puede haber meses sin informe o series incompletas.',
    'report.index.dataState.action': 'Ver estado',
    'report.index.stat.latest': 'Último mes con informe',
    'report.index.stat.published': 'Meses publicados',
    'report.index.stat.rangeLabel': 'Periodo del archivo',
    'report.index.noData': 'Sin datos',
    'report.index.list.title': 'Todos los informes mensuales',
    'report.index.list.intro':
      'Aquí puedes consultar el histórico de {system} {city} mes a mes. Cada informe resume un periodo concreto y te lleva a sus barrios, estaciones y rankings.',
    'report.index.item.title': 'Informe {month}',
    'report.index.item.metrics':
      '{index} {units} · ocupación {occupancy} · {stations} estaciones',
    'report.index.item.fallback': 'Informe disponible para consultar ese mes en detalle.',
    'report.index.item.open': 'Abrir informe',
    'report.index.item.occupancyStations': 'Ocupación {occupancy} · {stations} estaciones',

    'report.month.seo.title': 'Informe {month} - {brand}',
    'report.month.seo.description':
      'Informe mensual de {system} {city} para {month}: resumen ejecutivo, evolución, barrios y problemas recurrentes del servicio.',
    'report.month.ld.headline': 'Actividad de {system} {city} en {month}',
    'report.month.ld.description':
      'Informe mensual con resumen ejecutivo, evolución, barrios y problemas recurrentes de {system} {city} en {month}.',
    'report.month.error.eyebrow': 'Informe no disponible',
    'report.month.error.title': 'No se pudo cargar este informe mensual',
    'report.month.error.body':
      'Intenta recargar en unos minutos o vuelve al archivo de informes para abrir otro periodo.',
    'report.month.error.back': 'Volver al archivo',
    'report.month.error.status': 'Ver estado',
    'report.month.charts.loading': 'Cargando gráficos…',
    'report.month.hero.eyebrow': 'Informe mensual',
    'report.month.hero.title': 'Informe {month}',
    'report.month.hero.intro':
      'Un informe claro para entender qué pasó en la red: cómo evolucionó el uso, qué barrios destacaron y dónde se repitieron los problemas.',
    'report.month.coverage': '{label} · {covered} de {expected} días disponibles.',
    'report.month.dataState.subject': 'el informe mensual',
    'report.month.dataState.description':
      'Este informe depende de los datos históricos disponibles. Revisa el estado si ves huecos o cobertura parcial.',
    'report.month.dataState.action': 'Revisar estado',
    'report.month.events.title': 'Acontecimientos del mes ({count})',
    'report.month.events.partial': 'Calendario parcial. Fuentes sin actualizar: {sources}.',
    'report.month.events.intro':
      'Media de la ocupación diaria de la red en las fechas con muestras de este mes. La coincidencia con un acontecimiento no demuestra causalidad. Pulsa una fecha para comparar incidencias.',
    'report.month.events.cityEventLink': 'Ver ficha del acontecimiento',
    'report.month.events.noSamples': 'Sin muestras',
    'report.month.events.occupancyOne': '{occupancy} de ocupación · {days} día',
    'report.month.events.occupancyOther': '{occupancy} de ocupación · {days} días',
    'report.month.eventSource.mayorPregon': 'Ayuntamiento · pregón',
    'report.month.eventSource.close': 'Cierre',
    'report.month.share.text': 'Informe de {system} {city} · {month}',
    'report.month.stat.activityIndex': 'Índice de actividad',
    'report.month.stat.occupancy': 'Ocupación media',
    'report.month.stat.activeStations': 'Estaciones activas',
    'report.month.stat.days': 'Días analizados',
    'report.month.stat.daysOf': 'de {expected} días del mes',
    'report.month.stat.peakHour': 'Hora punta',
    'report.month.stat.anomalies': 'Picos anómalos',
    'report.month.stat.anomaliesNote': 'días fuera de lo habitual',
    'report.month.stat.vsPreviousMonth': '{delta} vs mes anterior',
    'report.month.stat.noComparison': 'Sin comparación disponible',
    'report.month.action.exploreTitle': 'Sigue explorando',
    'report.month.action.analyzeMonth': 'Analizar este mes',
    'report.month.action.viewSeries': 'Ver la serie mensual',
    'report.month.action.compareDistricts': 'Comparar barrios',
    'report.month.action.backArchive': 'Volver al archivo',
    'report.month.other.title': 'Otros informes',
    'report.month.other.empty': 'No hay otros meses publicados todavía.',
    'report.month.empty.title': 'Informe en preparación',
    'report.month.empty.description':
      'Este mes todavía no tiene informe publicado. Los informes se generan automáticamente cuando hay cobertura suficiente.',

    'report.summary.eyebrow': 'Resumen ejecutivo',
    'report.summary.title': 'Qué ha pasado en {month}',
    'report.summary.coverage': '{covered} de {expected} días con datos ({label}).',
    'report.summary.noCoverageDays': 'Sin días de cobertura registrados.',
    'report.summary.comparison': ' Comparación: {period}.',
    'report.summary.evidence.type': 'Estimado',
    'report.summary.evidence.coverage': '{covered} de {expected} días',
    'report.summary.evidence.text': 'Cobertura: {coverage}. Ventana: {window}.',
    'report.summary.evidence.limitation':
      'Índice para comparar actividad entre meses; no equivale a viajes oficiales.',
    'report.summary.evidence.methodology': 'Metodología',

    'report.charts.monthly.title': 'Evolución mes a mes',
    'report.charts.monthly.intro':
      'Índice de actividad en los últimos meses. Ayuda a reconocer estacionalidad (curso escolar, verano, fiestas) y a comparar el mes con su entorno.',
    'report.charts.monthly.empty': 'Todavía no hay serie mensual suficiente.',
    'report.charts.monthly.tooltip': 'Índice de actividad',
    'report.charts.hourly.title': 'Uso por hora del día',
    'report.charts.hourly.intro':
      'Ocupación media de la red en cada franja horaria durante este mes.',
    'report.charts.hourly.empty': 'Sin histórico horario para este mes.',
    'report.charts.hourly.tooltip': 'Ocupación media',
    'report.charts.heatmap.title': 'Mapa de calor de la red',
    'report.charts.heatmap.intro':
      'Ocupación media por día de la semana y hora. Cuanto más clara es la celda, mayor ocupación media (más estaciones llenas y menos huecos libres).',
    'report.charts.heatmap.empty': 'Sin datos suficientes para el mapa de calor.',
    'report.charts.heatmap.tooltip': 'Ocupación',
    'report.charts.heatmap.noData': 'Sin datos',
    'report.charts.dayFallback': 'Día',

    'report.weekday.sunday': 'domingo',
    'report.weekday.monday': 'lunes',
    'report.weekday.tuesday': 'martes',
    'report.weekday.wednesday': 'miércoles',
    'report.weekday.thursday': 'jueves',
    'report.weekday.friday': 'viernes',
    'report.weekday.saturday': 'sábado',
    'report.weekday.short.mon': 'Lun',
    'report.weekday.short.tue': 'Mar',
    'report.weekday.short.wed': 'Mié',
    'report.weekday.short.thu': 'Jue',
    'report.weekday.short.fri': 'Vie',
    'report.weekday.short.sat': 'Sáb',
    'report.weekday.short.sun': 'Dom',

    'report.districts.mostActive.title': 'Barrios más dinámicos',
    'report.districts.mostActive.intro': 'Dónde se concentró más índice de actividad este mes.',
    'report.districts.leastActive.title': 'Barrios menos usados',
    'report.districts.leastActive.intro': 'Zonas con menor actividad estimada durante el mes.',
    'report.districts.undersupplied.title': 'Barrios con más desabastecimiento',
    'report.districts.undersupplied.intro':
      'Porcentaje de horas con estaciones vacías (sin bicis) o llenas (sin huecos) sobre el total observado.',
    'report.districts.empty': 'Sin datos suficientes por barrio para este mes.',
    'report.districts.meta': '{stations} estaciones · ocupación media {occupancy}',
    'report.districts.frictionMetric': '{percent} de horas con incidencias',
    'report.districts.frictionDetail': '{empty} vacías (sin bicis) · {full} llenas (sin huecos)',

    'report.problems.friction.title': 'Estaciones que más fallan',
    'report.problems.friction.intro':
      'Más horas acumuladas con estaciones vacías (sin bicis) o llenas (sin huecos) durante el mes.',
    'report.problems.friction.empty': 'Sin episodios de fricción destacables este mes.',
    'report.problems.friction.item':
      '{empty} h vacía (sin bicis) · {full} h llena (sin huecos) · {rate} del tiempo',
    'report.problems.morning.title': 'Dónde cuesta más encontrar bici o hueco por la mañana',
    'report.problems.morning.intro':
      'Estaciones con más horas vacías (sin bicis) o llenas (sin huecos) entre las 07:00 y las 10:00.',
    'report.problems.morning.empty': 'Sin problemas matinales destacables este mes.',
    'report.problems.morning.item':
      '{empty} sin bicis · {full} sin huecos · {hours} h de mañana',
    'report.problems.episodes.title': 'Rachas más largas sin servicio',
    'report.problems.episodes.intro':
      'Duración de los periodos continuos más largos sin bicis (vacías) o sin huecos (llenas).',
    'report.problems.episodes.empty': 'Sin rachas críticas registradas este mes.',
    'report.problems.episodes.item':
      'racha más larga vacía (sin bicis) {empty} · llena (sin huecos) {full} · {count} episodios',

    'report.redistribution.title': 'Eficacia de la redistribución',
    'report.redistribution.summary':
      '{rate} de las horas de la red tuvieron estaciones vacías o llenas: {empty} vacías (sin bicis) y {full} llenas (sin huecos), con {rotation} {units}.',
    'report.redistribution.note':
      'La base de datos no registra los movimientos de los operarios; medimos la redistribución por su efecto: cuánto movimiento hay en estaciones que siguen acumulando horas sin servicio.',
    'report.redistribution.empty':
      'Ninguna estación con mucha rotación mantuvo horas de fricción destacables este mes.',
    'report.redistribution.item': '{rotation} {units} · {rate} sin servicio',

    'report.anomalies.title': 'Picos anómalos del mes',
    'report.anomalies.empty':
      'No se han detectado días con un uso claramente fuera de lo habitual en este mes.',
    'report.anomalies.intro':
      'Días con un uso muy por encima o por debajo de lo normal para ese día de la semana. Puede coincidir con festivos, eventos, huelgas, obras o meteo adversa.',
    'report.anomalies.itemDetail': '{demand} {unit} frente a {baseline} habituales',
    'report.anomalies.noCause': 'sin causa identificada',

    'report.conclusions.title': 'Conclusiones prácticas',
    'report.conclusions.intro':
      'Lecturas pensadas para planificar mejor los trayectos, no solo para leer cifras.',
    'report.conclusions.empty': 'Todavía no hay conclusiones para este mes.',
    'report.conclusions.highlightsTitle': 'Hallazgos del mes',
    'report.conclusions.highlightsEmpty': 'Sin hallazgos destacados para este mes.',
    'report.conclusions.weekPattern.weekday':
      'Entre semana hay más actividad media por día ({weekday} {unit}) que en fin de semana ({weekend} {unit}).',
    'report.conclusions.weekPattern.weekend':
      'En fin de semana hay más actividad media por día ({weekend} {unit}) que entre semana ({weekday} {unit}).',

    'report.export.title': 'Exportar informe',
    'report.export.description':
      'Descarga el informe completo en PDF, con el mismo diseño y gráficos que ves en esta página. También puedes bajar los datos en CSV o JSON.',
    'report.export.generating': 'Generando PDF…',
    'report.export.downloadPdf': 'Descargar PDF',
    'report.export.downloadCsv': 'Descargar CSV',
    'report.export.downloadJson': 'Descargar JSON',
    'report.export.bySection': 'Exportar por sección (CSV)',
    'report.export.shareFallback': 'Informe de {system} {city} · {month}',
    'report.export.pdfFilename': 'informe-{month}.pdf',
    'report.export.section.resumen': 'Resumen',
    'report.export.section.tendenciasMensuales': 'Tendencias mensuales',
    'report.export.section.tendenciasDiarias': 'Tendencias diarias',
    'report.export.section.tendenciasHorarias': 'Perfil horario',
    'report.export.section.barrios': 'Barrios',
    'report.export.section.problemasFriccion': 'Estaciones con más fricción',
    'report.export.section.problemasManana': 'Fricción en la franja de mañana',
    'report.export.section.problemasEpisodios': 'Episodios críticos más largos',
    'report.export.section.redistribucion': 'Redistribución',
    'report.export.section.anomalias': 'Picos anómalos',
    'report.export.section.estacionesTop': 'Estaciones con más uso',
    'report.export.section.estacionesMenosUsadas': 'Estaciones menos usadas',
    'report.export.section.conclusiones': 'Conclusiones',
    'report.export.section.hallazgos': 'Hallazgos',
    'report.export.section.recomendaciones': 'Recomendaciones',

    'report.coverageState.title': 'Estado de cobertura',
    'report.fallback.untranslatedSummary': 'Resumen original no traducido al inglés.',
    'report.fallback.untranslatedHighlightTitle': 'Hallazgo sin traducir',
    'report.fallback.untranslatedHighlightDetail': 'Hallazgo original no traducido al inglés.',
    'report.fallback.untranslatedRecommendation': 'Recomendación original no traducida al inglés.',
    'report.fallback.untranslatedConclusion': 'Conclusión original no traducida al inglés.',
    'report.fallback.untranslatedSeasonality': 'Nota de estacionalidad original no traducida al inglés.',
    'report.fallback.untranslatedNote': 'Nota original no traducida al inglés.',
    'report.fallback.untranslatedComparisonReason':
      'Nota de comparación original no traducida al inglés.',

    'report.demandFlow.title': 'Flujo diario de demanda',
    'report.demandFlow.intro':
      'Índice de actividad por día para comparar intensidad, no viajes cerrados exactos.',
    'report.demandFlow.window': '{window} · {covered}/{requested} días',
    'report.demandFlow.understand': 'Entender métrica',
    'report.demandFlow.partialSubject': 'la curva diaria',
    'report.demandFlow.partialDescription':
      'Hay datos reales en {covered}/{requested} días; el resto se rellena como 0 para mantener la comparativa.',
    'report.demandFlow.stateAction': 'Ver estado',
    'report.demandFlow.noCoverageTitle': 'Sin cobertura diaria',
    'report.demandFlow.noDataTitle': 'Sin datos de demanda',
    'report.demandFlow.noCoverageDescription':
      'Aún no hay histórico agregado suficiente para dibujar esta curva.',
    'report.demandFlow.noDataDescription':
      'Aún no hay suficiente serie diaria para dibujar la evolución de la demanda en esta ventana.',
    'report.demandFlow.widgetHelp': 'Entender este bloque',

    'report.balance.unknown.headline':
      'Todavía no hay una comparación fiable con el mes anterior.',
    'report.balance.up.headline': 'El uso creció un {ratio} frente a {reference}.',
    'report.balance.up.detail':
      'Se movieron más bicis y huecos en las estaciones que el mes anterior.',
    'report.balance.down.headline': 'El uso cayó un {ratio} frente a {reference}.',
    'report.balance.down.detail':
      'Se movieron menos bicis y huecos en las estaciones que el mes anterior.',
    'report.balance.neutral.headline': 'El uso se mantuvo estable frente a {reference}.',
    'report.balance.neutral.detail': 'Variación de {delta}, dentro del rango habitual.',
    'report.reference.previousMonth': 'el mes anterior',

    'report.coverage.complete': 'mes completo',
    'report.coverage.current': 'mes en curso',
    'report.coverage.incomplete': 'periodo incompleto',
    'report.comparison.period.complete': 'mes completo',
    'report.comparison.period.current': 'mes en curso',
    'report.comparison.period.incomplete': 'periodo incompleto',
    'report.comparison.period.sameDays': 'mismos días del mes anterior',
    'report.comparison.period.unavailable': 'comparación no disponible todavía',
    'report.comparison.reason.noReference': 'No hay un periodo de referencia equivalente.',
    'report.comparison.reason.complete':
      'Ambos meses están cerrados y tienen cobertura completa.',
    'report.comparison.reason.referenceNoDemand':
      'El periodo de referencia no tiene demanda suficiente.',
    'report.comparison.reason.currentSameDays':
      'Mes en curso comparado con los mismos días disponibles del mes anterior.',
    'report.comparison.reason.noEquivalentSamples':
      'No hay muestras equivalentes suficientes en el mes anterior.',
    'report.comparison.reason.insufficientData':
      'No hay datos suficientes para comparar con el mes anterior.',
    'report.comparison.reason.closedIncomplete':
      'El mes está cerrado pero faltan días o muestras para una comparación fiable.',

    'report.seasonality.empty': 'Sin serie histórica suficiente para leer estacionalidad.',
    'report.seasonality.previousYears':
      'En {month} de años anteriores el índice de actividad medio fue {average} puntos; este mes está un {ratio} {direction}.',
    'report.seasonality.series':
      'Este mes está un {ratio} {direction} de la media de la serie.',
    'report.direction.above': 'por encima',
    'report.direction.below': 'por debajo',

    'report.summary.template.cityTotal':
      'La ciudad acumula {points} puntos de demanda agregada {scope}, con ocupacion media del {occupancy}% sobre {days} dias historicos disponibles.',
    'report.summary.template.demandMove':
      'La demanda {period} se mueve {delta} {comparison} y la ocupacion media se situa en {occupancy}% ({occupancyDelta}).',
    'report.summary.template.default':
      'En {month} estimamos {points} puntos de actividad, con una ocupación media del {occupancy}% y {stations} estaciones activas.',
    'report.summary.template.noData':
      'Todavía no hay datos suficientes para generar el informe de {month}.',
    'report.summary.period.monthly': 'mensual',
    'report.summary.period.weekly': 'semanal',
    'report.summary.scope.month': 'en {month}',
    'report.summary.scope.lastWeek': 'en la última semana',
    'report.summary.scope.days7': 'en 7 días',
    'report.summary.comparison.vsPreviousMonth': 'vs mes previo',
    'report.summary.comparison.vsPreviousWeek': 'vs semana previa',
    'report.summary.noReference': 'sin referencia previa',

    'report.highlight.demandMonth.title': 'Demanda del mes',
    'report.highlight.demandWeek.title': 'Demanda semanal',
    'report.highlight.demand.detail': '{points} puntos {scope} ({delta} {comparison}).',
    'report.highlight.occupancyMonth.title': 'Ocupación media del mes',
    'report.highlight.occupancy.title': 'Ocupación media',
    'report.highlight.occupancy.detail': '{percent}% {scope} ({delta}).',
    'report.highlight.coverage.title': 'Cobertura histórica',
    'report.highlight.coverage.detail':
      '{days} días con datos y {stations} estaciones activas cubiertas.',
    'report.highlight.topStation.title': 'Estación con mayor presion',
    'report.highlight.topStation.detail':
      '{station} lidera el promedio diario de demanda (índice {index}).',
    'report.highlight.weekPattern.title': 'Patrón semanal',
    'report.highlight.weekPattern.weekday':
      'La red rinde más entre semana, con {weekday} puntos medios al día frente a {weekend} en fin de semana.',
    'report.highlight.weekPattern.weekend':
      'La red rinde más en fin de semana, con {weekend} puntos medios al día frente a {weekday} entre semana.',

    'report.recommendation.demandUp':
      'Refuerza la redistribución preventiva para absorber el incremento de demanda {scope}.',
    'report.recommendation.demandDown':
      'Ajusta el despliegue operativo a una demanda más contenida {scope} y prioriza zonas con mayor variabilidad.',
    'report.recommendation.demandStable':
      'Mantener el plan operativo actual con seguimiento diario, ya que la demanda {scope} evoluciona dentro de un rango estable.',
    'report.recommendation.coverage.month': 'del mes',
    'report.recommendation.coverage.selectedMonth': 'en el mes seleccionado',
    'report.recommendation.coverage.period': 'del periodo',
    'report.recommendation.coverage.weekly': 'semanal',
    'report.recommendation.coverage.thisWeek': 'esta semana',
    'report.recommendation.occupancyLow':
      'Hay margen para reforzar disponibilidad de bicicletas en nodos de salida temprana para reducir riesgo de estaciones vacías.',
    'report.recommendation.occupancyHigh':
      'La ocupación media alta sugiere reforzar retirada en estaciones de alta recepcion para evitar saturacion de anclajes.',
    'report.recommendation.occupancyBalanced':
      'La ocupación media se mantiene equilibrada; conviene centrar recursos en estaciones con picos abruptos de demanda.',
    'report.recommendation.monitorStations':
      'Monitoriza diariamente {first} y {second} como puntos de mayor friccion potencial.',
    'report.recommendation.peakHour':
      'Refuerza seguimiento y redistribución en torno a las {hour}:00, la franja con mayor intensidad reciente.',
    'report.recommendation.weekday':
      'Dimensiona el operativo principal para días laborables y reserva ajustes más ligeros para sabados y domingos.',
    'report.recommendation.weekend':
      'Refuerza capacidad y seguimiento en fines de semana, donde la red concentra mayor intensidad media de uso.',

    'report.conclusion.peakDays':
      'Los {days} entre las {range} es cuando la red está más llena ({occupancy} de ocupación media).',
    'report.conclusion.peakSlot':
      'La franja de {range} es la de mayor ocupación media de la red ({occupancy}).',
    'report.conclusion.districtFriction':
      'El barrio con más horas con estaciones vacías o llenas es {district}: {empty} de las horas hubo estaciones vacías (sin bicis) y {full} llenas (sin huecos).',
    'report.conclusion.atypicalDay':
      'El día más atípico fue el {date}, con {usage} uso del habitual · {cause}.',
    'report.conclusion.usage.more': 'más',
    'report.conclusion.usage.less': 'menos',
    'report.conclusion.cause.withLabel': '{kind} ({label})',
    'report.cause.none': 'sin causa identificada',
    'report.cause.holiday': 'Festivo',
    'report.cause.event': 'Evento',
    'report.cause.strike': 'Huelga',
    'report.cause.works': 'Obras',
    'report.cause.weather': 'Meteo adversa',
    'report.cause.unknown': 'Evento',

    'report.holiday.anoNuevo': 'Año Nuevo',
    'report.holiday.diaReyes': 'Día de Reyes',
    'report.holiday.diaTrabajo': 'Día del Trabajo',
    'report.holiday.asuncion': 'Asunción de la Virgen',
    'report.holiday.fiestaNacional': 'Fiesta Nacional',
    'report.holiday.todosSantos': 'Todos los Santos',
    'report.holiday.constitucion': 'Día de la Constitución',
    'report.holiday.inmaculada': 'Inmaculada Concepción',
    'report.holiday.navidad': 'Navidad',
    'report.holiday.juevesSanto': 'Jueves Santo',
    'report.holiday.viernesSanto': 'Viernes Santo',
    'report.holiday.pilar': 'Pilar',
    'report.holiday.festivoLocal': 'Festivo local',

    'report.eventCategory.festivo': 'Festivo',
    'report.eventCategory.evento': 'Evento',
    'report.eventCategory.huelga': 'Huelga',
    'report.eventCategory.obras': 'Obras',
    'report.eventCategory.meteoAdversa': 'Meteo adversa',
    'report.eventCategory.olaCalor': 'Ola de calor',
    'report.eventCategory.alertaCalor': 'Alerta de calor',
    'report.eventCategory.partido': 'Partido',
    'report.eventCategory.concierto': 'Concierto',
    'report.eventCategory.corteTrafico': 'Corte de tráfico',
    'report.eventCategory.vacaciones': 'Vacaciones',
    'report.eventCategory.deporte': 'Deporte',
    'report.eventCategory.especial': 'Especial',
    'report.eventCategory.semanaSanta': 'Semana Santa',
    'report.eventCategory.vacacionesVerano': 'Vacaciones de verano',
    'report.eventCategory.vueltaCurso': 'Vuelta al curso',
    'report.eventCategory.navidad': 'Navidad',

    'report.index.closed.eyebrow': 'Último mes cerrado',
    'report.index.closed.title': 'Informe de {month}',
    'report.index.closed.conclusions': 'Conclusiones del mes',
    'report.index.closed.noConclusions': 'Sin conclusiones destacadas para este mes.',
    'report.index.closed.open': 'Abrir informe cerrado',
    'report.index.provisional.eyebrow': 'Mes en curso',
    'report.index.provisional.title': 'Avance de {month}',
    'report.index.provisional.badge': 'Provisional',
    'report.index.provisional.body': 'Este mes sigue abierto y sus datos pueden cambiar.',
    'report.index.provisional.coverage': '{label} · {covered} de {expected} días con datos',
    'report.index.provisional.open': 'Ver avance provisional',
    'report.index.year.label': 'Año',
    'report.index.year.all': 'Todos los años',
    'report.index.annual.title': 'Evolución anual {year}',
    'report.index.annual.intro': 'Total del mes y media diaria por mes; la variación interanual usa la media diaria para comparar meses de distinta duración.',
    'report.index.annual.total': 'Total del mes',
    'report.index.annual.daily': 'Media diaria',
    'report.index.annual.yoy': 'vs mismo mes del año anterior',
    'report.index.annual.noData': 'Sin serie anual para este año.',
    'report.index.annual.tableCaption': 'Evolución mensual de {year}',
    'report.index.annual.month': 'Mes',
    'report.index.annual.period': 'Periodo',
    'report.index.annual.provisional': 'Provisional',
    'report.index.annual.closed': 'Cerrado',
    'report.index.archive.title': 'Archivo de informes',
    'report.index.archive.filtered': 'Mostrando {count} informes de {year}',
    'report.index.archive.empty': 'No hay informes publicados para este año.',
    'report.index.archive.daily': 'Media diaria: {value} {unit}',
    'report.index.archive.total': 'Total: {value} {unit}',
    'report.index.archive.trend': '{delta} en media diaria vs mes anterior',
    'report.index.archive.provisional': 'Provisional · {covered}/{expected} días',
    'report.index.period': 'Periodo: {period}',
    'report.index.coverage': 'Cobertura: {covered}/{expected} días',

    'report.month.toc.title': 'En este informe',
    'report.month.toc.mobile': 'Contenido del informe',
    'report.month.toc.summary': 'Resumen',
    'report.month.toc.trends': 'Tendencias',
    'report.month.toc.demandFlow': 'Flujo diario',
    'report.month.toc.districts': 'Barrios',
    'report.month.toc.problems': 'Problemas',
    'report.month.toc.redistribution': 'Redistribución',
    'report.month.toc.anomalies': 'Picos anómalos',
    'report.month.toc.conclusions': 'Conclusiones',
    'report.month.toc.events': 'Acontecimientos',
    'report.month.toc.export': 'Descargar',
    'report.month.toc.related': 'Más informes',
    'report.month.adjacent.prev': 'Mes anterior',
    'report.month.adjacent.next': 'Mes siguiente',
    'report.month.adjacent.prevLabel': '← {month}',
    'report.month.adjacent.nextLabel': '{month} →',
    'report.month.related.title': 'Más contenido del informe',
    'report.month.stat.dailyAverage': 'Media diaria',
    'report.month.stat.total': 'Total del mes',
    'report.month.stat.perDay': '{value} {unit}',
    'report.month.stat.coveredOf': '{covered} de {expected} días con datos',
    'report.month.stat.comparisonPeriod': '{delta} vs {period}',
    'report.month.stat.daysWithData': '{covered} de {expected} días',
    'report.month.summary.period': 'Periodo comparado: {period}',
    'report.month.events.noEvents': 'Sin acontecimientos registrados para este mes.',
    'report.month.events.sources': 'Fuentes sin actualizar: {sources}.',
    'report.month.export.menu': 'Descargar',
    'report.month.export.menuLabel': 'Menú de descargas',
    'report.month.export.unavailable': 'Las descargas estarán disponibles cuando el informe tenga datos publicados.',
    'report.month.export.sections': 'Por sección (CSV)',
    'report.month.export.optionPdf': 'PDF del informe',
    'report.month.export.optionCsv': 'CSV completo',
    'report.month.export.optionJson': 'JSON completo',
    'report.month.export.provisionalNote': 'Mes provisional: los datos pueden cambiar.',
    'report.month.export.sectionUnavailable': 'Sin datos en esta sección',
    'report.charts.monthly.denominator': 'Barras: total del mes. La comparación entre meses usa la media diaria para no mezclar meses de 28, 30 o 31 días.',
  },
  en: {
    'report.breadcrumb.home': 'Home',
    'report.breadcrumb.reports': 'Reports',

    'report.index.seo.title': 'Monthly reports for {system} {city} | Historical archive',
    'report.index.seo.description':
      'Archive of monthly reports for {system} {city} with stable links, comparisons and direct access to every published month.',
    'report.index.ld.name': 'Monthly {system} {city} reports',
    'report.index.ld.description':
      'Historical archive of monthly reports for {system} {city} with persistent links by month and access to the filtered dashboard.',
    'report.index.ld.itemListName': 'Monthly reports archive',
    'report.index.ld.itemName': 'Report {month}',

    'report.index.hero.eyebrow': 'Monthly archive',
    'report.index.hero.title': 'Monthly reports for {system} {city}',
    'report.index.hero.intro':
      'See how the network changed each month: activity index, occupancy, active stations and access to the analysis for every period.',
    'report.index.openLatest': 'Open latest report: {month}',
    'report.index.chip.monthsOne': '{count} month published',
    'report.index.chip.monthsOther': '{count} months published',
    'report.index.chip.coverage': '{label} · {covered} of {expected} days available',
    'report.index.chip.trendUp': 'Up',
    'report.index.chip.trendDown': 'Down',
    'report.index.trend.vsSameDays': 'vs same days of the previous month',
    'report.index.trend.vsPreviousMonth': 'vs the previous month',
    'report.index.action.viewMonthlyEvolution': 'View monthly trend',
    'report.index.press.title': 'What changed on a specific date?',
    'report.index.press.body':
      'Compare availability with similar days, check special periods and annual rankings by station and district, and download charts and data to cite.',
    'report.index.press.action': 'Explore the press archive',
    'report.index.dataState.subject': 'the monthly archive',
    'report.index.dataState.description':
      'Monthly reports use the same data as the API and the dashboard. If coverage is missing or data is partial, some months may have no report or incomplete series.',
    'report.index.dataState.action': 'View status',
    'report.index.stat.latest': 'Latest month with a report',
    'report.index.stat.published': 'Published months',
    'report.index.stat.rangeLabel': 'Archive period',
    'report.index.noData': 'No data',
    'report.index.list.title': 'All monthly reports',
    'report.index.list.intro':
      'Here you can browse the {system} {city} history month by month. Each report summarises a specific period and links to its districts, stations and rankings.',
    'report.index.item.title': 'Report {month}',
    'report.index.item.metrics':
      '{index} {units} · occupancy {occupancy} · {stations} stations',
    'report.index.item.fallback': 'Report available to explore that month in detail.',
    'report.index.item.open': 'Open report',
    'report.index.item.occupancyStations': 'Occupancy {occupancy} · {stations} stations',

    'report.month.seo.title': 'Report {month} - {brand}',
    'report.month.seo.description':
      'Monthly report for {system} {city} in {month}: executive summary, trend, districts and recurring service problems.',
    'report.month.ld.headline': '{system} {city} activity in {month}',
    'report.month.ld.description':
      'Monthly report with executive summary, trend, districts and recurring problems of {system} {city} in {month}.',
    'report.month.error.eyebrow': 'Report unavailable',
    'report.month.error.title': 'This monthly report could not be loaded',
    'report.month.error.body':
      'Try reloading in a few minutes or go back to the reports archive to open another period.',
    'report.month.error.back': 'Back to the archive',
    'report.month.error.status': 'View status',
    'report.month.charts.loading': 'Loading charts…',
    'report.month.hero.eyebrow': 'Monthly report',
    'report.month.hero.title': 'Report {month}',
    'report.month.hero.intro':
      'A clear report to understand what happened in the network: how usage evolved, which districts stood out and where problems recurred.',
    'report.month.coverage': '{label} · {covered} of {expected} days available.',
    'report.month.dataState.subject': 'the monthly report',
    'report.month.dataState.description':
      'This report depends on the available historical data. Check the status if you see gaps or partial coverage.',
    'report.month.dataState.action': 'Check status',
    'report.month.events.title': 'Events this month ({count})',
    'report.month.events.partial': 'Partial calendar. Sources not updated: {sources}.',
    'report.month.events.intro':
      'Average daily network occupancy on the dates with samples this month. Coinciding with an event does not prove causality. Select a date to compare incidents.',
    'report.month.events.cityEventLink': 'View event page',
    'report.month.events.noSamples': 'No samples',
    'report.month.events.occupancyOne': '{occupancy} occupancy · {days} day',
    'report.month.events.occupancyOther': '{occupancy} occupancy · {days} days',
    'report.month.eventSource.mayorPregon': 'City Council · opening speech',
    'report.month.eventSource.close': 'Closing',
    'report.month.share.text': 'Report for {system} {city} · {month}',
    'report.month.stat.activityIndex': 'Activity index',
    'report.month.stat.occupancy': 'Average occupancy',
    'report.month.stat.activeStations': 'Active stations',
    'report.month.stat.days': 'Days analysed',
    'report.month.stat.daysOf': 'of {expected} days in the month',
    'report.month.stat.peakHour': 'Peak hour',
    'report.month.stat.anomalies': 'Anomalous peaks',
    'report.month.stat.anomaliesNote': 'days outside the usual range',
    'report.month.stat.vsPreviousMonth': '{delta} vs previous month',
    'report.month.stat.noComparison': 'No comparison available',
    'report.month.action.exploreTitle': 'Keep exploring',
    'report.month.action.analyzeMonth': 'Analyse this month',
    'report.month.action.viewSeries': 'View monthly series',
    'report.month.action.compareDistricts': 'Compare districts',
    'report.month.action.backArchive': 'Back to the archive',
    'report.month.other.title': 'Other reports',
    'report.month.other.empty': 'No other months have been published yet.',
    'report.month.empty.title': 'Report in preparation',
    'report.month.empty.description':
      'This month does not have a published report yet. Reports are generated automatically when there is enough coverage.',

    'report.summary.eyebrow': 'Executive summary',
    'report.summary.title': 'What happened in {month}',
    'report.summary.coverage': '{covered} of {expected} days with data ({label}).',
    'report.summary.noCoverageDays': 'No coverage days recorded.',
    'report.summary.comparison': ' Comparison: {period}.',
    'report.summary.evidence.type': 'Estimated',
    'report.summary.evidence.coverage': '{covered} of {expected} days',
    'report.summary.evidence.text': 'Coverage: {coverage}. Window: {window}.',
    'report.summary.evidence.limitation':
      'Index for comparing activity between months; it is not equivalent to official trips.',
    'report.summary.evidence.methodology': 'Methodology',

    'report.charts.monthly.title': 'Month-by-month trend',
    'report.charts.monthly.intro':
      'Activity index over recent months. Helps identify seasonality (school year, summer, holidays) and compare the month with its surroundings.',
    'report.charts.monthly.empty': 'There is not enough monthly series yet.',
    'report.charts.monthly.tooltip': 'Activity index',
    'report.charts.hourly.title': 'Usage by hour of day',
    'report.charts.hourly.intro':
      'Average network occupancy in each time slot during this month.',
    'report.charts.hourly.empty': 'No hourly history for this month.',
    'report.charts.hourly.tooltip': 'Average occupancy',
    'report.charts.heatmap.title': 'Network heatmap',
    'report.charts.heatmap.intro':
      'Average occupancy by weekday and hour. The lighter the cell, the higher the average occupancy (more full stations and fewer free docks).',
    'report.charts.heatmap.empty': 'Not enough data for the heatmap.',
    'report.charts.heatmap.tooltip': 'Occupancy',
    'report.charts.heatmap.noData': 'No data',
    'report.charts.dayFallback': 'Day',

    'report.weekday.sunday': 'Sunday',
    'report.weekday.monday': 'Monday',
    'report.weekday.tuesday': 'Tuesday',
    'report.weekday.wednesday': 'Wednesday',
    'report.weekday.thursday': 'Thursday',
    'report.weekday.friday': 'Friday',
    'report.weekday.saturday': 'Saturday',
    'report.weekday.short.mon': 'Mon',
    'report.weekday.short.tue': 'Tue',
    'report.weekday.short.wed': 'Wed',
    'report.weekday.short.thu': 'Thu',
    'report.weekday.short.fri': 'Fri',
    'report.weekday.short.sat': 'Sat',
    'report.weekday.short.sun': 'Sun',

    'report.districts.mostActive.title': 'Most active districts',
    'report.districts.mostActive.intro': 'Where the most activity index was concentrated this month.',
    'report.districts.leastActive.title': 'Least used districts',
    'report.districts.leastActive.intro': 'Areas with the lowest estimated activity during the month.',
    'report.districts.undersupplied.title': 'Most undersupplied districts',
    'report.districts.undersupplied.intro':
      'Percentage of hours with empty stations (no bikes) or full stations (no docks) over the total observed.',
    'report.districts.empty': 'Not enough district data for this month.',
    'report.districts.meta': '{stations} stations · average occupancy {occupancy}',
    'report.districts.frictionMetric': '{percent} of hours with issues',
    'report.districts.frictionDetail': '{empty} empty (no bikes) · {full} full (no docks)',

    'report.problems.friction.title': 'Stations with the most failures',
    'report.problems.friction.intro':
      'Most accumulated hours with empty stations (no bikes) or full stations (no docks) during the month.',
    'report.problems.friction.empty': 'No notable friction episodes this month.',
    'report.problems.friction.item':
      '{empty} h empty (no bikes) · {full} h full (no docks) · {rate} of the time',
    'report.problems.morning.title': 'Where it is hardest to find a bike or dock in the morning',
    'report.problems.morning.intro':
      'Stations with the most empty (no bikes) or full (no docks) hours between 07:00 and 10:00.',
    'report.problems.morning.empty': 'No notable morning problems this month.',
    'report.problems.morning.item':
      '{empty} no bikes · {full} no docks · {hours} morning hours',
    'report.problems.episodes.title': 'Longest streaks without service',
    'report.problems.episodes.intro':
      'Duration of the longest continuous periods without bikes (empty) or without docks (full).',
    'report.problems.episodes.empty': 'No critical streaks recorded this month.',
    'report.problems.episodes.item':
      'longest empty streak (no bikes) {empty} · full (no docks) {full} · {count} episodes',

    'report.redistribution.title': 'Redistribution effectiveness',
    'report.redistribution.summary':
      '{rate} of network hours had empty or full stations: {empty} empty (no bikes) and {full} full (no docks), with {rotation} {units}.',
    'report.redistribution.note':
      'The database does not record operator movements; we measure redistribution by its effect: how much movement there is at stations that keep accumulating hours without service.',
    'report.redistribution.empty':
      'No high-turnover station kept notable friction hours this month.',
    'report.redistribution.item': '{rotation} {units} · {rate} out of service',

    'report.anomalies.title': 'Anomalous peaks this month',
    'report.anomalies.empty':
      'No days with clearly unusual usage were detected this month.',
    'report.anomalies.intro':
      'Days with usage far above or below normal for that weekday. They may coincide with holidays, events, strikes, works or severe weather.',
    'report.anomalies.itemDetail': '{demand} {unit} vs {baseline} usual',
    'report.anomalies.noCause': 'no identified cause',

    'report.conclusions.title': 'Practical conclusions',
    'report.conclusions.intro':
      'Readings designed to help you plan trips better, not just to read figures.',
    'report.conclusions.empty': 'There are no conclusions for this month yet.',
    'report.conclusions.highlightsTitle': 'Monthly findings',
    'report.conclusions.highlightsEmpty': 'No standout findings for this month.',
    'report.conclusions.weekPattern.weekday':
      'Weekdays have higher average daily activity ({weekday} {unit}) than weekends ({weekend} {unit}).',
    'report.conclusions.weekPattern.weekend':
      'Weekends have higher average daily activity ({weekend} {unit}) than weekdays ({weekday} {unit}).',

    'report.export.title': 'Export report',
    'report.export.description':
      'Download the full report as PDF, with the same layout and charts you see on this page. You can also download the data as CSV or JSON.',
    'report.export.generating': 'Generating PDF…',
    'report.export.downloadPdf': 'Download PDF',
    'report.export.downloadCsv': 'Download CSV',
    'report.export.downloadJson': 'Download JSON',
    'report.export.bySection': 'Export by section (CSV)',
    'report.export.shareFallback': 'Report for {system} {city} · {month}',
    'report.export.pdfFilename': 'report-{month}.pdf',
    'report.export.section.resumen': 'Summary',
    'report.export.section.tendenciasMensuales': 'Monthly trends',
    'report.export.section.tendenciasDiarias': 'Daily trends',
    'report.export.section.tendenciasHorarias': 'Hourly profile',
    'report.export.section.barrios': 'Districts',
    'report.export.section.problemasFriccion': 'Stations with the most friction',
    'report.export.section.problemasManana': 'Morning friction',
    'report.export.section.problemasEpisodios': 'Longest critical episodes',
    'report.export.section.redistribucion': 'Redistribution',
    'report.export.section.anomalias': 'Anomalous peaks',
    'report.export.section.estacionesTop': 'Most used stations',
    'report.export.section.estacionesMenosUsadas': 'Least used stations',
    'report.export.section.conclusiones': 'Conclusions',
    'report.export.section.hallazgos': 'Findings',
    'report.export.section.recomendaciones': 'Recommendations',

    'report.coverageState.title': 'Coverage status',
    'report.fallback.untranslatedSummary': 'Original summary not translated into English.',
    'report.fallback.untranslatedHighlightTitle': 'Untranslated finding',
    'report.fallback.untranslatedHighlightDetail':
      'Original finding not translated into English.',
    'report.fallback.untranslatedRecommendation':
      'Original recommendation not translated into English.',
    'report.fallback.untranslatedConclusion':
      'Original conclusion not translated into English.',
    'report.fallback.untranslatedSeasonality':
      'Original seasonality note not translated into English.',
    'report.fallback.untranslatedNote': 'Original note not translated into English.',
    'report.fallback.untranslatedComparisonReason':
      'Original comparison note not translated into English.',

    'report.demandFlow.title': 'Daily demand flow',
    'report.demandFlow.intro':
      'Activity index per day to compare intensity, not exact closed trips.',
    'report.demandFlow.window': '{window} · {covered}/{requested} days',
    'report.demandFlow.understand': 'Understand the metric',
    'report.demandFlow.partialSubject': 'the daily curve',
    'report.demandFlow.partialDescription':
      'There is real data for {covered}/{requested} days; the rest is filled with 0 to keep the comparison.',
    'report.demandFlow.stateAction': 'View status',
    'report.demandFlow.noCoverageTitle': 'No daily coverage',
    'report.demandFlow.noDataTitle': 'No demand data',
    'report.demandFlow.noCoverageDescription':
      'There is not yet enough aggregated history to draw this curve.',
    'report.demandFlow.noDataDescription':
      'There is not enough daily series yet to draw demand evolution in this window.',
    'report.demandFlow.widgetHelp': 'Understand this section',

    'report.balance.unknown.headline':
      'There is not a reliable comparison with the previous month yet.',
    'report.balance.up.headline': 'Usage grew by {ratio} compared with {reference}.',
    'report.balance.up.detail':
      'More bikes and docks moved at stations than in the previous month.',
    'report.balance.down.headline': 'Usage fell by {ratio} compared with {reference}.',
    'report.balance.down.detail':
      'Fewer bikes and docks moved at stations than in the previous month.',
    'report.balance.neutral.headline': 'Usage remained stable compared with {reference}.',
    'report.balance.neutral.detail': 'Change of {delta}, within the usual range.',
    'report.reference.previousMonth': 'the previous month',

    'report.coverage.complete': 'complete month',
    'report.coverage.current': 'month in progress',
    'report.coverage.incomplete': 'incomplete period',
    'report.comparison.period.complete': 'complete month',
    'report.comparison.period.current': 'month in progress',
    'report.comparison.period.incomplete': 'incomplete period',
    'report.comparison.period.sameDays': 'same days of the previous month',
    'report.comparison.period.unavailable': 'comparison not available yet',
    'report.comparison.reason.noReference': 'There is no equivalent reference period.',
    'report.comparison.reason.complete':
      'Both months are closed and have complete coverage.',
    'report.comparison.reason.referenceNoDemand':
      'The reference period does not have enough demand.',
    'report.comparison.reason.currentSameDays':
      'Month in progress compared with the same available days of the previous month.',
    'report.comparison.reason.noEquivalentSamples':
      'There are not enough equivalent samples in the previous month.',
    'report.comparison.reason.insufficientData':
      'There is not enough data to compare with the previous month.',
    'report.comparison.reason.closedIncomplete':
      'The month is closed but days or samples are missing for a reliable comparison.',

    'report.seasonality.empty': 'Not enough historical series to read seasonality.',
    'report.seasonality.previousYears':
      'In {month} of previous years the average activity index was {average} points; this month is {ratio} {direction} that level.',
    'report.seasonality.series':
      'This month is {ratio} {direction} the series average.',
    'report.direction.above': 'above',
    'report.direction.below': 'below',

    'report.summary.template.cityTotal':
      'The city accumulated {points} points of aggregated demand {scope}, with average occupancy of {occupancy}% over {days} historical days available.',
    'report.summary.template.demandMove':
      'The {period} demand moved {delta} {comparison} and average occupancy stood at {occupancy}% ({occupancyDelta}).',
    'report.summary.template.default':
      'In {month}, we estimate {points} activity points, with average occupancy of {occupancy}% and {stations} active stations.',
    'report.summary.template.noData':
      'There is not enough data yet to generate the report for {month}.',
    'report.summary.period.monthly': 'monthly',
    'report.summary.period.weekly': 'weekly',
    'report.summary.scope.month': 'in {month}',
    'report.summary.scope.lastWeek': 'in the last week',
    'report.summary.scope.days7': 'in 7 days',
    'report.summary.comparison.vsPreviousMonth': 'vs previous month',
    'report.summary.comparison.vsPreviousWeek': 'vs previous week',
    'report.summary.noReference': 'no previous reference',

    'report.highlight.demandMonth.title': 'Monthly demand',
    'report.highlight.demandWeek.title': 'Weekly demand',
    'report.highlight.demand.detail': '{points} points {scope} ({delta} {comparison}).',
    'report.highlight.occupancyMonth.title': 'Average monthly occupancy',
    'report.highlight.occupancy.title': 'Average occupancy',
    'report.highlight.occupancy.detail': '{percent}% {scope} ({delta}).',
    'report.highlight.coverage.title': 'Historical coverage',
    'report.highlight.coverage.detail':
      '{days} days with data and {stations} active stations covered.',
    'report.highlight.topStation.title': 'Station under the most pressure',
    'report.highlight.topStation.detail':
      '{station} leads the average daily demand (index {index}).',
    'report.highlight.weekPattern.title': 'Weekly pattern',
    'report.highlight.weekPattern.weekday':
      'The network performs better on weekdays, with {weekday} average points per day compared with {weekend} at weekends.',
    'report.highlight.weekPattern.weekend':
      'The network performs better at weekends, with {weekend} average points per day compared with {weekday} on weekdays.',

    'report.recommendation.demandUp':
      'Strengthen preventive redistribution to absorb the demand increase {scope}.',
    'report.recommendation.demandDown':
      'Adjust the operational deployment to more contained demand {scope} and prioritise areas with higher variability.',
    'report.recommendation.demandStable':
      'Maintain the current operational plan with daily monitoring, since demand {scope} is evolving within a stable range.',
    'report.recommendation.coverage.month': 'of the month',
    'report.recommendation.coverage.selectedMonth': 'in the selected month',
    'report.recommendation.coverage.period': 'of the period',
    'report.recommendation.coverage.weekly': 'weekly',
    'report.recommendation.coverage.thisWeek': 'this week',
    'report.recommendation.occupancyLow':
      'There is room to strengthen bike availability at early departure hubs to reduce the risk of empty stations.',
    'report.recommendation.occupancyHigh':
      'High average occupancy suggests strengthening collection at high-reception stations to avoid dock saturation.',
    'report.recommendation.occupancyBalanced':
      'Average occupancy remains balanced; resources should focus on stations with abrupt demand peaks.',
    'report.recommendation.monitorStations':
      'Monitor {first} and {second} daily as points with the highest potential friction.',
    'report.recommendation.peakHour':
      'Strengthen monitoring and redistribution around {hour}:00, the slot with the highest recent intensity.',
    'report.recommendation.weekday':
      'Size the main operation for weekdays and reserve lighter adjustments for Saturdays and Sundays.',
    'report.recommendation.weekend':
      'Strengthen capacity and monitoring at weekends, when the network concentrates higher average usage intensity.',

    'report.conclusion.peakDays':
      'On {days} between {range} the network is fullest ({occupancy} average occupancy).',
    'report.conclusion.peakSlot':
      'The {range} slot has the highest average network occupancy ({occupancy}).',
    'report.conclusion.districtFriction':
      'The district with the most hours with empty or full stations is {district}: {empty} of the time there were empty stations (no bikes) and {full} full stations (no docks).',
    'report.conclusion.atypicalDay':
      'The most atypical day was {date}, with {usage} usage than usual · {cause}.',
    'report.conclusion.usage.more': 'more',
    'report.conclusion.usage.less': 'less',
    'report.conclusion.cause.withLabel': '{kind} ({label})',
    'report.cause.none': 'no identified cause',
    'report.cause.holiday': 'Holiday',
    'report.cause.event': 'Event',
    'report.cause.strike': 'Strike',
    'report.cause.works': 'Works',
    'report.cause.weather': 'Severe weather',
    'report.cause.unknown': 'Event',

    'report.holiday.anoNuevo': "New Year's Day",
    'report.holiday.diaReyes': 'Epiphany',
    'report.holiday.diaTrabajo': 'Labour Day',
    'report.holiday.asuncion': 'Assumption of the Virgin',
    'report.holiday.fiestaNacional': 'National Day',
    'report.holiday.todosSantos': "All Saints' Day",
    'report.holiday.constitucion': 'Constitution Day',
    'report.holiday.inmaculada': 'Immaculate Conception',
    'report.holiday.navidad': 'Christmas',
    'report.holiday.juevesSanto': 'Maundy Thursday',
    'report.holiday.viernesSanto': 'Good Friday',
    'report.holiday.pilar': 'El Pilar',
    'report.holiday.festivoLocal': 'Local holiday',

    'report.eventCategory.festivo': 'Holiday',
    'report.eventCategory.evento': 'Event',
    'report.eventCategory.huelga': 'Strike',
    'report.eventCategory.obras': 'Works',
    'report.eventCategory.meteoAdversa': 'Severe weather',
    'report.eventCategory.olaCalor': 'Heatwave',
    'report.eventCategory.alertaCalor': 'Heat alert',
    'report.eventCategory.partido': 'Match',
    'report.eventCategory.concierto': 'Concert',
    'report.eventCategory.corteTrafico': 'Traffic closure',
    'report.eventCategory.vacaciones': 'Holidays',
    'report.eventCategory.deporte': 'Sport',
    'report.eventCategory.especial': 'Special',
    'report.eventCategory.semanaSanta': 'Holy Week',
    'report.eventCategory.vacacionesVerano': 'Summer holidays',
    'report.eventCategory.vueltaCurso': 'Back to school',
    'report.eventCategory.navidad': 'Christmas',

    'report.index.closed.eyebrow': 'Latest closed month',
    'report.index.closed.title': 'Report for {month}',
    'report.index.closed.conclusions': 'Monthly conclusions',
    'report.index.closed.noConclusions': 'No standout conclusions for this month.',
    'report.index.closed.open': 'Open closed report',
    'report.index.provisional.eyebrow': 'Month in progress',
    'report.index.provisional.title': 'Early view of {month}',
    'report.index.provisional.badge': 'Provisional',
    'report.index.provisional.body': 'This month is still open and its data may change.',
    'report.index.provisional.coverage': '{label} · {covered} of {expected} days with data',
    'report.index.provisional.open': 'View provisional update',
    'report.index.year.label': 'Year',
    'report.index.year.all': 'All years',
    'report.index.annual.title': 'Annual trend {year}',
    'report.index.annual.intro': 'Monthly total and daily average; year-on-year change uses the daily average to compare months of different lengths.',
    'report.index.annual.total': 'Monthly total',
    'report.index.annual.daily': 'Daily average',
    'report.index.annual.yoy': 'vs same month previous year',
    'report.index.annual.noData': 'No annual series for this year.',
    'report.index.annual.tableCaption': 'Monthly trend for {year}',
    'report.index.annual.month': 'Month',
    'report.index.annual.period': 'Period',
    'report.index.annual.provisional': 'Provisional',
    'report.index.annual.closed': 'Closed',
    'report.index.archive.title': 'Report archive',
    'report.index.archive.filtered': 'Showing {count} reports from {year}',
    'report.index.archive.empty': 'No published reports for this year.',
    'report.index.archive.daily': 'Daily average: {value} {unit}',
    'report.index.archive.total': 'Total: {value} {unit}',
    'report.index.archive.trend': '{delta} daily average vs previous month',
    'report.index.archive.provisional': 'Provisional · {covered}/{expected} days',
    'report.index.period': 'Period: {period}',
    'report.index.coverage': 'Coverage: {covered}/{expected} days',

    'report.month.toc.title': 'In this report',
    'report.month.toc.mobile': 'Report contents',
    'report.month.toc.summary': 'Summary',
    'report.month.toc.trends': 'Trends',
    'report.month.toc.demandFlow': 'Daily flow',
    'report.month.toc.districts': 'Districts',
    'report.month.toc.problems': 'Problems',
    'report.month.toc.redistribution': 'Redistribution',
    'report.month.toc.anomalies': 'Anomalous peaks',
    'report.month.toc.conclusions': 'Conclusions',
    'report.month.toc.events': 'Events',
    'report.month.toc.export': 'Download',
    'report.month.toc.related': 'More reports',
    'report.month.adjacent.prev': 'Previous month',
    'report.month.adjacent.next': 'Next month',
    'report.month.adjacent.prevLabel': '← {month}',
    'report.month.adjacent.nextLabel': '{month} →',
    'report.month.related.title': 'More report content',
    'report.month.stat.dailyAverage': 'Daily average',
    'report.month.stat.total': 'Monthly total',
    'report.month.stat.perDay': '{value} {unit}',
    'report.month.stat.coveredOf': '{covered} of {expected} days with data',
    'report.month.stat.comparisonPeriod': '{delta} vs {period}',
    'report.month.stat.daysWithData': '{covered} of {expected} days',
    'report.month.summary.period': 'Comparison period: {period}',
    'report.month.events.noEvents': 'No events recorded for this month.',
    'report.month.events.sources': 'Sources not updated: {sources}.',
    'report.month.export.menu': 'Download',
    'report.month.export.menuLabel': 'Download menu',
    'report.month.export.unavailable': 'Downloads will be available once the report has published data.',
    'report.month.export.sections': 'By section (CSV)',
    'report.month.export.optionPdf': 'Report PDF',
    'report.month.export.optionCsv': 'Full CSV',
    'report.month.export.optionJson': 'Full JSON',
    'report.month.export.provisionalNote': 'Provisional month: data may change.',
    'report.month.export.sectionUnavailable': 'No data in this section',
    'report.charts.monthly.denominator': 'Bars: monthly total. Comparisons between months use the daily average so 28-, 30- and 31-day months are not mixed.',
  },
});

export type ReportMessageKey = keyof typeof reportMessages.es;

export type ReportTranslator = (
  key: ReportMessageKey,
  params?: Record<string, string | number>,
) => string;

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

const REPORT_CATALOGS: Record<Locale, Partial<Record<ReportMessageKey, string>>> = {
  es: reportMessages.es,
  en: reportMessages.en,
};

/** Translates a reports key; a missing English entry falls back to Spanish. */
export function translateReport(
  locale: Locale,
  key: ReportMessageKey,
  params?: Record<string, string | number>,
): string {
  const template = REPORT_CATALOGS[locale][key] ?? reportMessages.es[key];
  return interpolate(template, params);
}

export function createReportTranslator(locale: Locale = DEFAULT_LOCALE): ReportTranslator {
  return (key, params) => translateReport(locale, key, params);
}

const COVERAGE_LABEL_KEYS: Record<string, ReportMessageKey> = {
  'mes completo': 'report.coverage.complete',
  'mes en curso': 'report.coverage.current',
  'periodo incompleto': 'report.coverage.incomplete',
};

const COMPARISON_PERIOD_KEYS: Record<string, ReportMessageKey> = {
  'mes completo': 'report.comparison.period.complete',
  'mes en curso': 'report.comparison.period.current',
  'periodo incompleto': 'report.comparison.period.incomplete',
  'mismos días del mes anterior': 'report.comparison.period.sameDays',
  'comparación no disponible todavía': 'report.comparison.period.unavailable',
};

const COMPARISON_REASON_KEYS: Record<string, ReportMessageKey> = {
  'No hay un periodo de referencia equivalente.': 'report.comparison.reason.noReference',
  'Ambos meses están cerrados y tienen cobertura completa.': 'report.comparison.reason.complete',
  'El periodo de referencia no tiene demanda suficiente.': 'report.comparison.reason.referenceNoDemand',
  'Mes en curso comparado con los mismos días disponibles del mes anterior.':
    'report.comparison.reason.currentSameDays',
  'No hay muestras equivalentes suficientes en el mes anterior.':
    'report.comparison.reason.noEquivalentSamples',
  'No hay datos suficientes para comparar con el mes anterior.': 'report.comparison.reason.insufficientData',
  'El mes está cerrado pero faltan días o muestras para una comparación fiable.':
    'report.comparison.reason.closedIncomplete',
};

const CAUSE_KIND_KEYS: Record<string, ReportMessageKey> = {
  holiday: 'report.cause.holiday',
  event: 'report.cause.event',
  strike: 'report.cause.strike',
  works: 'report.cause.works',
  weather: 'report.cause.weather',
  Festivo: 'report.cause.holiday',
  Evento: 'report.cause.event',
  Huelga: 'report.cause.strike',
  Obras: 'report.cause.works',
  'Meteo adversa': 'report.cause.weather',
};

const HOLIDAY_KEYS: Record<string, ReportMessageKey> = {
  'Año Nuevo': 'report.holiday.anoNuevo',
  'Día de Reyes': 'report.holiday.diaReyes',
  'Día del Trabajo': 'report.holiday.diaTrabajo',
  'Asunción de la Virgen': 'report.holiday.asuncion',
  'Fiesta Nacional': 'report.holiday.fiestaNacional',
  'Todos los Santos': 'report.holiday.todosSantos',
  'Día de la Constitución': 'report.holiday.constitucion',
  'Inmaculada Concepción': 'report.holiday.inmaculada',
  Navidad: 'report.holiday.navidad',
  'Jueves Santo': 'report.holiday.juevesSanto',
  'Viernes Santo': 'report.holiday.viernesSanto',
  Pilar: 'report.holiday.pilar',
  'Festivo local': 'report.holiday.festivoLocal',
};

const EVENT_CATEGORY_KEYS: Record<string, ReportMessageKey> = {
  Festivo: 'report.eventCategory.festivo',
  Evento: 'report.eventCategory.evento',
  Huelga: 'report.eventCategory.huelga',
  Obras: 'report.eventCategory.obras',
  'Meteo adversa': 'report.eventCategory.meteoAdversa',
  'Ola de calor': 'report.eventCategory.olaCalor',
  'Alerta de calor': 'report.eventCategory.alertaCalor',
  Partido: 'report.eventCategory.partido',
  Concierto: 'report.eventCategory.concierto',
  'Corte de tráfico': 'report.eventCategory.corteTrafico',
  Vacaciones: 'report.eventCategory.vacaciones',
  Deporte: 'report.eventCategory.deporte',
  Especial: 'report.eventCategory.especial',
  'Semana Santa': 'report.eventCategory.semanaSanta',
  'Vacaciones de verano': 'report.eventCategory.vacacionesVerano',
  'Vuelta al curso': 'report.eventCategory.vueltaCurso',
  Navidad: 'report.eventCategory.navidad',
};

const SPANISH_WEEKDAY_KEYS: Record<string, ReportMessageKey> = {
  domingo: 'report.weekday.sunday',
  lunes: 'report.weekday.monday',
  martes: 'report.weekday.tuesday',
  miércoles: 'report.weekday.wednesday',
  jueves: 'report.weekday.thursday',
  viernes: 'report.weekday.friday',
  sábado: 'report.weekday.saturday',
  miercoles: 'report.weekday.wednesday',
  sabado: 'report.weekday.saturday',
};

const SPANISH_MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const SPANISH_SHORT_MONTHS: Record<string, number> = {
  ene: 1,
  feb: 2,
  mar: 3,
  abr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  ago: 8,
  sept: 9,
  sep: 9,
  oct: 10,
  nov: 11,
  dic: 12,
};

const INTL_LOCALE: Record<Locale, string> = { es: 'es-ES', en: 'en-GB' };

function normalizeForLookup(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '');
}

export function localizeCoverageLabel(label: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) {
    return label;
  }
  const key = COVERAGE_LABEL_KEYS[label];
  return key ? translateReport(locale, key) : label;
}

export function localizeComparisonPeriodLabel(label: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) {
    return label;
  }
  const key = COMPARISON_PERIOD_KEYS[label];
  return key ? translateReport(locale, key) : label;
}

export function localizeComparisonReason(reason: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) {
    return reason;
  }
  const key = COMPARISON_REASON_KEYS[reason];
  if (key) {
    return translateReport(locale, key);
  }
  return reason.trim().length > 0
    ? translateReport(locale, 'report.fallback.untranslatedComparisonReason')
    : reason;
}

export function localizeServiceCauseKind(kind: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) {
    return kind;
  }
  const key = CAUSE_KIND_KEYS[kind];
  return key ? translateReport(locale, key) : kind;
}

export function localizeServiceCause(
  cause: { kind: string; label: string } | null,
  locale: Locale,
): string | null {
  if (!cause) {
    return null;
  }
  const kind = localizeServiceCauseKind(cause.kind, locale);
  if (locale === DEFAULT_LOCALE) {
    return `${kind} (${cause.label})`;
  }
  const holidayKey = HOLIDAY_KEYS[cause.label];
  const label = holidayKey ? translateReport(locale, holidayKey) : cause.label;
  return translateReport(locale, 'report.conclusion.cause.withLabel', { kind, label });
}

export function localizeReportEventCategory(category: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) {
    return category;
  }
  const key = EVENT_CATEGORY_KEYS[category];
  return key ? translateReport(locale, key) : category;
}

export function localizeReportEventLabel(label: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) {
    return label;
  }
  const key =
    HOLIDAY_KEYS[label] ??
    EVENT_CATEGORY_KEYS[label] ??
    (label === 'Vacaciones de verano'
      ? 'report.eventCategory.vacacionesVerano'
      : label === 'Vuelta al curso'
        ? 'report.eventCategory.vueltaCurso'
        : undefined);
  return key ? translateReport(locale, key) : label;
}

function localizeSpanishMonthPhrase(value: string, locale: Locale, monthKey?: string): string {
  if (locale === DEFAULT_LOCALE) {
    return value;
  }
  const trimmed = value.trim();
  if (monthKey) {
    const spanishFull = formatMonthLabel(monthKey, 'es');
    if (trimmed === spanishFull) {
      return formatMonthLabel(monthKey, locale);
    }
    const [spanishName, year] = spanishFull.split(' de ');
    if (trimmed === spanishName) {
      return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
        month: 'long',
        timeZone: 'UTC',
      }).format(new Date(`${monthKey}-01T00:00:00.000Z`));
    }
    if (trimmed === `${spanishName} de ${year}`) {
      return formatMonthLabel(monthKey, locale);
    }
  }
  const match = /^([a-záéíóú]+) de (\d{4})$/iu.exec(trimmed);
  if (match && match[1] && match[2]) {
    const index = SPANISH_MONTHS.indexOf(normalizeForLookup(match[1]));
    if (index >= 0) {
      const key = `${match[2]}-${String(index + 1).padStart(2, '0')}`;
      return formatMonthLabel(key, locale);
    }
  }
  const single = normalizeForLookup(trimmed);
  const index = SPANISH_MONTHS.indexOf(single);
  if (index >= 0) {
    const date = new Date(Date.UTC(2024, index, 1));
    return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
      month: 'long',
      timeZone: 'UTC',
    }).format(date);
  }
  return value;
}

export function formatReportDateLabel(value: string | Date, locale: Locale = DEFAULT_LOCALE): string {
  if (locale === DEFAULT_LOCALE) {
    return formatDateLabel(value);
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'No data';
  }
  return date.toLocaleDateString(INTL_LOCALE[locale], {
    timeZone: getInstanceTimezone(),
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function translateSpanishDateLabel(label: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) {
    return label;
  }
  const match = /^(\d{1,2})\s+([a-záéíóú]+)\.?\s+(\d{4})$/iu.exec(label.trim());
  if (!match || !match[1] || !match[2] || !match[3]) {
    return label;
  }
  const month = SPANISH_SHORT_MONTHS[normalizeForLookup(match[2])];
  if (!month) {
    return label;
  }
  const iso = `${match[3]}-${String(month).padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  return formatReportDateLabel(`${iso}T00:00:00.000Z`, locale);
}

function translateWeekdayList(value: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) {
    return value;
  }
  const words = value.split(/(\s+|,\s*|\s+y\s+)/).map((word) => {
    const key = SPANISH_WEEKDAY_KEYS[normalizeForLookup(word)];
    if (!key || /^\s+$/u.test(word) || /^,\s*$/u.test(word)) {
      return word;
    }
    return translateReport(locale, key);
  });
  return words.join('').replace(/\s+y\s+/u, ' and ');
}

function localizeSummaryScope(
  scope: string,
  monthKey: string,
  locale: Locale,
  t: ReportTranslator,
): string {
  const trimmed = scope.trim();
  if (trimmed === 'en la última semana') {
    return t('report.summary.scope.lastWeek');
  }
  if (trimmed === 'en 7 días') {
    return t('report.summary.scope.days7');
  }
  if (trimmed.startsWith('en ')) {
    const month = localizeSpanishMonthPhrase(trimmed.slice(3), locale, monthKey);
    return t('report.summary.scope.month', { month });
  }
  return scope;
}

function localizeComparisonScope(scope: string, t: ReportTranslator): string {
  if (scope === 'vs mes previo') {
    return t('report.summary.comparison.vsPreviousMonth');
  }
  if (scope === 'vs semana previa') {
    return t('report.summary.comparison.vsPreviousWeek');
  }
  return scope;
}

function localizeDeltaValue(value: string, t: ReportTranslator): string {
  if (value === 'sin referencia previa') {
    return t('report.summary.noReference');
  }
  return value;
}

function localizeSummary(
  report: MonthlyReport,
  locale: Locale,
  t: ReportTranslator,
): string {
  const summary = report.summary;
  if (!summary) {
    return summary;
  }

  const cityTotal = /^La ciudad acumula (\d+) puntos de demanda agregada (.+?), con ocupaci[oó]n media del (\d+)% sobre (\d+) d[ií]as hist[oó]ricos disponibles\.$/u.exec(
    summary,
  );
  if (cityTotal) {
    return t('report.summary.template.cityTotal', {
      points: cityTotal[1] ?? '',
      scope: localizeSummaryScope(cityTotal[2] ?? '', report.monthKey, locale, t),
      occupancy: cityTotal[3] ?? '',
      days: cityTotal[4] ?? '',
    });
  }

  const demandMove = /^La demanda (mensual|semanal) se mueve (.+?) (vs (?:mes previo|semana previa)) y la ocupaci[oó]n media se sit[uú]a en (\d+)% \((.+?)\)\.$/u.exec(
    summary,
  );
  if (demandMove) {
    return t('report.summary.template.demandMove', {
      period: demandMove[1] === 'mensual' ? t('report.summary.period.monthly') : t('report.summary.period.weekly'),
      delta: localizeDeltaValue(demandMove[2] ?? '', t),
      comparison: localizeComparisonScope(demandMove[3] ?? '', t),
      occupancy: demandMove[4] ?? '',
      occupancyDelta: localizeDeltaValue(demandMove[5] ?? '', t),
    });
  }

  const defaultSummary = /^En (.+?) estimamos (\d+) puntos de actividad, con una ocupaci[oó]n media del (\d+)% y (\d+) estaciones activas\.$/u.exec(
    summary,
  );
  if (defaultSummary) {
    return t('report.summary.template.default', {
      month: localizeSpanishMonthPhrase(defaultSummary[1] ?? '', locale, report.monthKey),
      points: defaultSummary[2] ?? '',
      occupancy: defaultSummary[3] ?? '',
      stations: defaultSummary[4] ?? '',
    });
  }

  const noData = /^Todav[ií]a no hay datos suficientes para generar el informe de (.+?)\.$/u.exec(summary);
  if (noData) {
    return t('report.summary.template.noData', {
      month: localizeSpanishMonthPhrase(noData[1] ?? '', locale, report.monthKey),
    });
  }

  // Unknown stored narrative (for example a hand-written legacy snapshot)
  // must not leak Spanish into English pages nor invent a translation or
  // figures. The original snapshot stays untouched; the English view shows a
  // neutral notice instead.
  if (!summary.trim()) {
    return summary;
  }
  return t('report.fallback.untranslatedSummary');
}

function localizeHighlight(
  item: MonthlyReport['highlights'][number],
  report: MonthlyReport,
  locale: Locale,
  t: ReportTranslator,
): MonthlyReport['highlights'][number] {
  const fallback = (title?: string) => ({
    title: title ?? t('report.fallback.untranslatedHighlightTitle'),
    detail: t('report.fallback.untranslatedHighlightDetail'),
  });

  if (item.title === 'Demanda del mes' || item.title === 'Demanda semanal') {
    const translatedTitle =
      item.title === 'Demanda del mes'
        ? t('report.highlight.demandMonth.title')
        : t('report.highlight.demandWeek.title');
    const match = /^(\d+) puntos (.+?) \((.+?) (vs (?:mes previo|semana previa))\)\.$/u.exec(item.detail);
    if (match) {
      return {
        title: translatedTitle,
        detail: t('report.highlight.demand.detail', {
          points: match[1] ?? '',
          scope: localizeSummaryScope(match[2] ?? '', report.monthKey, locale, t),
          delta: localizeDeltaValue(match[3] ?? '', t),
          comparison: localizeComparisonScope(match[4] ?? '', t),
        }),
      };
    }
    return fallback(translatedTitle);
  }

  if (item.title === 'Ocupación media del mes' || item.title === 'Ocupación media') {
    const translatedTitle =
      item.title === 'Ocupación media del mes'
        ? t('report.highlight.occupancyMonth.title')
        : t('report.highlight.occupancy.title');
    const match = /^(\d+)% (.+?) \((.+?)\)\.$/u.exec(item.detail);
    if (match) {
      return {
        title: translatedTitle,
        detail: t('report.highlight.occupancy.detail', {
          percent: match[1] ?? '',
          scope: localizeSummaryScope(match[2] ?? '', report.monthKey, locale, t),
          delta: localizeDeltaValue(match[3] ?? '', t),
        }),
      };
    }
    return fallback(translatedTitle);
  }

  if (item.title === 'Cobertura histórica') {
    const match = /^(\d+) d[ií]as con datos y (\d+) estaciones activas cubiertas\.$/u.exec(item.detail);
    if (match) {
      return {
        title: t('report.highlight.coverage.title'),
        detail: t('report.highlight.coverage.detail', {
          days: match[1] ?? '',
          stations: match[2] ?? '',
        }),
      };
    }
    return fallback(t('report.highlight.coverage.title'));
  }

  if (item.title === 'Estación con mayor presion' || item.title === 'Estación con mayor presión') {
    const match = /^(.+?) lidera el promedio diario de demanda \(índice (.+?)\)\.$/u.exec(item.detail);
    if (match) {
      return {
        title: t('report.highlight.topStation.title'),
        detail: t('report.highlight.topStation.detail', {
          station: match[1] ?? '',
          index: match[2] ?? '',
        }),
      };
    }
    return fallback(t('report.highlight.topStation.title'));
  }

  if (item.title === 'Patrón semanal') {
    const weekday = /^La red rinde más entre semana, con ([0-9.,]+) puntos medios al día frente a ([0-9.,]+) en fin de semana\.$/u.exec(
      item.detail,
    );
    if (weekday) {
      return {
        title: t('report.highlight.weekPattern.title'),
        detail: t('report.highlight.weekPattern.weekday', {
          weekday: weekday[1] ?? '',
          weekend: weekday[2] ?? '',
        }),
      };
    }
    const weekend = /^La red rinde más en fin de semana, con ([0-9.,]+) puntos medios al día frente a ([0-9.,]+) entre semana\.$/u.exec(
      item.detail,
    );
    if (weekend) {
      return {
        title: t('report.highlight.weekPattern.title'),
        detail: t('report.highlight.weekPattern.weekend', {
          weekend: weekend[1] ?? '',
          weekday: weekend[2] ?? '',
        }),
      };
    }
    return fallback(t('report.highlight.weekPattern.title'));
  }

  // Unknown stored highlight: never leak the Spanish text or invent figures.
  return fallback();
}

function localizeRecommendation(recommendation: string, t: ReportTranslator): string {
  const demandUp = /^Refuerza la redistribución preventiva para absorber el incremento de demanda (del mes|semanal)\.$/u.exec(
    recommendation,
  );
  if (demandUp) {
    return t('report.recommendation.demandUp', {
      scope: demandUp[1] === 'del mes'
        ? t('report.recommendation.coverage.month')
        : t('report.recommendation.coverage.weekly'),
    });
  }

  const demandDown = /^Ajusta el despliegue operativo a una demanda más contenida (en el mes seleccionado|esta semana) y prioriza zonas con mayor variabilidad\.$/u.exec(
    recommendation,
  );
  if (demandDown) {
    return t('report.recommendation.demandDown', {
      scope: demandDown[1] === 'en el mes seleccionado'
        ? t('report.recommendation.coverage.selectedMonth')
        : t('report.recommendation.coverage.thisWeek'),
    });
  }

  const demandStable = /^Mantener el plan operativo actual con seguimiento diario, ya que la demanda (del periodo|semanal) evoluciona dentro de un rango estable\.$/u.exec(
    recommendation,
  );
  if (demandStable) {
    return t('report.recommendation.demandStable', {
      scope: demandStable[1] === 'del periodo'
        ? t('report.recommendation.coverage.period')
        : t('report.recommendation.coverage.weekly'),
    });
  }

  if (recommendation.startsWith('Hay margen para reforzar disponibilidad de bicicletas')) {
    return t('report.recommendation.occupancyLow');
  }
  if (recommendation.startsWith('La ocupación media alta sugiere reforzar retirada')) {
    return t('report.recommendation.occupancyHigh');
  }
  if (recommendation.startsWith('La ocupación media se mantiene equilibrada')) {
    return t('report.recommendation.occupancyBalanced');
  }

  const monitor = /^Monitoriza diariamente (.+?) y (.+?) como puntos de mayor friccion potencial\.$/u.exec(
    recommendation,
  );
  if (monitor) {
    return t('report.recommendation.monitorStations', {
      first: monitor[1] ?? '',
      second: monitor[2] ?? '',
    });
  }

  const peak = /^Refuerza seguimiento y redistribución en torno a las (\d{2}):00, la franja con mayor intensidad reciente\.$/u.exec(
    recommendation,
  );
  if (peak) {
    return t('report.recommendation.peakHour', { hour: peak[1] ?? '' });
  }

  if (recommendation.startsWith('Dimensiona el operativo principal para días laborables')) {
    return t('report.recommendation.weekday');
  }
  if (recommendation.startsWith('Refuerza capacidad y seguimiento en fines de semana')) {
    return t('report.recommendation.weekend');
  }

  if (!recommendation.trim()) {
    return recommendation;
  }
  return t('report.fallback.untranslatedRecommendation');
}

function localizePracticalConclusion(
  conclusion: string,
  locale: Locale,
  t: ReportTranslator,
): string {
  const peakDays = /^Los (.+?) entre las (.+?) es cuando la red está más llena \((.+?) de ocupación media\)\.$/u.exec(
    conclusion,
  );
  if (peakDays) {
    return t('report.conclusion.peakDays', {
      days: translateWeekdayList(peakDays[1] ?? '', locale),
      range: peakDays[2] ?? '',
      occupancy: peakDays[3] ?? '',
    });
  }

  const peakSlot = /^La franja de (.+?) es la de mayor ocupación media de la red \((.+?)\)\.$/u.exec(
    conclusion,
  );
  if (peakSlot) {
    return t('report.conclusion.peakSlot', {
      range: peakSlot[1] ?? '',
      occupancy: peakSlot[2] ?? '',
    });
  }

  const districtFriction = /^El barrio con más horas con estaciones vacías o llenas es (.+?): (.+?) de las horas hubo estaciones vacías \(sin bicis\) y (.+?) llenas \(sin huecos\)\.$/u.exec(
    conclusion,
  );
  if (districtFriction) {
    return t('report.conclusion.districtFriction', {
      district: districtFriction[1] ?? '',
      empty: districtFriction[2] ?? '',
      full: districtFriction[3] ?? '',
    });
  }

  const atypicalDay = /^El día más atípico fue el (.+?), con (más|menos) uso del habitual · (.+?)\.$/u.exec(
    conclusion,
  );
  if (atypicalDay) {
    const causeText = atypicalDay[3] ?? '';
    const causeMatch = /^(Festivo|Evento|Huelga|Obras|Meteo adversa) \((.+)\)$/u.exec(causeText);
    let cause = causeText;
    if (causeMatch) {
      const kind = localizeServiceCauseKind(causeMatch[1] ?? '', locale);
      const holidayKey = HOLIDAY_KEYS[causeMatch[2] ?? ''];
      const label = holidayKey ? translateReport(locale, holidayKey) : (causeMatch[2] ?? '');
      cause = t('report.conclusion.cause.withLabel', { kind, label });
    } else if (causeText === 'sin causa identificada') {
      cause = t('report.cause.none');
    }
    return t('report.conclusion.atypicalDay', {
      date: translateSpanishDateLabel(atypicalDay[1] ?? '', locale),
      usage: atypicalDay[2] === 'más'
        ? t('report.conclusion.usage.more')
        : t('report.conclusion.usage.less'),
      cause,
    });
  }

  if (!conclusion.trim()) {
    return conclusion;
  }
  return t('report.fallback.untranslatedConclusion');
}

function localizeSeasonalityLabel(
  report: MonthlyReport,
  locale: Locale,
  t: ReportTranslator,
): string {
  const { seasonality } = report;
  const month = localizeSpanishMonthPhrase(
    formatMonthLabel(report.monthKey, 'es').replace(/ de \d{4}$/u, ''),
    locale,
    report.monthKey,
  );

  if (
    seasonality.ratioVsPreviousYears !== null &&
    seasonality.previousYearsAvgDemand !== null
  ) {
    return t('report.seasonality.previousYears', {
      month,
      average: formatInteger(seasonality.previousYearsAvgDemand, locale),
      ratio: formatRatioMagnitude(seasonality.ratioVsPreviousYears),
      direction:
        seasonality.ratioVsPreviousYears >= 0
          ? t('report.direction.above')
          : t('report.direction.below'),
    });
  }

  if (seasonality.ratioVsSeries !== null) {
    return t('report.seasonality.series', {
      ratio: formatRatioMagnitude(seasonality.ratioVsSeries),
      direction:
        seasonality.ratioVsSeries >= 0
          ? t('report.direction.above')
          : t('report.direction.below'),
    });
  }

  if (seasonality.label === reportMessages.es['report.seasonality.empty']) {
    return t('report.seasonality.empty');
  }

  // Unknown stored label (e.g. a custom legacy snapshot): English view gets a
  // neutral notice; the original snapshot remains untouched.
  if (!seasonality.label.trim()) {
    return seasonality.label;
  }
  return t('report.fallback.untranslatedSeasonality');
}

function localizeRedistributionNote(note: string, t: ReportTranslator): string {
  if (note === reportMessages.es['report.redistribution.note']) {
    return t('report.redistribution.note');
  }
  if (!note.trim()) {
    return note;
  }
  return t('report.fallback.untranslatedNote');
}

export function buildLocalizedReportBalance(
  input: {
    comparison: MonthlyReportComparison;
    previousMonthKey: string | null;
  },
  locale: Locale = DEFAULT_LOCALE,
): ReportBalance {
  const { comparison, previousMonthKey } = input;
  const t = createReportTranslator(locale);
  const referenceLabel = previousMonthKey
    ? formatMonthLabel(previousMonthKey, locale)
    : t('report.reference.previousMonth');

  if (!comparison.isComparable || comparison.normalizedDemandRatio === null) {
    return {
      tone: 'unknown',
      headline: t('report.balance.unknown.headline'),
      detail: localizeComparisonReason(comparison.reason, locale),
    };
  }

  const ratio = comparison.normalizedDemandRatio;

  if (comparison.trend === 'mejora') {
    return {
      tone: 'up',
      headline: t('report.balance.up.headline', {
        ratio: formatRatioMagnitude(ratio),
        reference: referenceLabel,
      }),
      detail: t('report.balance.up.detail'),
    };
  }

  if (comparison.trend === 'empeora') {
    return {
      tone: 'down',
      headline: t('report.balance.down.headline', {
        ratio: formatRatioMagnitude(ratio),
        reference: referenceLabel,
      }),
      detail: t('report.balance.down.detail'),
    };
  }

  return {
    tone: 'neutral',
    headline: t('report.balance.neutral.headline', { reference: referenceLabel }),
    detail: t('report.balance.neutral.detail', { delta: formatRatioDelta(ratio) }),
  };
}

const LOCALIZED_REPORT_LOCALE = Symbol('localizedReportLocale');
type MarkedMonthlyReport = MonthlyReport & { [LOCALIZED_REPORT_LOCALE]?: Locale };

function markLocalizedReport(report: MonthlyReport, locale: Locale): MonthlyReport {
  Object.defineProperty(report, LOCALIZED_REPORT_LOCALE, {
    value: locale,
    enumerable: false,
    configurable: true,
  });
  return report;
}

function isReportLocalizedTo(report: MonthlyReport, locale: Locale): boolean {
  return (report as MarkedMonthlyReport)[LOCALIZED_REPORT_LOCALE] === locale;
}

export function localizeMonthlyReport(
  report: MonthlyReport,
  locale: Locale = DEFAULT_LOCALE,
): MonthlyReport {
  if (locale === DEFAULT_LOCALE) {
    return report;
  }
  if (isReportLocalizedTo(report, locale)) {
    return report;
  }

  const t = createReportTranslator(locale);

  const comparison = {
    ...report.comparison,
    periodLabel: localizeComparisonPeriodLabel(report.comparison.periodLabel, locale),
    reason: localizeComparisonReason(report.comparison.reason, locale),
  };

  const balance = buildLocalizedReportBalance(
    { comparison: report.comparison, previousMonthKey: report.comparison.previousMonthKey },
    locale,
  );

  return markLocalizedReport(
    {
      ...report,
      comparison,
      balance,
      summary: localizeSummary(report, locale, t),
      highlights: report.highlights.map((item) => localizeHighlight(item, report, locale, t)),
      recommendations: report.recommendations.map((item) =>
        localizeRecommendation(item, t),
      ),
      monthlyConclusions: report.monthlyConclusions.map((item) =>
        localizePracticalConclusion(item, locale, t),
      ),
      seasonality: {
        ...report.seasonality,
        label: localizeSeasonalityLabel(report, locale, t),
      },
      redistribution: {
        ...report.redistribution,
        note: localizeRedistributionNote(report.redistribution.note, t),
      },
    },
    locale,
  );
}

/**
 * Localized payload for direct exports (JSON): unlike the page loader payload,
 * the exported coverage label is already in the requested language because
 * there is no presentation layer to translate it later.
 */
export function localizeMonthlyReportForExport(
  report: MonthlyReport,
  locale: Locale = DEFAULT_LOCALE,
): MonthlyReport {
  if (locale === DEFAULT_LOCALE) {
    return report;
  }
  const localized = localizeMonthlyReport(report, locale);
  const coverage = {
    ...localized.coverage,
    // Exported payloads have no presentation layer, so the label is emitted in
    // the requested language even though the stored schema union is Spanish.
    label: localizeCoverageLabel(
      localized.coverage.label,
      locale,
    ) as MonthlyReport['coverage']['label'],
  };
  return markLocalizedReport({ ...localized, coverage }, locale);
}

/** Labels of the report export sections, localised by section id. */
export const REPORT_EXPORT_SECTION_TITLE_KEYS: Record<string, ReportMessageKey> = {
  resumen: 'report.export.section.resumen',
  'tendencias-mensuales': 'report.export.section.tendenciasMensuales',
  'tendencias-diarias': 'report.export.section.tendenciasDiarias',
  'tendencias-horarias': 'report.export.section.tendenciasHorarias',
  barrios: 'report.export.section.barrios',
  'problemas-friccion': 'report.export.section.problemasFriccion',
  'problemas-manana': 'report.export.section.problemasManana',
  'problemas-episodios': 'report.export.section.problemasEpisodios',
  redistribucion: 'report.export.section.redistribucion',
  anomalias: 'report.export.section.anomalias',
  'estaciones-top': 'report.export.section.estacionesTop',
  'estaciones-menos-usadas': 'report.export.section.estacionesMenosUsadas',
  conclusiones: 'report.export.section.conclusiones',
  hallazgos: 'report.export.section.hallazgos',
  recomendaciones: 'report.export.section.recomendaciones',
};

export function localizeReportExportSectionTitle(
  id: string,
  fallback: string,
  locale: Locale,
): string {
  if (locale === DEFAULT_LOCALE) {
    return fallback;
  }
  const key = REPORT_EXPORT_SECTION_TITLE_KEYS[id];
  return key ? translateReport(locale, key) : fallback;
}

export function localizeReportUnits(locale: Locale) {
  return getActivityIndexUnits(locale);
}

