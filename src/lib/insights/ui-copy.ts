import { formatDateTimeLabel, formatInteger } from '@/lib/format';
import { getInstanceTimezone } from '@/lib/instance-config';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { defineArea } from '@/lib/i18n/messages/define';
import {
  describeInsightVariation,
  formatCoverageSummary,
  formatInsightDay,
  formatInsightMetricValue,
  formatInsightPeriod,
  formatInsightVariation,
} from './copy';
import {
  describeInsightVariationEn,
  formatCoverageSummaryEn,
  formatInsightDayEn,
  formatInsightMetricValueEn,
  formatInsightVariationEn,
} from './copy-en';
import {
  localizeInsightChartFallback,
  localizeInsightRelatedLabelFallback,
  localizeInsightWindowLabelEn,
} from './fallback-copy';
import type {
  Insight,
  InsightChart,
  InsightCoverage,
  InsightMetricUnit,
  InsightRelatedEntity,
  InsightVariationKind,
} from './types';

/**
 * Insight pages dictionary (`src/app/descubre/**`). Kept outside the global
 * message registry so the area can be integrated without touching shared
 * dictionaries; Spanish preserves the original page copy verbatim.
 */
export const insightMessages = defineArea({
  es: {
    'insight.meta.seo.index.baseTitle':
      'Descubrimientos de {system} en {city}: cambios, récords y patrones | {brand}',
    'insight.meta.seo.index.filterTitle':
      '{type} · Descubrimientos de {system} en {city} | {brand}',
    'insight.meta.seo.index.filterDescription':
      '{description} Hallazgos con contexto y método de {system} en {city}.',
    'insight.meta.seo.index.description':
      'Hallazgos automáticos y verificables sobre {system} en {city}: mejoras y caídas por estación, récords de actividad, rachas sin bicis o huecos, patrones horarios y comparaciones mensuales.',
    'insight.meta.seo.detail.notFoundTitle': 'Descubrimiento no encontrado | {brand}',
    'insight.meta.seo.detail.notFoundDescription':
      'No hemos encontrado este descubrimiento de {city}. Consulta el resto de hallazgos publicados.',

    'insight.index.error.title': 'No se pudo cargar Descubrimientos',
    'insight.index.error.body':
      'Intenta de nuevo en unos minutos o consulta los informes mensuales de la red.',
    'insight.action.viewReports': 'Ver informes mensuales',
    'insight.action.viewStatus': 'Ver estado de los datos',
    'insight.action.methodology': 'Metodología del observatorio',
    'insight.action.viewAll': 'Ver todos los descubrimientos',
    'insight.action.viewStations': 'Ver estaciones',
    'insight.action.consultReports': 'Consultar informes mensuales',
    'insight.action.exploreStats': 'Explorar estadísticas',

    'insight.detail.notFound.eyebrow': 'Descubrimientos',
    'insight.detail.notFound.title': 'No encontramos este descubrimiento',
    'insight.detail.notFound.body':
      'No hay ninguna ficha publicada para «{slug}» en {month}. Puede que el mes no tenga datos suficientes, que el hallazgo se haya retirado o que el enlace haya cambiado. Consulta los descubrimientos disponibles del último periodo publicado.',
    'insight.detail.error.eyebrow.temporary': 'Servicio temporalmente no disponible',
    'insight.detail.error.eyebrow.generic': 'Descubrimiento no disponible',
    'insight.detail.error.title.temporary': 'No podemos cargar esta ficha ahora mismo',
    'insight.detail.error.title.generic': 'No se pudo cargar esta ficha',
    'insight.detail.error.body.temporary':
      'El archivo de descubrimientos no responde en este momento. Vuelve a intentarlo en unos minutos.',
    'insight.detail.error.body.generic':
      'La ficha no está disponible o el enlace no es válido. Puedes volver al índice de descubrimientos o consultar los informes mensuales.',
    'insight.detail.error.back': 'Volver a Descubrimientos',

    'insight.breadcrumb.home': 'Inicio',
    'insight.breadcrumb.index': 'Descubrimientos',

    'insight.card.data': 'Dato',
    'insight.card.variation': 'Variación',
    'insight.card.featuredBadge': 'Destacado',
    'insight.card.featuredData': 'Dato destacado',
    'insight.card.period': 'Periodo',
    'insight.card.periodPrefix': 'Periodo:',
    'insight.card.open': 'Ver descubrimiento',
    'insight.card.openFeatured': 'Leer el descubrimiento destacado',
    'insight.entity.network': 'Red de {city}',

    'insight.index.hero.eyebrow': 'Observatorio · Hallazgos explicados',
    'insight.index.hero.title': 'Descubrimientos de {system} en {city}',
    'insight.index.hero.intro':
      'Hallazgos explicados de forma sencilla con los datos mensuales de la red: estaciones que mejoran o caen, récords, rachas sin bicis o huecos, cambios de hora punta y comparaciones entre periodos. Cada ficha indica de qué periodo sale la cifra y cuántos días tienen datos para que puedas leerla con calma.',
    'insight.index.hero.period': 'Periodo analizado: {monthKey}',
    'insight.index.hero.updated': 'Actualizado: {date}',

    'insight.index.degraded.title': 'Datos insuficientes o fuente no disponible',
    'insight.index.degraded.body':
      'No podemos confirmar que los datos estén completos en este momento. Para no mostrar cifras incompletas como si fueran definitivas, esperamos a que la fuente vuelva a responder.',
    'insight.index.degraded.reports': 'Abrir el archivo de informes',
    'insight.index.empty.title': 'Aún no hay descubrimientos con cobertura suficiente',
    'insight.index.empty.body':
      'Antes de publicar un descubrimiento comprobamos que haya suficientes días con datos, estaciones activas y periodos comparables. En {monthKey} todavía no se cumple ese mínimo, así que preferimos no enseñar cifras que parezcan concluyentes sin serlo.',

    'insight.index.filters.aria': 'Filtrar descubrimientos por tipo',
    'insight.index.filters.title': 'Filtrar por tipo',
    'insight.index.filters.body':
      'Los tipos con descubrimientos publicados aparecen con su recuento. Puedes combinar este filtro con categoría y periodo, y compartir la dirección resultante.',
    'insight.index.filters.all': 'Todos ({total})',
    'insight.index.filteredEmpty.title': 'Sin hallazgos de este tipo en {monthKey}',
    'insight.index.filteredEmpty.body':
      'No hay descubrimientos que reúnan los datos mínimos para el filtro seleccionado. Prueba con otro tipo, categoría o periodo, o vuelve a todos los descubrimientos.',

    'insight.index.categories.aria': 'Filtrar descubrimientos por categoría',
    'insight.index.categories.title': 'Filtrar por categoría',
    'insight.index.categories.body':
      'Agrupa los descubrimientos por el tema que explican para encontrar más fácilmente lo que te interesa.',
    'insight.index.categories.all': 'Todas ({total})',
    'insight.category.estaciones': 'Estaciones',
    'insight.category.estaciones.description':
      'Mejoras, caídas y rachas en estaciones concretas.',
    'insight.category.barrios': 'Barrios',
    'insight.category.barrios.description':
      'Cambios de actividad en barrios con estaciones comparables.',
    'insight.category.red': 'Red de bicis',
    'insight.category.red.description':
      'Récords, patrones horarios y comparaciones de la red.',
    'insight.category.calendario': 'Calendario y eventos',
    'insight.category.calendario.description':
      'Días de uso atípico que coinciden con eventos del calendario.',

    'insight.index.periods.aria': 'Filtrar descubrimientos por periodo',
    'insight.index.periods.title': 'Filtrar por periodo',
    'insight.index.periods.body':
      'Elige el mes al que se refieren las cifras. Los periodos cerrados permiten comparar meses completos de distinta duración.',
    'insight.index.periods.all': 'Todos los periodos',

    'insight.index.list.title': 'Más descubrimientos',
    'insight.index.list.body':
      'Mostramos {total} hallazgos variados, sin repetir el destacado y alternando tipos y entidades cuando es posible.',

    'insight.index.guide.title': 'Cómo leer estos datos',
    'insight.index.guide.p1':
      'Cada descubrimiento sale de reglas fijas aplicadas a los datos que ya tenemos. No son titulares inventados ni predicciones: cada cifra corresponde a un periodo concreto y a días con datos.',
    'insight.index.guide.p2':
      'Un descubrimiento puede describir una coincidencia o un cambio, pero no demuestra una relación causa-efecto. Los porcentajes y los puntos porcentuales se muestran por separado, y los días sin datos no se cuentan como cero.',
    'insight.index.guide.p3':
      'Los periodos comparados son equivalentes: cuando ambos meses están completos se usan medias por día con datos, y si el mes sigue abierto se comparan los mismos días del mes anterior. Así no se mezclan meses de 31 y 30 días.',

    'insight.index.related.title': 'Sigue explorando',
    'insight.index.related.stats': 'Estadísticas de la red',
    'insight.index.related.statsDescription':
      'Consulta la actividad, la ocupación y la evolución general.',
    'insight.index.related.methodology': 'Cómo se calculan los datos',
    'insight.index.related.methodologyDescription':
      'Revisa ventanas, fuentes y límites de las métricas.',
    'insight.index.related.reports': 'Archivo de informes',
    'insight.index.related.reportsDescription':
      'Lee el balance mensual completo con exportaciones.',
    'insight.index.related.status': 'Estado de las fuentes',
    'insight.index.related.statusDescription':
      'Comprueba la frescura y la cobertura de los últimos datos.',

    'insight.index.ld.name': 'Descubrimientos de {system} en {city}',
    'insight.index.ld.description':
      'Hallazgos verificables sobre {system} en {city} con contexto y método.',

    'insight.detail.eyebrow': 'Descubrimiento · {monthKey}',
    'insight.detail.all': 'Todos los descubrimientos',
    'insight.detail.provisional.title': 'Lectura provisional',
    'insight.detail.provisional.body':
      'Este hallazgo aún no reúne todos los datos que pedimos para destacarlo, pero lo mostramos con su contexto para que puedas valorarlo.',
    'insight.detail.data': 'Dato destacado',
    'insight.detail.figures.aria': 'Cifras del descubrimiento',
    'insight.detail.unit': 'Unidad: {unit}',
    'insight.detail.variation': 'Variación',
    'insight.detail.reference': 'Referencia',
    'insight.detail.relativeChange': 'Variación relativa',
    'insight.detail.percentagePoints': 'Puntos porcentuales',
    'insight.detail.absoluteDifference': 'Diferencia absoluta',
    'insight.detail.period': 'Periodo',
    'insight.detail.figurePeriod': 'Periodo de la cifra: {period} ({days} días)',
    'insight.detail.variationDenominator':
      'Denominador de la variación: valor de referencia ({value}).',
    'insight.detail.referencePeriod': 'Periodo de referencia: {period}',
    'insight.detail.referencePeriodDays':
      'Periodo de referencia: {period} ({days} días)',
    'insight.detail.periodComparison.body':
      'La cifra principal cubre {expectedDays} días ({coveredDays} con datos) y la referencia {comparisonDays} días. Para no mezclar meses de 31 y 30 días se comparan medias por día con datos o los mismos días, y la variación se divide por el valor de referencia.',
    'insight.detail.periodComparison.noReference':
      'La cifra principal cubre {expectedDays} días ({coveredDays} con datos). Sin un periodo de referencia equivalente no se calcula variación.',
    'insight.detail.interpretation': 'Interpretación',
    'insight.detail.methodology': 'Cobertura y metodología',
    'insight.detail.periodStart': 'Inicio del periodo',
    'insight.detail.periodEnd': 'Fin del periodo',
    'insight.detail.comparisonPeriod': 'Periodo de comparación',
    'insight.detail.dateRange': '{start} a {end}',
    'insight.detail.versions':
      'Versión de metodología: {methodology} · Versión de datos: {data}',
    'insight.detail.relatedEntities': 'Entidades y contexto relacionados',
    'insight.detail.relatedInsights': 'Otros descubrimientos relacionados',
    'insight.detail.limits.title': 'Límites de la lectura',
    'insight.detail.limits.causality':
      'Una coincidencia o un cambio no demuestra que exista una relación de causa y efecto.',
    'insight.detail.limits.trips':
      'Las cifras son estimaciones a partir de datos resumidos; no son viajes oficiales.',
    'insight.detail.limits.missing':
      'Los días sin datos no se cuentan como cero.',
    'insight.detail.limits.coverage':
      'Si faltan días, la lectura es provisional y se indica junto al periodo.',
    'insight.detail.networkContext.title': 'Contexto de la red',
    'insight.detail.networkContext.body':
      'Este descubrimiento forma parte del periodo {monthKey} de {system} en {city}. Puedes ampliar la explicación en el informe mensual o revisar la evolución general de la red.',
    'insight.detail.networkContext.generated': 'Datos actualizados el {date}.',
    'insight.detail.openReport': 'Abrir informe de {monthKey}',
    'insight.detail.stationPage': 'Ficha de la estación {name}',
    'insight.detail.districtPage': 'Ficha del barrio {name}',
    'insight.detail.eventPage': 'Ver ficha del acontecimiento: {title}',
    'insight.detail.reportPage': 'Informe mensual de {monthKey}',
    'insight.detail.sources.title': 'Fuentes y enlaces',
    'insight.detail.sources.body':
      'Datos de {system} en {city}. Puedes comprobar el informe mensual, el método de cálculo, el estado de las fuentes y el resto de estadísticas.',
    'insight.detail.sources.report': 'Informe mensual de {monthKey}',
    'insight.detail.sources.methodology': 'Método de cálculo',
    'insight.detail.sources.status': 'Estado de los datos',
    'insight.detail.sources.stats': 'Todas las estadísticas',

    'insight.chart.current': 'Periodo actual',
    'insight.chart.reference': 'Referencia',
    'insight.chart.aria': '{title}: gráfico de {count} puntos',
    'insight.chart.caption':
      'Gráfico sencillo con los puntos resumidos del periodo. Los valores sin datos no se representan.',
    'insight.chart.details': 'Ver tabla de valores',
    'insight.chart.point': 'Punto',
    'insight.chart.value': 'Valor',
    'insight.chart.tableCaption': 'Tabla de valores de {title}',

    'insight.unit.index': 'índice',
    'insight.unit.ratio': 'proporción',
    'insight.unit.minutes': 'minutos',
    'insight.unit.hour': 'hora',
    'insight.unit.count': 'unidades',

    'insight.format.noData': 'Sin datos',
    'insight.format.noReference': 'Sin referencia equivalente',
    'insight.coverage.summary':
      '{covered} de {expected} días con datos ({percent}%). {readings} mediciones.',
    'insight.coverage.noPeriod':
      'Sin periodo de referencia con días disponibles.',
  },
  en: {
    'insight.meta.seo.index.baseTitle':
      'Discoveries from {system} in {city}: changes, records and patterns | {brand}',
    'insight.meta.seo.index.filterTitle':
      '{type} · Discoveries from {system} in {city} | {brand}',
    'insight.meta.seo.index.filterDescription':
      '{description} Findings with context and method for {system} in {city}.',
    'insight.meta.seo.index.description':
      'Automatic, verifiable findings about {system} in {city}: station gains and declines, activity records, streaks without bikes or free docks, hourly patterns and monthly comparisons.',
    'insight.meta.seo.detail.notFoundTitle': 'Discovery not found | {brand}',
    'insight.meta.seo.detail.notFoundDescription':
      'We could not find this discovery in {city}. Check the other published findings.',

    'insight.index.error.title': 'Could not load Discoveries',
    'insight.index.error.body':
      'Try again in a few minutes or check the network’s monthly reports.',
    'insight.action.viewReports': 'View monthly reports',
    'insight.action.viewStatus': 'View data status',
    'insight.action.methodology': 'Observatory methodology',
    'insight.action.viewAll': 'View all discoveries',
    'insight.action.viewStations': 'View stations',
    'insight.action.consultReports': 'Check monthly reports',
    'insight.action.exploreStats': 'Explore statistics',

    'insight.detail.notFound.eyebrow': 'Discoveries',
    'insight.detail.notFound.title': 'We could not find this discovery',
    'insight.detail.notFound.body':
      'There is no published sheet for “{slug}” in {month}. The month may not have enough data, the finding may have been retired or the link may have changed. Check the discoveries available for the latest published period.',
    'insight.detail.error.eyebrow.temporary': 'Service temporarily unavailable',
    'insight.detail.error.eyebrow.generic': 'Discovery unavailable',
    'insight.detail.error.title.temporary': 'We cannot load this sheet right now',
    'insight.detail.error.title.generic': 'This sheet could not be loaded',
    'insight.detail.error.body.temporary':
      'The discoveries archive is not responding right now. Try again in a few minutes.',
    'insight.detail.error.body.generic':
      'The sheet is unavailable or the link is not valid. You can go back to the discoveries index or check the monthly reports.',
    'insight.detail.error.back': 'Back to Discoveries',

    'insight.breadcrumb.home': 'Home',
    'insight.breadcrumb.index': 'Discoveries',

    'insight.card.data': 'Value',
    'insight.card.variation': 'Change',
    'insight.card.featuredBadge': 'Featured',
    'insight.card.featuredData': 'Key figure',
    'insight.card.period': 'Period',
    'insight.card.periodPrefix': 'Period:',
    'insight.card.open': 'View discovery',
    'insight.card.openFeatured': 'Read the featured discovery',
    'insight.entity.network': 'Network in {city}',

    'insight.index.hero.eyebrow': 'Observatory · Findings explained',
    'insight.index.hero.title': 'Discoveries from {system} in {city}',
    'insight.index.hero.intro':
      'Findings explained simply with the network’s monthly data: stations improving or declining, records, streaks without bikes or free docks, peak-hour changes and comparisons between periods. Each sheet shows which period the figure comes from and how many days have data so you can read it calmly.',
    'insight.index.hero.period': 'Analysed period: {monthKey}',
    'insight.index.hero.updated': 'Updated: {date}',

    'insight.index.degraded.title': 'Insufficient data or source unavailable',
    'insight.index.degraded.body':
      'We cannot confirm that the data is complete right now. To avoid showing incomplete figures as definitive, we wait until the source responds again.',
    'insight.index.degraded.reports': 'Open the reports archive',
    'insight.index.empty.title': 'There are no discoveries with sufficient coverage yet',
    'insight.index.empty.body':
      'Before publishing a discovery we check that there are enough days with data, active stations and comparable periods. In {monthKey} that minimum has not been met yet, so we prefer not to show figures that look conclusive when they are not.',

    'insight.index.filters.aria': 'Filter discoveries by type',
    'insight.index.filters.title': 'Filter by type',
    'insight.index.filters.body':
      'Types with published discoveries appear with their count. You can combine this filter with category and period, and share the resulting address.',
    'insight.index.filters.all': 'All ({total})',
    'insight.index.filteredEmpty.title': 'No findings of this type in {monthKey}',
    'insight.index.filteredEmpty.body':
      'No discoveries meet the minimum data requirements for the selected filter. Try another type, category or period, or go back to all discoveries.',

    'insight.index.categories.aria': 'Filter discoveries by category',
    'insight.index.categories.title': 'Filter by category',
    'insight.index.categories.body':
      'Groups discoveries by the topic they explain so you can find what interests you more easily.',
    'insight.index.categories.all': 'All ({total})',
    'insight.category.estaciones': 'Stations',
    'insight.category.estaciones.description':
      'Gains, declines and streaks at specific stations.',
    'insight.category.barrios': 'Districts',
    'insight.category.barrios.description':
      'Activity changes in districts with comparable stations.',
    'insight.category.red': 'Bike network',
    'insight.category.red.description':
      'Records, hourly patterns and network comparisons.',
    'insight.category.calendario': 'Calendar and events',
    'insight.category.calendario.description':
      'Unusual-use days that coincide with calendar events.',

    'insight.index.periods.aria': 'Filter discoveries by period',
    'insight.index.periods.title': 'Filter by period',
    'insight.index.periods.body':
      'Choose the month the figures refer to. Closed periods let you compare complete months of different length.',
    'insight.index.periods.all': 'All periods',

    'insight.index.list.title': 'More discoveries',
    'insight.index.list.body':
      'Showing {total} varied findings, without repeating the featured one and alternating types and entities where possible.',

    'insight.index.guide.title': 'How to read this data',
    'insight.index.guide.p1':
      'Every discovery comes from fixed rules applied to data we already have. They are not invented headlines or predictions: every figure belongs to a specific period and to days with data.',
    'insight.index.guide.p2':
      'A discovery may describe a coincidence or a change, but it does not prove a cause-and-effect relationship. Percentage changes and percentage points are shown separately, and days without data are never counted as zero.',
    'insight.index.guide.p3':
      'Compared periods are equivalent: when both months are complete, averages per day with data are used; if the month is still open, the same days of the previous month are compared. This avoids mixing 31-day and 30-day months.',

    'insight.index.related.title': 'Keep exploring',
    'insight.index.related.stats': 'Network statistics',
    'insight.index.related.statsDescription':
      'Check activity, occupancy and overall evolution.',
    'insight.index.related.methodology': 'How the data is calculated',
    'insight.index.related.methodologyDescription':
      'Review windows, sources and limits for the metrics.',
    'insight.index.related.reports': 'Reports archive',
    'insight.index.related.reportsDescription':
      'Read the full monthly balance with exports.',
    'insight.index.related.status': 'Source status',
    'insight.index.related.statusDescription':
      'Check freshness and coverage for the latest data.',

    'insight.index.ld.name': 'Discoveries from {system} in {city}',
    'insight.index.ld.description':
      'Verifiable findings about {system} in {city} with context and method.',

    'insight.detail.eyebrow': 'Discovery · {monthKey}',
    'insight.detail.all': 'All discoveries',
    'insight.detail.provisional.title': 'Provisional reading',
    'insight.detail.provisional.body':
      'This finding does not yet meet all the data checks we ask for before highlighting it, but we show it with its context so you can judge it.',
    'insight.detail.data': 'Key figure',
    'insight.detail.figures.aria': 'Discovery figures',
    'insight.detail.unit': 'Unit: {unit}',
    'insight.detail.variation': 'Change',
    'insight.detail.reference': 'Reference',
    'insight.detail.relativeChange': 'Relative change',
    'insight.detail.percentagePoints': 'Percentage points',
    'insight.detail.absoluteDifference': 'Absolute difference',
    'insight.detail.period': 'Period',
    'insight.detail.figurePeriod': 'Figure period: {period} ({days} days)',
    'insight.detail.variationDenominator':
      'Change denominator: reference value ({value}).',
    'insight.detail.referencePeriod': 'Reference period: {period}',
    'insight.detail.referencePeriodDays':
      'Reference period: {period} ({days} days)',
    'insight.detail.periodComparison.body':
      'The main figure covers {expectedDays} days ({coveredDays} with data) and the reference covers {comparisonDays} days. To avoid mixing 31-day and 30-day months, averages per day with data or the same days are compared, and the change is divided by the reference value.',
    'insight.detail.periodComparison.noReference':
      'The main figure covers {expectedDays} days ({coveredDays} with data). Without an equivalent reference period no change is calculated.',
    'insight.detail.interpretation': 'Interpretation',
    'insight.detail.methodology': 'Coverage and methodology',
    'insight.detail.periodStart': 'Period start',
    'insight.detail.periodEnd': 'Period end',
    'insight.detail.comparisonPeriod': 'Comparison period',
    'insight.detail.dateRange': '{start} to {end}',
    'insight.detail.versions':
      'Methodology version: {methodology} · Data version: {data}',
    'insight.detail.relatedEntities': 'Related entities and context',
    'insight.detail.relatedInsights': 'Other related discoveries',
    'insight.detail.limits.title': 'Limits of this reading',
    'insight.detail.limits.causality':
      'A coincidence or a change does not show that there is a cause-and-effect relationship.',
    'insight.detail.limits.trips':
      'Figures are estimates based on summary data; they are not official trips.',
    'insight.detail.limits.missing':
      'Days without data are not counted as zero.',
    'insight.detail.limits.coverage':
      'If days are missing, the reading is provisional and this is stated next to the period.',
    'insight.detail.networkContext.title': 'Network context',
    'insight.detail.networkContext.body':
      'This discovery is part of the {monthKey} period for {system} in {city}. You can expand the explanation in the monthly report or review the network’s overall evolution.',
    'insight.detail.networkContext.generated': 'Data updated on {date}.',
    'insight.detail.openReport': 'Open report for {monthKey}',
    'insight.detail.stationPage': 'Station page: {name}',
    'insight.detail.districtPage': 'District page: {name}',
    'insight.detail.eventPage': 'View event page: {title}',
    'insight.detail.reportPage': 'Monthly report for {monthKey}',
    'insight.detail.sources.title': 'Sources and links',
    'insight.detail.sources.body':
      'Data for {system} in {city}. You can check the monthly report, the calculation method, the source status and the other statistics.',
    'insight.detail.sources.report': 'Monthly report for {monthKey}',
    'insight.detail.sources.methodology': 'Calculation method',
    'insight.detail.sources.status': 'Data status',
    'insight.detail.sources.stats': 'All statistics',

    'insight.chart.current': 'Current period',
    'insight.chart.reference': 'Reference',
    'insight.chart.aria': '{title}: chart with {count} points',
    'insight.chart.caption':
      'Simple chart with the period’s summary points. Values without data are not shown.',
    'insight.chart.details': 'View value table',
    'insight.chart.point': 'Point',
    'insight.chart.value': 'Value',
    'insight.chart.tableCaption': 'Value table for {title}',

    'insight.unit.index': 'index',
    'insight.unit.ratio': 'ratio',
    'insight.unit.minutes': 'minutes',
    'insight.unit.hour': 'hour',
    'insight.unit.count': 'count',

    'insight.format.noData': 'No data',
    'insight.format.noReference': 'No comparable reference',
    'insight.coverage.summary':
      '{covered} of {expected} days with data ({percent}%). {readings} readings.',
    'insight.coverage.noPeriod': 'No reference period with available days.',
  },
});

