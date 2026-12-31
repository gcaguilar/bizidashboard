import type { RelatedContentLink } from '@/components/layout/interior';
import { formatDecimal } from '@/lib/format';
import type { Locale } from '@/lib/i18n/locales';
import { appRoutes } from '@/lib/routes';
import { getInstanceTimezone } from '@/lib/instance-config';
import {
  formatHourLabel,
  type HourlyPatternsModel,
  type HourlyPeriodDays,
} from './hourly-model';

export type HourlyQuestion = {
  id: string;
  question: string;
  answer: string;
};

export type HourlyCopy = {
  eyebrow: string;
  updatedAt: (date: string) => string;
  periodLabel: string;
  periodOptions: Record<HourlyPeriodDays, string>;
  periodNote: string;
  noData: string;
  partialTitle: string;
  partialBody: (observed: string, expected: string) => string;
  emptyTitle: string;
  emptyBody: string;
  coverageTitle: string;
  coverageObserved: (observed: string, expected: string) => string;
  coverageWindow: (first: string, last: string) => string;
  coverageStations: (count: string) => string;
  coverageSamples: (count: string) => string;
  coverageHeatmap: (cells: string, total: string) => string;
  coverageMissingWindow: string;
  dayTypeLabel: string;
  dayTypes: { all: string; weekday: string; weekend: string };
  metricLabel: string;
  metrics: { availability: string; activity: string };
  metricDescriptions: { availability: string; activity: string };
  hourlyTitle: string;
  hourlyDescription: string;
  hourlyAria: (dayType: string, metric: string) => string;
  hourlyLegend: { occupancy: string; bikes: string; anchors: string; activity: string };
  hourlyEmpty: string;
  tableTitle: string;
  tableCaption: string;
  tableHeaders: {
    hour: string;
    occupancy: string;
    bikes: string;
    anchors: string;
    activity: string;
    samples: string;
  };
  heatmapTitle: string;
  heatmapDescription: string;
  heatmapCaption: (metric: string) => string;
  heatmapDayHeader: string;
  heatmapLow: string;
  heatmapHigh: string;
  heatmapNoData: string;
  heatmapCellAria: (day: string, hour: string, metric: string, value: string) => string;
  heatmapCellNoDataAria: (day: string, hour: string) => string;
  scaleAvailability: (value: string) => string;
  scaleActivity: (value: string) => string;
  metricPeakActivity: string;
  metricPeakBikes: string;
  metricCoverage: string;
  questionsTitle: string;
  questionsIntro: string;
  questions: {
    activity: string;
    bikes: string;
    anchors: string;
    weekend: string;
    difference: string;
  };
  activityAnswer: (hour: string, value: string) => string;
  bikesAnswer: (hour: string, value: string) => string;
  anchorsAnswer: (hour: string, value: string) => string;
  weekendAnswer: (
    weekdayDemand: string,
    weekendDemand: string,
    weekdayPeak: string,
    weekendPeak: string,
  ) => string;
  weekendInsufficient: string;
  differenceAnswer: string;
  activityUnit: string;
  stationsTitle: string;
  stationsIntro: string;
  activityStationsTitle: string;
  riskStationsTitle: string;
  stationActivityDetail: (activity: string, occupancy: string) => string;
  stationRiskDetail: (empty: string, full: string) => string;
  stationEmpty: string;
  fallbackTitle: string;
  fallbackStatsTitle: string;
  fallbackItemsTitle: string;
  relatedTitle: string;
  related: {
    evolution: { label: string; description: string };
    stations: { label: string; description: string };
    districts: { label: string; description: string };
    methodology: { label: string; description: string };
  };
  methodologyTitle: string;
  methodologyNotes: readonly string[];
  faqTitle: string;
  ctaMap: string;
  ctaStations: string;
};

