import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { defineArea } from '@/lib/i18n/messages/define';

/**
 * Copy propia del bloque «Último informe mensual» de la portada.
 * Se mantiene fuera del catálogo compartido para que esta sección pueda
 * integrarse sin editar los mensajes de otras áreas.
 */
export const homeLatestReportMessages = defineArea({
  es: {
    'home.latestReport.kicker': 'Último informe mensual',
    'home.latestReport.title': 'Informe de {month}',
    'home.latestReport.currentMonth': 'Mes actual: {month}',
    'home.latestReport.period': 'Periodo: {period}',
    'home.latestReport.coverage': 'Cobertura: {covered} de {expected} días ({label})',
    'home.latestReport.conclusions': 'Conclusiones del mes',
    'home.latestReport.open': 'Ver informe',
    'home.latestReport.previous': 'Informes anteriores',
    'home.latestReport.previousNav': 'Informes anteriores publicados',
    'home.latestReport.previousItem': 'Informe {month}',
    'home.latestReport.currentMonthLink': 'Ver mes actual',
    'home.latestReport.pdf': 'Descargar PDF',
    'home.latestReport.conclusion.peakSlot':
      'La franja de {range} es la de mayor ocupación media de la red ({occupancy}).',
    'home.latestReport.conclusion.peakDays':
      'Los {days} entre las {range} es cuando la red está más llena ({occupancy} de ocupación media).',
    'home.latestReport.conclusion.districtFriction':
      'El barrio con más horas con estaciones vacías o llenas es {district}: {empty} de las horas hubo estaciones vacías (sin bicis) y {full} llenas (sin huecos).',
    'home.latestReport.conclusion.atypicalDay':
      'El día más atípico fue el {date}, con {usage} uso del habitual · {cause}.',
    'home.latestReport.usage.more': 'más',
    'home.latestReport.usage.less': 'menos',
    'home.latestReport.cause.none': 'sin causa identificada',
    'home.latestReport.cause.holiday': 'Festivo',
    'home.latestReport.cause.event': 'Evento',
    'home.latestReport.cause.strike': 'Huelga',
    'home.latestReport.cause.works': 'Obras',
    'home.latestReport.cause.weather': 'Meteo adversa',
    'home.latestReport.weekday.sunday': 'domingo',
    'home.latestReport.weekday.monday': 'lunes',
    'home.latestReport.weekday.tuesday': 'martes',
    'home.latestReport.weekday.wednesday': 'miércoles',
    'home.latestReport.weekday.thursday': 'jueves',
    'home.latestReport.weekday.friday': 'viernes',
    'home.latestReport.weekday.saturday': 'sábado',
  },
  en: {
    'home.latestReport.kicker': 'Latest monthly report',
    'home.latestReport.title': 'Report for {month}',
    'home.latestReport.currentMonth': 'Current month: {month}',
    'home.latestReport.period': 'Period: {period}',
    'home.latestReport.coverage': 'Coverage: {covered} of {expected} days ({label})',
    'home.latestReport.conclusions': 'Monthly conclusions',
    'home.latestReport.open': 'View report',
    'home.latestReport.previous': 'Previous reports',
    'home.latestReport.previousNav': 'Previously published reports',
    'home.latestReport.previousItem': 'Report {month}',
    'home.latestReport.currentMonthLink': 'View current month',
    'home.latestReport.pdf': 'Download PDF',
    'home.latestReport.conclusion.peakSlot':
      'The {range} slot has the highest average network occupancy ({occupancy}).',
    'home.latestReport.conclusion.peakDays':
      'On {days} between {range} the network is fullest ({occupancy} average occupancy).',
    'home.latestReport.conclusion.districtFriction':
      'The district with the most hours with empty or full stations is {district}: {empty} of the time there were empty stations (no bikes) and {full} full stations (no docks).',
    'home.latestReport.conclusion.atypicalDay':
      'The most atypical day was {date}, with {usage} usage than usual · {cause}.',
    'home.latestReport.usage.more': 'more',
    'home.latestReport.usage.less': 'less',
    'home.latestReport.cause.none': 'no identified cause',
    'home.latestReport.cause.holiday': 'Holiday',
    'home.latestReport.cause.event': 'Event',
    'home.latestReport.cause.strike': 'Strike',
    'home.latestReport.cause.works': 'Works',
    'home.latestReport.cause.weather': 'Severe weather',
    'home.latestReport.weekday.sunday': 'Sunday',
    'home.latestReport.weekday.monday': 'Monday',
    'home.latestReport.weekday.tuesday': 'Tuesday',
    'home.latestReport.weekday.wednesday': 'Wednesday',
    'home.latestReport.weekday.thursday': 'Thursday',
    'home.latestReport.weekday.friday': 'Friday',
    'home.latestReport.weekday.saturday': 'Saturday',
  },
});

export type HomeLatestReportMessageKey = keyof typeof homeLatestReportMessages.es;

export type HomeLatestReportTranslator = (
  key: HomeLatestReportMessageKey,
  params?: Record<string, string | number>,
) => string;

export function translateHomeLatestReport(
  locale: Locale,
  key: HomeLatestReportMessageKey,
  params?: Record<string, string | number>,
): string {
  const template =
    homeLatestReportMessages[locale][key] ?? homeLatestReportMessages.es[key];
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

export function createHomeLatestReportTranslator(
  locale: Locale = DEFAULT_LOCALE,
): HomeLatestReportTranslator {
  return (key, params) => translateHomeLatestReport(locale, key, params);
}