export type InsightMessageKey = keyof typeof insightMessages.es;
export type InsightMessageParams = Record<string, string | number>;
export type InsightTranslator = (
  key: InsightMessageKey,
  params?: InsightMessageParams
) => string;

const CATALOGS: Record<Locale, Partial<Record<InsightMessageKey, string>>> = {
  es: insightMessages.es,
  en: insightMessages.en,
};

function interpolate(template: string, params?: InsightMessageParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder
  );
}

export function translateInsight(
  locale: Locale,
  key: InsightMessageKey,
  params?: InsightMessageParams
): string {
  const template = CATALOGS[locale][key] ?? insightMessages.es[key];
  return interpolate(template, params);
}

export function createInsightTranslator(
  locale: Locale = DEFAULT_LOCALE
): InsightTranslator {
  return (key, params) => translateInsight(locale, key, params);
}

const INTL_LOCALE: Record<Locale, string> = { es: 'es-ES', en: 'en-US' };

export function formatInsightDateTimeLabel(
  value: string | Date,
  locale: Locale = DEFAULT_LOCALE
): string {
  if (locale === 'es') {
    return formatDateTimeLabel(value);
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return translateInsight(locale, 'insight.format.noData');
  }
  return date.toLocaleString(INTL_LOCALE[locale], {
    timeZone: getInstanceTimezone(),
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatInsightPeriodLocalized(
  insight: Pick<Insight, 'periodStart' | 'periodEnd'>,
  locale: Locale = DEFAULT_LOCALE
): string {
  if (locale === 'es') {
    return formatInsightPeriod(insight);
  }
  const start = new Date(insight.periodStart);
  const end = new Date(insight.periodEnd);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '';
  const startDay = insight.periodStart.slice(0, 10);
  const endDay = insight.periodEnd.slice(0, 10);
  if (startDay === endDay) return formatInsightDayEn(startDay);
  return translateInsight(locale, 'insight.detail.dateRange', {
    start: formatInsightDayEn(startDay),
    end: formatInsightDayEn(endDay),
  });
}

export function formatInsightDayLocalized(
  day: string,
  locale: Locale = DEFAULT_LOCALE
): string {
  return locale === 'es' ? formatInsightDay(day) : formatInsightDayEn(day);
}

export function formatInsightMetricValueLocalized(
  value: number | null | undefined,
  unit: InsightMetricUnit,
  locale: Locale = DEFAULT_LOCALE
): string {
  return locale === 'es'
    ? formatInsightMetricValue(value, unit)
    : formatInsightMetricValueEn(value, unit);
}

export function formatInsightVariationLocalized(
  input: {
    variation: number | null | undefined;
    variationKind: InsightVariationKind;
    unit?: InsightMetricUnit;
  },
  locale: Locale = DEFAULT_LOCALE
): string {
  return locale === 'es'
    ? formatInsightVariation(input)
    : formatInsightVariationEn(input);
}

export function describeInsightVariationLocalized(
  input: {
    variation: number | null | undefined;
    variationKind: InsightVariationKind;
    unit?: InsightMetricUnit;
  },
  locale: Locale = DEFAULT_LOCALE
): string {
  return locale === 'es'
    ? describeInsightVariation(input)
    : describeInsightVariationEn(input);
}

export function formatCoverageSummaryLocalized(
  coverage: InsightCoverage,
  locale: Locale = DEFAULT_LOCALE
): string {
  return locale === 'es'
    ? formatCoverageSummary(coverage)
    : formatCoverageSummaryEn(coverage);
}

export function getInsightUnitLabel(
  locale: Locale,
  unit: InsightMetricUnit
): string {
  return translateInsight(locale, `insight.unit.${unit}` as InsightMessageKey);
}

export function localizeInsightChart(
  insight: Pick<Insight, 'chart'> &
    Partial<Pick<Insight, 'type' | 'metric'>>,
  locale: Locale = DEFAULT_LOCALE
): InsightChart | null {
  if (!insight.chart) return null;
  if (locale === 'es') return insight.chart;
  return localizeInsightChartFallback(insight);
}

export function localizeInsightWindowLabel(
  insight: Pick<Insight, 'windowLabel' | 'copyEn'> &
    Partial<
      Pick<
        Insight,
        'type' | 'comparisonStart' | 'comparisonEnd' | 'periodEnd' | 'chart'
      >
    >,
  locale: Locale = DEFAULT_LOCALE
): string | null {
  if (locale === 'es') return insight.windowLabel;
  const copyEnWindow = insight.copyEn?.windowLabel;
  if (typeof copyEnWindow === 'string' && copyEnWindow.trim()) {
    return copyEnWindow;
  }
  return localizeInsightWindowLabelEn(insight);
}

export function localizeInsightRelatedLabel(
  related: InsightRelatedEntity,
  locale: Locale = DEFAULT_LOCALE
): string {
  if (locale === 'es') return related.label;
  if (related.labelEn) return related.labelEn;
  if (
    related.kind === 'report' &&
    /^\d{4}-(0[1-9]|1[0-2])$/u.test(related.id)
  ) {
    return translateInsight(locale, 'insight.detail.reportPage', {
      monthKey: related.id,
    });
  }
  return localizeInsightRelatedLabelFallback(related);
}

export function formatInsightCount(value: number, locale: Locale = DEFAULT_LOCALE): string {
  return formatInteger(value, locale);
}