const ES_COPY: HourlyCopy = {
  eyebrow: 'Patrones horarios',
  updatedAt: (date) => `Actualizado ${date}`,
  periodLabel: 'Periodo',
  periodOptions: { 7: '7 días', 14: '14 días', 30: '30 días' },
  periodNote: 'Ventana móvil terminada en la última muestra horaria disponible.',
  noData: 'Sin datos suficientes',
  partialTitle: 'Cobertura parcial',
  partialBody: (observed, expected) =>
    `Hay ${observed} días con observaciones dentro de la ventana de ${expected}. Las horas o celdas sin muestras suficientes se dejan vacías.`,
  emptyTitle: 'Todavía no hay histórico horario suficiente',
  emptyBody:
    'No hay muestras horarias suficientes para describir la red en esta ventana. Consulta la disponibilidad actual o revisa el estado de los datos.',
  coverageTitle: 'Cobertura real de esta lectura',
  coverageObserved: (observed, expected) => `${observed} de ${expected} días con datos`,
  coverageWindow: (first, last) => `Observaciones: ${first} → ${last}`,
  coverageStations: (count) => `${count} estaciones con muestras`,
  coverageSamples: (count) => `${count} muestras horarias`,
  coverageHeatmap: (cells, total) => `${cells} de ${total} celdas del mapa semanal`,
  coverageMissingWindow: 'Sin observaciones en esta ventana',
  dayTypeLabel: 'Tipo de día',
  dayTypes: { all: 'Todos los días', weekday: 'Laborables', weekend: 'Fin de semana' },
  metricLabel: 'Métrica',
  metrics: { availability: 'Disponibilidad', activity: 'Actividad' },
  metricDescriptions: {
    availability: 'Bicis y huecos disponibles de media, y ocupación respecto a la capacidad.',
    activity: 'Índice de actividad estimado por variación de bicis y huecos. No son viajes oficiales.',
  },
  hourlyTitle: 'Perfil de las 24 horas',
  hourlyDescription:
    'Cada punto es la media de las observaciones horarias de la ventana. Las horas sin muestras suficientes quedan como huecos, no como cero.',
  hourlyAria: (dayType, metric) => `Gráfico de 24 horas. ${dayType}. ${metric}`,
  hourlyLegend: {
    occupancy: 'Ocupación',
    bikes: 'Bicis disponibles',
    anchors: 'Huecos libres',
    activity: 'Actividad estimada',
  },
  hourlyEmpty: 'Sin horas fiables para esta combinación.',
  tableTitle: 'Ver tabla de datos horarios',
  tableCaption: 'Media por hora de las observaciones disponibles en la ventana seleccionada',
  tableHeaders: {
    hour: 'Hora',
    occupancy: 'Ocupación',
    bikes: 'Bicis',
    anchors: 'Huecos',
    activity: 'Actividad',
    samples: 'Muestras',
  },
  heatmapTitle: 'Mapa de calor semanal',
  heatmapDescription:
    'Día de la semana × hora local. Solo se colorean las celdas con muestras suficientes; las demás indican cobertura insuficiente.',
  heatmapCaption: (metric) => `Mapa de calor semanal por hora local. Métrica: ${metric}.`,
  heatmapDayHeader: 'Día',
  heatmapLow: 'Menos',
  heatmapHigh: 'Más',
  heatmapNoData: 'Sin datos suficientes',
  heatmapCellAria: (day, hour, metric, value) => `${day} a las ${hour}: ${metric}, ${value}`,
  heatmapCellNoDataAria: (day, hour) => `${day} a las ${hour}: sin datos suficientes`,
  scaleAvailability: (value) => `${value} de ocupación`,
  scaleActivity: (value) => `${value} de actividad media`,
  metricPeakActivity: 'Hora de más actividad',
  metricPeakBikes: 'Hora con más bicis',
  metricCoverage: 'Cobertura de la ventana',
  questionsTitle: 'Preguntas que responde este horario',
  questionsIntro:
    'Respuestas calculadas con las muestras de esta ventana. Si falta cobertura en una franja, se indica en lugar de completarla.',
  questions: {
    activity: '¿A qué hora se mueve más la red?',
    bikes: '¿Cuándo hay más bicicletas disponibles?',
    anchors: '¿Cuándo es más fácil encontrar un hueco libre?',
    weekend: '¿Cambia el fin de semana respecto a los laborables?',
    difference: '¿Qué diferencia hay entre actividad y disponibilidad?',
  },
  activityAnswer: (hour, value) =>
    `La franja con mayor actividad estimada es ${hour}, con ${value} de índice medio. Es una estimación de rotación, no un recuento de viajes.`,
  bikesAnswer: (hour, value) =>
    `La media de bicis disponibles alcanza su máximo a las ${hour}, con ${value} bicis por estación.`,
  anchorsAnswer: (hour, value) =>
    `La media de huecos libres alcanza su máximo a las ${hour}, con ${value} huecos por estación.`,
  weekendAnswer: (weekdayDemand, weekendDemand, weekdayPeak, weekendPeak) =>
    `La actividad media estimada es ${weekdayDemand} en laborables y ${weekendDemand} en fin de semana. La hora punta media es ${weekdayPeak} entre semana y ${weekendPeak} en fin de semana.`,
  weekendInsufficient:
    'No hay muestras suficientes en ambos tipos de día para comparar laborables y fin de semana sin inventar diferencias.',
  differenceAnswer:
    'La disponibilidad mira cuántas bicis y huecos hay y qué ocupación alcanza la estación. La actividad estima cuánto cambian las bicis y los huecos entre mínimos y máximos de cada franja; sirve para comparar ritmo, no para contar viajes.',
  activityUnit: 'índice',
  stationsTitle: 'Estaciones para consultar',
  stationsIntro:
    'Selección calculada con las mismas muestras horarias de la ventana. Abre una estación para ver su estado actual y su histórico.',
  activityStationsTitle: 'Con más actividad estimada',
  riskStationsTitle: 'Con más registros sin bicis o sin huecos',
  stationActivityDetail: (activity, occupancy) =>
    `Actividad media ${activity} · ocupación ${occupancy}`,
  stationRiskDetail: (empty, full) =>
    `${empty} de los registros sin bicis · ${full} sin huecos`,
  stationEmpty: 'Todavía no hay estaciones con muestras suficientes en esta ventana.',
  fallbackTitle: 'Mientras no haya histórico horario',
  fallbackStatsTitle: 'Resumen de disponibilidad actual',
  fallbackItemsTitle: 'Estaciones con más ocupación ahora',
  relatedTitle: 'Sigue explorando',
  related: {
    evolution: {
      label: 'Evolución de la red',
      description: 'Reproduce día a día cómo cambia cada estación en el mapa.',
    },
    stations: {
      label: 'Directorio de estaciones',
      description: 'Consulta bicis, huecos y actividad por estación.',
    },
    districts: {
      label: 'Barrios',
      description: 'Compara disponibilidad y fiabilidad entre zonas de la ciudad.',
    },
    methodology: {
      label: 'Metodología',
      description: 'Cómo se calculan los índices y qué límites tienen.',
    },
  },
  methodologyTitle: 'Cómo leer estos datos',
  methodologyNotes: [
    'Los agregados se agrupan por hora y día de la semana en la zona horaria local de la instancia, no en UTC.',
    'Los periodos son ventanas móviles de 7, 14 o 30 días hasta la última muestra; no son meses naturales.',
    'Actividad es la media de la variación entre mínimo y máximo de bicis y huecos por fila horaria. No equivale a viajes.',
    'Disponibilidad se describe con bicis, huecos y ocupación media; una celda sin muestras suficientes permanece vacía.',
  ],
  faqTitle: 'Preguntas frecuentes sobre horarios',
  ctaMap: 'Abrir mapa avanzado',
  ctaStations: 'Buscar estaciones',
};

