import type { Locale } from '@/lib/i18n/locales';

export type ComparePhase11Copy = {
  swap: string;
  swapAria: string;
  visualTitle: string;
  visualIntro: string;
  primaryChartTitle: (label: string) => string;
  primaryChartDesc: string;
  reliabilityLabel: string;
  reliabilityHint: string;
  metricsTableCaption: string;
  metricColumn: string;
  sideAColumn: string;
  sideBColumn: string;
  noData: string;
  evolutionTitle: string;
  evolutionIntro: string;
  evolutionChartTitle: (left: string, right: string) => string;
  evolutionChartDesc: string;
  evolutionUnavailable: string;
  evolutionBandColumn: string;
  evolutionBikesLeft: (side: string) => string;
  evolutionDocksLeft: (side: string) => string;
  evolutionStatusLeft: (side: string) => string;
  statusGreen: string;
  statusAmber: string;
  statusRed: string;
  statusUnknown: string;
  normalizationTitle: string;
  normalizationBody: string;
  directionTitle: string;
  directionBody: string;
  noWinnerTitle: string;
  noWinnerBody: string;
  verdictNoWinnerNote: string;
};

const ES_COPY: ComparePhase11Copy = {
  swap: 'Intercambiar',
  swapAria: 'Intercambiar lado A y lado B',
  visualTitle: 'Comparación gráfica',
  visualIntro:
    'Barras normalizadas al máximo de la pareja seleccionada (0–100 % del máximo). Las cifras originales se mantienen en las tarjetas y en la tabla.',
  primaryChartTitle: (label) => `Comparación de ${label}`,
  primaryChartDesc:
    'Barras horizontales con el valor de cada lado, escaladas al máximo de los dos para que se puedan comparar visualmente.',
  reliabilityLabel: 'Fiabilidad (tiempo con servicio)',
  reliabilityHint:
    'Proporción estimada de tiempo con servicio, a partir de los perfiles horarios disponibles.',
  metricsTableCaption: 'Datos de la comparación seleccionada',
  metricColumn: 'Métrica',
  sideAColumn: 'Lado A',
  sideBColumn: 'Lado B',
  noData: 'Sin datos',
  evolutionTitle: 'Evolución por franjas',
  evolutionIntro:
    'Media de bicis y huecos en cada franja del día cuando hay perfiles horarios suficientes.',
  evolutionChartTitle: (left, right) => `Evolución de bicis disponibles: ${left} frente a ${right}`,
  evolutionChartDesc:
    'Barras agrupadas por franja horaria; izquierda es el lado A y derecha es el lado B. La tabla siguiente ofrece todos los valores y estados.',
  evolutionUnavailable:
    'No hay serie por franjas horarias disponible para esta comparación; se muestran solo los datos agregados.',
  evolutionBandColumn: 'Franja',
  evolutionBikesLeft: (side) => `${side}: bicis`,
  evolutionDocksLeft: (side) => `${side}: huecos`,
  evolutionStatusLeft: (side) => `${side}: estado`,
  statusGreen: 'Disponible',
  statusAmber: 'Atención',
  statusRed: 'Crítico',
  statusUnknown: 'Sin datos',
  normalizationTitle: 'Normalización',
  normalizationBody:
    'Las barras de cada gráfico se escalan por separado al máximo de los dos lados (0–100 % del máximo) y no alteran las cifras. En las franjas, las medias ponderan por número de muestras; en periodos y meses se comparan ventanas equivalentes cuando hay cobertura.',
  directionTitle: 'Sentido de las métricas',
  directionBody:
    'Más bicis disponibles no es mejor por sí solo si faltan huecos para devolver; menos horas sin servicio y mayor fiabilidad indican mejor disponibilidad. El giro, la actividad y la demanda son índices comparativos estimados, no un recuento de viajes reales. La ocupación se interpreta según el contexto y el uso previsto.',
  noWinnerTitle: 'Sin ganador único',
  noWinnerBody:
    'Cada métrica tiene un sentido distinto y depende de lo que necesites: coger bici, devolverla o comparar actividad. Esta vista muestra diferencias e introducción de lectura, no declara un ganador único.',
  verdictNoWinnerNote:
    'Lectura orientativa: no hay un ganador único; complementa la conclusión con la disponibilidad, la fiabilidad y tu horario habitual.',
};

const EN_COPY: ComparePhase11Copy = {
  swap: 'Swap',
  swapAria: 'Swap side A and side B',
  visualTitle: 'Visual comparison',
  visualIntro:
    'Bars normalized to the maximum of the selected pair (0–100% of the maximum). Original figures remain in the cards and in the table.',
  primaryChartTitle: (label) => `${label} comparison`,
  primaryChartDesc:
    'Horizontal bars showing each side value, scaled to the maximum of the two so they can be compared visually.',
  reliabilityLabel: 'Reliability (time in service)',
  reliabilityHint:
    'Estimated share of time in service from the available hourly profiles.',
  metricsTableCaption: 'Selected comparison data',
  metricColumn: 'Metric',
  sideAColumn: 'Side A',
  sideBColumn: 'Side B',
  noData: 'No data',
  evolutionTitle: 'Evolution by time band',
  evolutionIntro:
    'Average bikes and free docks in each time band when sufficient hourly profiles are available.',
  evolutionChartTitle: (left, right) => `Available bikes evolution: ${left} versus ${right}`,
  evolutionChartDesc:
    'Grouped bars by time band; left bar is side A and right bar is side B. The table below provides all values and statuses.',
  evolutionUnavailable:
    'No hourly series is available for this comparison; only aggregated data is shown.',
  evolutionBandColumn: 'Time band',
  evolutionBikesLeft: (side) => `${side}: bikes`,
  evolutionDocksLeft: (side) => `${side}: docks`,
  evolutionStatusLeft: (side) => `${side}: status`,
  statusGreen: 'Available',
  statusAmber: 'Watch',
  statusRed: 'Critical',
  statusUnknown: 'No data',
  normalizationTitle: 'Normalization',
  normalizationBody:
    'Each chart scales its bars separately to the maximum of the two sides (0–100% of the maximum) without changing figures. Time bands weight means by sample count; periods and months compare equivalent windows when coverage allows.',
  directionTitle: 'Metric direction',
  directionBody:
    'More available bikes is not better on its own if there are no free docks to return them; fewer hours without service and higher reliability indicate better availability. Turnover, activity and demand are comparative estimates, not actual trip counts. Occupancy depends on context and intended use.',
  noWinnerTitle: 'No single winner',
  noWinnerBody:
    'Each metric has a different direction and depends on what you need: pick up a bike, return one or compare activity. This view shows differences and reading guidance; it does not declare a single winner.',
  verdictNoWinnerNote:
    'Orientation reading: there is no single winner; complement the conclusion with availability, reliability and your usual schedule.',
};

export function getComparePhase11Copy(locale: Locale): ComparePhase11Copy {
  return locale === 'en' ? EN_COPY : ES_COPY;
}
