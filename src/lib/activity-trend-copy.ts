import type { Locale } from '@/lib/i18n/locales';

/**
 * Mensajes propios de `ActivityTrend` (es/en). No se añaden al diccionario
 * compartido para que la sección pueda evolucionar sin tocar archivos comunes.
 */
const esMessages = {
  'activityTrend.kicker': 'Ritmo diario de la red',
  'activityTrend.title': 'Actividad diaria estimada',
  'activityTrend.subtitle':
    'Índice de actividad de {system} en {city} por día natural. Estima el movimiento a partir de cambios agregados; no cuenta viajes reales.',
  'activityTrend.range.label': 'Ventana temporal',
  'activityTrend.range.7': '7 días',
  'activityTrend.range.30': '30 días',
  'activityTrend.range.90': '90 días',
  'activityTrend.range.all': 'Todo',
  'activityTrend.loading': 'Cargando actividad diaria…',
  'activityTrend.error.title': 'No se pudo cargar la actividad diaria',
  'activityTrend.error.description':
    'El resto de la portada sigue disponible. Puedes reintentar o abrir la evolución completa de la red.',
  'activityTrend.error.retry': 'Reintentar',
  'activityTrend.empty.title': 'Todavía no hay actividad diaria suficiente',
  'activityTrend.empty.description':
    'Cuando exista al menos un día completo con muestras verás aquí la serie diaria estimada.',
  'activityTrend.windowEmpty':
    'No hay días con datos en esta ventana. Prueba con un rango más amplio.',
  'activityTrend.stats.average': 'Media',
  'activityTrend.stats.max': 'Máximo',
  'activityTrend.stats.min': 'Mínimo',
  'activityTrend.stats.variation': 'Variación',
  'activityTrend.stats.variationVs': 'vs. periodo equivalente anterior',
  'activityTrend.stats.noEquivalent': 'Sin periodo equivalente',
  'activityTrend.stats.completeDays': '{count} días completos',
  'activityTrend.stats.onlyComplete':
    'Media, máximo, mínimo y variación calculados solo con días completos.',
  'activityTrend.chart.title': 'Actividad diaria estimada ({range})',
  'activityTrend.chart.desc':
    'Barras por día natural. Las barras tenues con borde discontinuo marcan días incompletos; las marcas discontinuas en la base indican ausencia de datos, que no se cuenta como cero.',
  'activityTrend.chart.aria':
    'Gráfico de actividad diaria estimada en {city} ({range}): media {average}; máximo {max}; mínimo {min}. Días incompletos: {incomplete}. Días sin datos: {missing}.',
  'activityTrend.chart.legend.complete': 'Día completo',
  'activityTrend.chart.legend.incomplete': 'Día incompleto',
  'activityTrend.chart.legend.missing': 'Sin datos (no es cero)',
  'activityTrend.chart.table.summary': 'Ver datos del gráfico',
  'activityTrend.chart.table.caption': 'Actividad diaria estimada ({range})',
  'activityTrend.chart.table.day': 'Día',
  'activityTrend.chart.table.activity': 'Actividad',
  'activityTrend.chart.table.status': 'Estado',
  'activityTrend.chart.table.complete': 'Completo',
  'activityTrend.chart.table.incomplete': 'Incompleto',
  'activityTrend.chart.table.missing': 'Sin datos',
  'activityTrend.notice.incomplete':
    'Días incompletos: {count}. Se excluyen de la media, máximo, mínimo y variación.',
  'activityTrend.notice.missing':
    'Días sin datos: {count}. No se cuentan como cero.',
  'activityTrend.notice.complete':
    'Sin días incompletos ni ausencias en la ventana seleccionada.',
  'activityTrend.link.evolution': 'Ver evolución de la red',
} as const;

type ActivityTrendMessageKey = keyof typeof esMessages;

const enMessages: Record<ActivityTrendMessageKey, string> = {
  'activityTrend.kicker': 'Daily network pace',
  'activityTrend.title': 'Estimated daily activity',
  'activityTrend.subtitle':
    'Activity index for {system} in {city} by calendar day. It estimates movement from aggregated changes; it does not count real trips.',
  'activityTrend.range.label': 'Time window',
  'activityTrend.range.7': '7 days',
  'activityTrend.range.30': '30 days',
  'activityTrend.range.90': '90 days',
  'activityTrend.range.all': 'All',
  'activityTrend.loading': 'Loading daily activity…',
  'activityTrend.error.title': 'Daily activity could not be loaded',
  'activityTrend.error.description':
    'The rest of the homepage is still available. You can retry or open the full network evolution.',
  'activityTrend.error.retry': 'Retry',
  'activityTrend.empty.title': 'Not enough daily activity yet',
  'activityTrend.empty.description':
    'Once at least one complete day with samples exists, the estimated daily series will appear here.',
  'activityTrend.windowEmpty':
    'There are no days with data in this window. Try a wider range.',
  'activityTrend.stats.average': 'Average',
  'activityTrend.stats.max': 'Maximum',
  'activityTrend.stats.min': 'Minimum',
  'activityTrend.stats.variation': 'Change',
  'activityTrend.stats.variationVs': 'vs. equivalent previous period',
  'activityTrend.stats.noEquivalent': 'No equivalent period',
  'activityTrend.stats.completeDays': '{count} complete days',
  'activityTrend.stats.onlyComplete':
    'Average, maximum, minimum and change use complete days only.',
  'activityTrend.chart.title': 'Estimated daily activity ({range})',
  'activityTrend.chart.desc':
    'Bars by calendar day. Faded bars with a dashed border mark incomplete days; dashed marks on the baseline indicate missing data, which is never counted as zero.',
  'activityTrend.chart.aria':
    'Estimated daily activity chart in {city} ({range}): average {average}; maximum {max}; minimum {min}. Incomplete days: {incomplete}. Days without data: {missing}.',
  'activityTrend.chart.legend.complete': 'Complete day',
  'activityTrend.chart.legend.incomplete': 'Incomplete day',
  'activityTrend.chart.legend.missing': 'No data (not zero)',
  'activityTrend.chart.table.summary': 'Show chart data',
  'activityTrend.chart.table.caption': 'Estimated daily activity ({range})',
  'activityTrend.chart.table.day': 'Day',
  'activityTrend.chart.table.activity': 'Activity',
  'activityTrend.chart.table.status': 'Status',
  'activityTrend.chart.table.complete': 'Complete',
  'activityTrend.chart.table.incomplete': 'Incomplete',
  'activityTrend.chart.table.missing': 'No data',
  'activityTrend.notice.incomplete':
    'Incomplete days: {count}. They are excluded from the average, maximum, minimum and change.',
  'activityTrend.notice.missing':
    'Days without data: {count}. They are not counted as zero.',
  'activityTrend.notice.complete':
    'No incomplete days or gaps in the selected window.',
  'activityTrend.link.evolution': 'View network evolution',
};

export const activityTrendMessages = {
  es: esMessages,
  en: enMessages,
} as const;

export type { ActivityTrendMessageKey };

const INTL_LOCALE: Record<Locale, string> = { es: 'es-ES', en: 'en-US' };

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) {
    return template;
  }

  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

export function formatActivityTrendMessage(
  locale: Locale,
  key: ActivityTrendMessageKey,
  params?: Record<string, string | number>,
): string {
  const catalog = locale === 'en' ? enMessages : esMessages;
  return interpolate(catalog[key] ?? esMessages[key], params);
}

export function formatActivityTrendDay(
  day: string,
  locale: Locale,
  includeYear = false,
): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    return day;
  }

  return date.toLocaleDateString(INTL_LOCALE[locale], {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  });
}