const EN_COPY: HourlyCopy = {
  eyebrow: 'Hourly patterns',
  updatedAt: (date) => `Updated ${date}`,
  periodLabel: 'Period',
  periodOptions: { 7: '7 days', 14: '14 days', 30: '30 days' },
  periodNote: 'Rolling window ending at the latest available hourly sample.',
  noData: 'Not enough data',
  partialTitle: 'Partial coverage',
  partialBody: (observed, expected) =>
    `${observed} days have observations inside the ${expected}-day window. Hours or cells without enough samples are left empty.`,
  emptyTitle: 'Not enough hourly history yet',
  emptyBody:
    'There are not enough hourly samples to describe the network in this window. Check current availability or review data status.',
  coverageTitle: 'Actual coverage of this reading',
  coverageObserved: (observed, expected) => `${observed} of ${expected} days with data`,
  coverageWindow: (first, last) => `Observations: ${first} → ${last}`,
  coverageStations: (count) => `${count} stations with samples`,
  coverageSamples: (count) => `${count} hourly samples`,
  coverageHeatmap: (cells, total) => `${cells} of ${total} weekly heatmap cells`,
  coverageMissingWindow: 'No observations in this window',
  dayTypeLabel: 'Day type',
  dayTypes: { all: 'All days', weekday: 'Weekdays', weekend: 'Weekends' },
  metricLabel: 'Metric',
  metrics: { availability: 'Availability', activity: 'Activity' },
  metricDescriptions: {
    availability: 'Average available bikes and docks, and occupancy relative to capacity.',
    activity: 'Estimated activity index from bike and dock variation. Not official trips.',
  },
  hourlyTitle: '24-hour profile',
  hourlyDescription:
    'Each point averages the hourly observations in the window. Hours without enough samples stay as gaps, never as zero.',
  hourlyAria: (dayType, metric) => `24-hour chart. ${dayType}. ${metric}`,
  hourlyLegend: {
    occupancy: 'Occupancy',
    bikes: 'Available bikes',
    anchors: 'Free docks',
    activity: 'Estimated activity',
  },
  hourlyEmpty: 'No reliable hours for this combination.',
  tableTitle: 'View hourly data table',
  tableCaption: 'Hourly averages from available observations in the selected window',
  tableHeaders: {
    hour: 'Hour',
    occupancy: 'Occupancy',
    bikes: 'Bikes',
    anchors: 'Docks',
    activity: 'Activity',
    samples: 'Samples',
  },
  heatmapTitle: 'Weekly heatmap',
  heatmapDescription:
    'Weekday × local hour. Only cells with enough samples are coloured; the rest show insufficient coverage.',
  heatmapCaption: (metric) => `Weekly heatmap by local hour. Metric: ${metric}.`,
  heatmapDayHeader: 'Day',
  heatmapLow: 'Less',
  heatmapHigh: 'More',
  heatmapNoData: 'Not enough data',
  heatmapCellAria: (day, hour, metric, value) => `${day} at ${hour}: ${metric}, ${value}`,
  heatmapCellNoDataAria: (day, hour) => `${day} at ${hour}: not enough data`,
  scaleAvailability: (value) => `${value} occupancy`,
  scaleActivity: (value) => `${value} average activity`,
  metricPeakActivity: 'Busiest hour',
  metricPeakBikes: 'Hour with most bikes',
  metricCoverage: 'Window coverage',
  questionsTitle: 'Questions this schedule answers',
  questionsIntro:
    'Answers computed from samples in this window. Missing coverage is stated instead of being filled in.',
  questions: {
    activity: 'When does the network move the most?',
    bikes: 'When are the most bikes available?',
    anchors: 'When is it easiest to find a free dock?',
    weekend: 'Do weekends differ from weekdays?',
    difference: 'What is the difference between activity and availability?',
  },
  activityAnswer: (hour, value) =>
    `The highest estimated activity slot is ${hour}, with an average index of ${value}. This estimates turnover, not trips.`,
  bikesAnswer: (hour, value) =>
    `Average available bikes peak at ${hour}, with ${value} bikes per station.`,
  anchorsAnswer: (hour, value) =>
    `Average free docks peak at ${hour}, with ${value} docks per station.`,
  weekendAnswer: (weekdayDemand, weekendDemand, weekdayPeak, weekendPeak) =>
    `Average estimated activity is ${weekdayDemand} on weekdays and ${weekendDemand} on weekends. Average peak hour is ${weekdayPeak} on weekdays and ${weekendPeak} on weekends.`,
  weekendInsufficient:
    'There are not enough samples for both day types to compare weekdays and weekends without inventing differences.',
  differenceAnswer:
    'Availability looks at how many bikes and docks exist and how full a station is. Activity estimates how much bikes and docks change between minimum and maximum in each slot; it compares rhythm, not actual trips.',
  activityUnit: 'index',
  stationsTitle: 'Stations to explore',
  stationsIntro:
    'Selection computed from the same hourly samples in this window. Open a station for its current status and history.',
  activityStationsTitle: 'Highest estimated activity',
  riskStationsTitle: 'Most records without bikes or docks',
  stationActivityDetail: (activity, occupancy) =>
    `Average activity ${activity} · occupancy ${occupancy}`,
  stationRiskDetail: (empty, full) =>
    `${empty} of records without bikes · ${full} without docks`,
  stationEmpty: 'There are no stations with enough samples in this window yet.',
  fallbackTitle: 'While there is no hourly history',
  fallbackStatsTitle: 'Current availability summary',
  fallbackItemsTitle: 'Stations with highest occupancy now',
  relatedTitle: 'Keep exploring',
  related: {
    evolution: {
      label: 'Network evolution',
      description: 'Replay day by day how each station changes on the map.',
    },
    stations: {
      label: 'Station directory',
      description: 'Check bikes, docks and activity by station.',
    },
    districts: {
      label: 'Districts',
      description: 'Compare availability and reliability across city areas.',
    },
    methodology: {
      label: 'Methodology',
      description: 'How indices are calculated and what their limits are.',
    },
  },
  methodologyTitle: 'How to read this data',
  methodologyNotes: [
    'Aggregates are grouped by hour and weekday in the instance local time zone, not UTC.',
    'Periods are rolling 7, 14 or 30-day windows ending at the latest sample; they are not calendar months.',
    'Activity is the average variation between minimum and maximum bikes and docks per hourly row. It does not equal trips.',
    'Availability is described with average bikes, docks and occupancy; a cell without enough samples stays empty.',
  ],
  faqTitle: 'Frequently asked questions about schedules',
  ctaMap: 'Open advanced map',
  ctaStations: 'Search stations',
};

