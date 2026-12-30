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
      '{description} Hallazgos con cobertura y metodología de {system} en {city}.',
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
      'No hay ninguna ficha publicada para «{slug}» en {month}. Puede que el mes no tenga datos suficientes, que el hallazgo se haya retirado, que el enlace haya cambiado o que pertenezca a un periodo fuera de la ventana pública; consulta los descubrimientos disponibles del último periodo publicado.',
    'insight.detail.error.eyebrow.temporary': 'Servicio temporalmente no disponible',
    'insight.detail.error.eyebrow.generic': 'Descubrimiento no disponible',
    'insight.detail.error.title.temporary': 'No podemos cargar esta ficha ahora mismo',
    'insight.detail.error.title.generic': 'No se pudo cargar esta ficha',
    'insight.detail.error.body.temporary':
      'El catálogo o el archivo de descubrimientos no responde en este momento. Vuelve a intentarlo en unos minutos.',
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

    'insight.index.hero.eyebrow': 'Observatorio · Hallazgos automáticos',
    'insight.index.hero.title': 'Descubrimientos de {system} en {city}',
    'insight.index.hero.intro':
      'Hallazgos deterministas calculados a partir de los agregados mensuales de la red: estaciones que mejoran o caen, récords, rachas sin bicis o huecos, cambios de hora punta y comparaciones interanuales. Cada ficha muestra su periodo, cobertura y metodología para que puedas interpretarla con prudencia.',
    'insight.index.hero.period': 'Periodo analizado: {monthKey}',
    'insight.index.hero.updated': 'Actualizado: {date}',

    'insight.index.degraded.title': 'Datos insuficientes o fuente no disponible',
    'insight.index.degraded.body':
      'No podemos confirmar la cobertura de los agregados en este momento. Para no publicar hallazgos incompletos, esta página no muestra descubrimientos hasta que la fuente vuelva a responder.',
    'insight.index.degraded.reports': 'Abrir el archivo de informes',
    'insight.index.empty.title': 'Aún no hay descubrimientos con cobertura suficiente',
    'insight.index.empty.body':
      'El motor aplica una puerta de calidad antes de publicar: exige días con muestras, estaciones activas y periodos equivalentes. En {monthKey} no se ha superado ese umbral, así que preferimos no mostrar cifras que parezcan concluyentes sin serlo.',

    'insight.index.filters.aria': 'Filtrar descubrimientos por tipo',
    'insight.index.filters.title': 'Filtrar por tipo',
    'insight.index.filters.body':
      'Los tipos con hallazgos publicados aparecen con su recuento. Las vistas filtradas no se indexan para evitar duplicados.',
    'insight.index.filters.all': 'Todos ({total})',
    'insight.index.filteredEmpty.title': 'Sin hallazgos de este tipo en {monthKey}',
    'insight.index.filteredEmpty.body':
      'No hay descubrimientos que superen la puerta de calidad para el filtro seleccionado. Prueba con otro tipo o vuelve a todos los descubrimientos.',

    'insight.index.guide.title': 'Cómo leer estos datos',
    'insight.index.guide.p1':
      'Los descubrimientos se calculan con reglas deterministas sobre agregados existentes. No son titulares generados libremente ni predicciones: cada cifra procede de un periodo concreto y de días con muestras.',
    'insight.index.guide.p2':
      'Un hallazgo puede describir una coincidencia o un cambio, pero no demuestra una relación causal. Las variaciones en porcentaje y los puntos porcentuales se muestran por separado, y los días sin datos nunca se cuentan como cero.',
    'insight.index.guide.p3':
      'Los periodos comparados son equivalentes: meses completos se normalizan por días con muestras y los meses en curso se comparan con los mismos días del mes anterior. Los meses se normalizan por duración para evitar mezclar 28, 30 o 31 días.',

    'insight.index.ld.name': 'Descubrimientos de {system} en {city}',
    'insight.index.ld.description':
      'Hallazgos verificables sobre {system} en {city} con cobertura y metodología.',

    'insight.detail.eyebrow': 'Descubrimiento · {monthKey}',
    'insight.detail.all': 'Todos los descubrimientos',
    'insight.detail.provisional.title': 'Lectura provisional',
    'insight.detail.provisional.body':
      'Este hallazgo no cumple todos los criterios de cobertura o relevancia para indexarse, pero lo mostramos con su contexto para que la lectura sea transparente.',
    'insight.detail.data': 'Dato destacado',
    'insight.detail.unit': 'Unidad: {unit}',
    'insight.detail.variation': 'Variación',
    'insight.detail.reference': 'Referencia',
    'insight.detail.relativeChange': 'Variación relativa',
    'insight.detail.percentagePoints': 'Puntos porcentuales',
    'insight.detail.absoluteDifference': 'Diferencia absoluta',
    'insight.detail.period': 'Periodo',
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
    'insight.detail.networkContext.title': 'Contexto de la red',
    'insight.detail.networkContext.body':
      'Este descubrimiento pertenece al periodo {monthKey} del catálogo de {system} en {city}. Puedes ampliar el contexto en el informe mensual o revisar la evolución general de la red.',
    'insight.detail.networkContext.generated': 'Catálogo generado el {date}.',
    'insight.detail.openReport': 'Abrir informe de {monthKey}',
    'insight.detail.stationPage': 'Ficha de la estación {name}',
    'insight.detail.districtPage': 'Ficha del barrio {name}',
    'insight.detail.eventPage': 'Ver ficha del acontecimiento: {title}',
    'insight.detail.reportPage': 'Informe mensual de {monthKey}',

    'insight.chart.current': 'Periodo actual',
    'insight.chart.reference': 'Referencia',
    'insight.chart.aria': '{title}: gráfico de {count} puntos',
    'insight.chart.caption':
      'Gráfico ligero generado en el servidor con los puntos agregados del periodo. Los valores sin muestras no se representan.',

    'insight.unit.index': 'índice',
    'insight.unit.ratio': 'proporción',
    'insight.unit.minutes': 'minutos',
    'insight.unit.hour': 'hora',
    'insight.unit.count': 'unidades',

    'insight.format.noData': 'Sin datos',
    'insight.format.noReference': 'Sin referencia equivalente',
  },
  en: {
    'insight.meta.seo.index.baseTitle':
      'Discoveries from {system} in {city}: changes, records and patterns | {brand}',
    'insight.meta.seo.index.filterTitle':
      '{type} · Discoveries from {system} in {city} | {brand}',
    'insight.meta.seo.index.filterDescription':
      '{description} Findings with coverage and methodology for {system} in {city}.',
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
      'There is no published sheet for “{slug}” in {month}. The month may not have enough data, the finding may have been retired, the link may have changed or it may belong to a period outside the public window; check the discoveries available for the latest published period.',
    'insight.detail.error.eyebrow.temporary': 'Service temporarily unavailable',
    'insight.detail.error.eyebrow.generic': 'Discovery unavailable',
    'insight.detail.error.title.temporary': 'We cannot load this sheet right now',
    'insight.detail.error.title.generic': 'This sheet could not be loaded',
    'insight.detail.error.body.temporary':
      'The discoveries catalogue or archive is not responding right now. Try again in a few minutes.',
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

    'insight.index.hero.eyebrow': 'Observatory · Automatic findings',
    'insight.index.hero.title': 'Discoveries from {system} in {city}',
    'insight.index.hero.intro':
      'Deterministic findings calculated from the network’s monthly aggregates: stations improving or declining, records, streaks without bikes or free docks, peak-hour changes and year-on-year comparisons. Each sheet shows its period, coverage and methodology so you can read it with caution.',
    'insight.index.hero.period': 'Analysed period: {monthKey}',
    'insight.index.hero.updated': 'Updated: {date}',

    'insight.index.degraded.title': 'Insufficient data or source unavailable',
    'insight.index.degraded.body':
      'We cannot confirm the coverage of the aggregates right now. To avoid publishing incomplete findings, this page shows no discoveries until the source responds again.',
    'insight.index.degraded.reports': 'Open the reports archive',
    'insight.index.empty.title': 'There are no discoveries with sufficient coverage yet',
    'insight.index.empty.body':
      'The engine applies a quality gate before publishing: it requires days with samples, active stations and equivalent periods. In {monthKey} that threshold has not been met, so we prefer not to show figures that look conclusive without being so.',

    'insight.index.filters.aria': 'Filter discoveries by type',
    'insight.index.filters.title': 'Filter by type',
    'insight.index.filters.body':
      'Types with published findings appear with their count. Filtered views are not indexed to avoid duplicates.',
    'insight.index.filters.all': 'All ({total})',
    'insight.index.filteredEmpty.title': 'No findings of this type in {monthKey}',
    'insight.index.filteredEmpty.body':
      'No discoveries pass the quality gate for the selected filter. Try another type or go back to all discoveries.',

    'insight.index.guide.title': 'How to read this data',
    'insight.index.guide.p1':
      'Discoveries are calculated with deterministic rules over existing aggregates. They are not freely generated headlines or predictions: every figure comes from a specific period and from days with samples.',
    'insight.index.guide.p2':
      'A finding may describe a coincidence or a change, but it does not prove a causal relationship. Percentage changes and percentage points are shown separately, and days without data are never counted as zero.',
    'insight.index.guide.p3':
      'Compared periods are equivalent: complete months are normalised by days with samples and months in progress are compared with the same days of the previous month. Months are normalised by length to avoid mixing 28, 30 or 31 days.',

    'insight.index.ld.name': 'Discoveries from {system} in {city}',
    'insight.index.ld.description':
      'Verifiable findings about {system} in {city} with coverage and methodology.',

    'insight.detail.eyebrow': 'Discovery · {monthKey}',
    'insight.detail.all': 'All discoveries',
    'insight.detail.provisional.title': 'Provisional reading',
    'insight.detail.provisional.body':
      'This finding does not meet all coverage or relevance criteria to be indexed, but we show it with its context so the reading is transparent.',
    'insight.detail.data': 'Key figure',
    'insight.detail.unit': 'Unit: {unit}',
    'insight.detail.variation': 'Change',
    'insight.detail.reference': 'Reference',
    'insight.detail.relativeChange': 'Relative change',
    'insight.detail.percentagePoints': 'Percentage points',
    'insight.detail.absoluteDifference': 'Absolute difference',
    'insight.detail.period': 'Period',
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
    'insight.detail.networkContext.title': 'Network context',
    'insight.detail.networkContext.body':
      'This discovery belongs to the {monthKey} period of the {system} catalogue in {city}. You can expand the context in the monthly report or review the network’s overall evolution.',
    'insight.detail.networkContext.generated': 'Catalogue generated on {date}.',
    'insight.detail.openReport': 'Open report for {monthKey}',
    'insight.detail.stationPage': 'Station page: {name}',
    'insight.detail.districtPage': 'District page: {name}',
    'insight.detail.eventPage': 'View event page: {title}',
    'insight.detail.reportPage': 'Monthly report for {monthKey}',

    'insight.chart.current': 'Current period',
    'insight.chart.reference': 'Reference',
    'insight.chart.aria': '{title}: chart with {count} points',
    'insight.chart.caption':
      'Lightweight chart generated on the server from the period’s aggregated points. Values without samples are not plotted.',

    'insight.unit.index': 'index',
    'insight.unit.ratio': 'ratio',
    'insight.unit.minutes': 'minutes',
    'insight.unit.hour': 'hour',
    'insight.unit.count': 'count',

    'insight.format.noData': 'No data',
    'insight.format.noReference': 'No comparable reference',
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