export function getHourlyCopy(locale: Locale): HourlyCopy {
  return locale === 'en' ? EN_COPY : ES_COPY;
}

export function buildHourlyQuestions(
  model: HourlyPatternsModel,
  copy: HourlyCopy,
  locale: Locale,
): HourlyQuestion[] {
  const summary = model.summary;
  const activityHour =
    summary.peakActivityHour === null
      ? copy.noData
      : formatHourLabel(summary.peakActivityHour);
  const activityValue =
    summary.peakActivityValue === null
      ? copy.noData
      : `${formatDecimal(summary.peakActivityValue, locale)} ${copy.activityUnit}`;
  const bikesHour =
    summary.peakBikesHour === null ? copy.noData : formatHourLabel(summary.peakBikesHour);
  const bikesValue =
    summary.peakBikesValue === null
      ? copy.noData
      : `${formatDecimal(summary.peakBikesValue, locale)}`;
  const anchorsHour =
    summary.peakAnchorsHour === null ? copy.noData : formatHourLabel(summary.peakAnchorsHour);
  const anchorsValue =
    summary.peakAnchorsValue === null
      ? copy.noData
      : `${formatDecimal(summary.peakAnchorsValue, locale)}`;

  const weekday = model.byDayType.find((entry) => entry.dayType === 'weekday');
  const weekend = model.byDayType.find((entry) => entry.dayType === 'weekend');
  const weekendAnswer =
    weekday?.avgDemand != null && weekend?.avgDemand != null
      ? copy.weekendAnswer(
          formatDecimal(weekday.avgDemand, locale),
          formatDecimal(weekend.avgDemand, locale),
          weekday.peakDemandHour === null ? copy.noData : formatHourLabel(weekday.peakDemandHour),
          weekend.peakDemandHour === null ? copy.noData : formatHourLabel(weekend.peakDemandHour),
        )
      : copy.weekendInsufficient;

  return [
    {
      id: 'activity',
      question: copy.questions.activity,
      answer:
        summary.peakActivityHour === null
          ? copy.noData
          : copy.activityAnswer(activityHour, activityValue),
    },
    {
      id: 'bikes',
      question: copy.questions.bikes,
      answer:
        summary.peakBikesHour === null
          ? copy.noData
          : copy.bikesAnswer(bikesHour, bikesValue),
    },
    {
      id: 'anchors',
      question: copy.questions.anchors,
      answer:
        summary.peakAnchorsHour === null
          ? copy.noData
          : copy.anchorsAnswer(anchorsHour, anchorsValue),
    },
    { id: 'weekend', question: copy.questions.weekend, answer: weekendAnswer },
    { id: 'difference', question: copy.questions.difference, answer: copy.differenceAnswer },
  ];
}

export function getHourlyRelatedLinks(locale: Locale): RelatedContentLink[] {
  const copy = getHourlyCopy(locale);
  return [
    {
      href: appRoutes.statsEvolucion(),
      label: copy.related.evolution.label,
      description: copy.related.evolution.description,
    },
    {
      href: appRoutes.statsEstaciones(),
      label: copy.related.stations.label,
      description: copy.related.stations.description,
    },
    {
      href: appRoutes.statsBarrios(),
      label: copy.related.districts.label,
      description: copy.related.districts.description,
    },
    {
      href: appRoutes.methodology(),
      label: copy.related.methodology.label,
      description: copy.related.methodology.description,
    },
  ];
}

export function formatHourlyCoverageDate(value: string | null, locale: Locale): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'es-ES', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: getInstanceTimezone(),
  }).format(date);
}
