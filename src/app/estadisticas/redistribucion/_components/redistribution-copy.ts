import type { RelatedContentLink } from '@/components/layout/interior';
import type { Locale } from '@/lib/i18n/locales';
import { getInstanceTimezone } from '@/lib/instance-config';
import { appRoutes } from '@/lib/routes';

/**
 * Copy propio de la landing pública de redistribución. Vive fuera del catálogo
 * compartido para que esta entrega no necesite tocar el registro de mensajes.
 */
type MetricCopy = { label: string; detail: string };
type GroupCopy = { code: string; title: string; description: string };
type InfoItemCopy = { title: string; body: string };
type RelatedItemCopy = { label: string; description: string };

export type RedistributionCopy = {
  breadcrumbHome: string;
  breadcrumbStats: string;
  breadcrumbCurrent: string;
  eyebrow: string;
  description: string;
  metaCadence: string;
  metaWindow: string;
  metaUpdatedAt: string;
  metaNoObservation: string;
  ctaAdvanced: string;
  ctaStations: string;
  partialTitle: string;
  partialDefaultDescription: string;
  emptyTitle: string;
  emptyDescription: string;
  metricsTitle: string;
  metricsIntro: string;
  metricMissing: string;
  metrics: readonly MetricCopy[];
  metricSourceNote: string;
  conceptsEyebrow: string;
  conceptsTitle: string;
  conceptsIntro: string;
  conceptBalance: { title: string; body: string };
  conceptShortage: { title: string; body: string };
  conceptAccumulation: { title: string; body: string };
  conceptRecurring: { title: string; body: string };
  periodTitle: string;
  periodIntro: string;
  periodItems: readonly InfoItemCopy[];
  limitationsTitle: string;
  limitations: readonly string[];
  advancedEyebrow: string;
  advancedTitle: string;
  advancedBody: string;
  advancedLink: string;
  classificationTitle: string;
  classificationIntro: string;
  groups: readonly GroupCopy[];
  estimatesBadge: string;
  estimatesTitle: string;
  estimatesBody: string;
  estimatesBullets: readonly string[];
  dataNoteTitle: string;
  dataNoteBody: string;
  dataNoteMethodology: string;
  dataNoteStatus: string;
  relatedTitle: string;
  errorEyebrow: string;
  errorTitle: string;
  errorBody: string;
  errorStatus: string;
  errorBack: string;
  related: {
    advanced: RelatedItemCopy;
    stations: RelatedItemCopy;
    methodology: RelatedItemCopy;
    status: RelatedItemCopy;
  };
};

const ES_COPY: RedistributionCopy = {
  breadcrumbHome: 'Inicio',
  breadcrumbStats: 'Estadísticas',
  breadcrumbCurrent: 'Redistribución',
  eyebrow: 'Equilibrio de la red',
  description:
    'La red está equilibrada cuando hay bicis para salir y huecos para volver, en cada zona y a cada hora. Aquí explicamos cómo se leen las faltas y acumulaciones recurrentes de {system} en {city}, qué periodo cubren los datos y qué límites tienen las recomendaciones.',
  metaCadence: 'Actualización diaria',
  metaWindow: 'Ventana móvil de 15 días',
  metaUpdatedAt: 'Última observación: {date}',
  metaNoObservation: 'Sin observación reciente',
  ctaAdvanced: 'Abrir diagnóstico operativo avanzado',
  ctaStations: 'Explorar estaciones',
  partialTitle: 'Datos parciales',
  partialDefaultDescription:
    'El resumen histórico no está completo o parte de las cifras no está disponible. No interpretes los huecos como cero ni como una medición actual.',
  emptyTitle: 'Sin datos suficientes',
  emptyDescription:
    'Todavía no hay una muestra histórica suficiente para resumir el equilibrio de la red. Puedes revisar el estado de los datos o explorar las estaciones.',
  metricsTitle: 'Resumen de la red en los últimos 15 días',
  metricsIntro:
    'Estas tres cifras resumen el comportamiento histórico reciente de la red. No son una foto en tiempo real ni identifican una estación concreta.',
  metricMissing: 'Sin datos',
  metrics: [
    {
      label: 'Estaciones con datos',
      detail: 'Estaciones incluidas en el resumen histórico de la ventana móvil de 15 días.',
    },
    {
      label: 'Tiempo sin bicis',
      detail:
        'Media por estación de las horas registradas en que no quedaban bicis disponibles (ventana móvil de 15 días).',
    },
    {
      label: 'Tiempo sin huecos',
      detail:
        'Media por estación de las horas registradas en que no quedaban huecos libres para devolver la bici (ventana móvil de 15 días).',
    },
  ],
  metricSourceNote:
    'Fuente: resumen horario agregado de disponibilidad (bicis y huecos) de la ventana móvil de 15 días. Es una media por estación, no una duración continua ni una predicción.',
  conceptsEyebrow: 'Cómo interpretarlo',
  conceptsTitle: 'Equilibrio, faltas y acumulaciones recurrentes',
  conceptsIntro:
    'El equilibrio no significa tener las mismas bicis en todas las estaciones: significa que haya bicis y huecos donde y cuando se necesitan. Dos síntomas distintos concentran la mayor parte del desequilibrio.',
  conceptBalance: {
    title: 'Equilibrio de la red',
    body:
      'Una red equilibrada ofrece bicis para empezar un trayecto y huecos para terminarlo. El equilibrio se mide por la disponibilidad observada a lo largo del tiempo, no por una única foto: una estación puede estar bien de media y quedarse sin bicis cada mañana.',
  },
  conceptShortage: {
    title: 'Faltas recurrentes',
    body:
      'Aparecen cuando una estación se queda sin bicis de forma repetida, sobre todo en horas punta o zonas de salida. El porcentaje de tiempo sin bicis resume la frecuencia histórica; no explica por sí solo si la causa es la demanda, la logística o una incidencia.',
  },
  conceptAccumulation: {
    title: 'Acumulaciones recurrentes',
    body:
      'Aparecen cuando una estación se queda sin huecos porque se llena de bicicletas, a menudo de forma sostenida en el tiempo. Estar llena no implica que las bicis no se usen: puede ser un exceso puntual, una estación de llegada o una acumulación crónica.',
  },
  conceptRecurring: {
    title: 'Recurrente no es lo mismo que puntual',
    body:
      'Una falta o acumulación puntual aparece en horas concretas y se recupera sola; una recurrente se repite a diario o se mantiene durante días. El diagnóstico avanzado separa ambos casos por estación y por franja horaria; esta página solo muestra el agregado de la red.',
  },
  periodTitle: 'Periodo, datos y limitaciones reales',
  periodIntro:
    'Las cifras de esta página salen de un resumen histórico agregado. Conviene leerlas con estas reglas en mente antes de sacar conclusiones operativas.',
  periodItems: [
    {
      title: 'Ventana móvil de 15 días',
      body:
        'El resumen cubre los últimos 15 días contados desde la última observación disponible. No es un mes natural ni un periodo cerrado: cambia con la fecha y no debe compararse directamente con un informe mensual.',
    },
    {
      title: 'Media por estación, no peso por tamaño',
      body:
        'Los porcentajes son la media del porcentaje horario de cada estación con datos. Una estación grande no pesa más que una pequeña y una estación sin muestras no se rellena con cero.',
    },
    {
      title: 'Resumen horario, no una foto actual',
      body:
        'Cada porcentaje se calcula sobre horas-estación agregadas del rollup horario. No describe la disponibilidad de este minuto ni una duración continua medida al segundo.',
    },
    {
      title: 'Sin viajes individuales ni movimientos de operarios',
      body:
        'La base no guarda trayectos de personas usuarias, identificadores de bicis ni desplazamientos de vehículos de rebalanceo. La actividad se deriva de cambios agregados de bicis y huecos.',
    },
    {
      title: 'Causas y anomalías fuera del agregado',
      body:
        'Lluvia, eventos, obras o incidencias no se modelan de forma explícita. Los sensores también pueden fallar o dar datos incoherentes; por eso el diagnóstico avanzado reserva una clase de revisión de datos.',
    },
    {
      title: 'Si falta el histórico, hay aproximación',
      body:
        'Cuando el resumen histórico no está disponible, la fuente puede degradar a la última foto de estaciones para no dejar la página vacía. En ese caso las cifras son una aproximación y no un porcentaje histórico de 15 días.',
    },
  ],
  limitationsTitle: 'Qué no puede decir esta página',
  limitations: [
    'No identifica qué estación concreta está vacía o llena: las tres cifras son agregados de la red.',
    'No demuestra la causa de un desequilibrio ni predice con certeza qué pasará en la próxima hora.',
    'No registra si una persona operadora movió bicis ni cuántas; no es un registro de la logística real.',
    'No sustituye al estado actual de una estación antes de viajar ni a una instrucción del operador del servicio.',
  ],
  advancedEyebrow: 'Más detalle',
  advancedTitle: 'Diagnóstico operativo avanzado',
  advancedBody:
    'El diagnóstico operativo avanzado trabaja con el detalle por estación y permite revisar clasificación A-F, urgencia, estaciones donantes y receptoras, transferencias sugeridas y ventanas de 7, 15, 30 y 60 días (las ventanas largas y la exportación CSV requieren cuenta). Es una herramienta de análisis y priorización, no un sistema de despacho automático.',
  advancedLink: 'Abrir diagnóstico operativo avanzado',
  classificationTitle: 'Cómo se agrupan las estaciones en el diagnóstico avanzado',
  classificationIntro:
    'El diagnóstico avanzado clasifica cada estación de la A a la F combinando ocupación media, tiempo sin bicis o huecos, rotación, persistencia y comportamiento en horas punta. Esta landing pública no calcula ni muestra el grupo de cada estación.',
  groups: [
    {
      code: 'A',
      title: 'Sobrestock',
      description:
        'Ocupación media alta, poca rotación y mucho tiempo sin movimiento. Candidata a ceder bicis tras revisar su patrón.',
    },
    {
      code: 'B',
      title: 'Déficit',
      description:
        'Ocupación media baja y faltas frecuentes en hora punta. Candidata a recibir bicis para reforzar su stock base.',
    },
    {
      code: 'C',
      title: 'Saturación puntual',
      description:
        'Se llena sobre todo en franjas concretas y vuelve a la normalidad fuera de ellas. El momento importa más que el promedio.',
    },
    {
      code: 'D',
      title: 'Vaciado puntual',
      description:
        'Se queda sin bicis en horas punta y suele recuperarse después sin intervención. Conviene confirmar la tendencia antes de actuar.',
    },
    {
      code: 'E',
      title: 'Equilibrada',
      description:
        'Se mantiene dentro de una banda útil de bicis y huecos. No suele necesitar intervención activa.',
    },
    {
      code: 'F',
      title: 'Revisar dato',
      description:
        'Hay señales anómalas o incoherentes, como capacidad incompatible o variabilidad sospechosa. Se excluye de decisiones automáticas hasta validarla.',
    },
  ],
  estimatesBadge: 'Estimación',
  estimatesTitle: 'Recomendaciones y transferencias: estimaciones, no órdenes',
  estimatesBody:
    'Las recomendaciones del diagnóstico avanzado son estimaciones para priorizar la revisión humana. Se apoyan en patrones históricos, el estado reciente y reglas de distancia y red; no son instrucciones de servicio ni garantizan el resultado.',
  estimatesBullets: [
    'Qué estación dona, cuál recibe, cuántas bicis y en qué franja es una propuesta orientativa.',
    'La urgencia, la confianza y el riesgo a 1 o 3 horas son probabilidades estimadas, no certezas.',
    'El impacto esperado (episodios evitados o usos recuperados) es un proxy para comparar escenarios; no es un recuento oficial de viajes ni de ingresos.',
    'Las bandas objetivo y los umbrales de clasificación son reglas internas que deben contrastarse con la operación real.',
  ],
  dataNoteTitle: 'Datos y metodología',
  dataNoteBody:
    'Puedes revisar cómo se calculan las métricas, de dónde salen los datos y qué estados de cobertura existen. Si necesitas comprobar la frescura del servicio, consulta el estado de los datos.',
  dataNoteMethodology: 'Leer metodología y límites',
  dataNoteStatus: 'Ver estado de los datos',
  relatedTitle: 'Más contexto y datos',
  errorEyebrow: 'Datos parciales',
  errorTitle: 'Redistribución temporalmente no disponible',
  errorBody:
    'No pudimos cargar esta página ahora mismo. Vuelve a intentarlo en unos minutos o revisa el estado del sistema.',
  errorStatus: 'Ver estado',
  errorBack: 'Volver a estadísticas',
  related: {
    advanced: {
      label: 'Diagnóstico operativo avanzado',
      description: 'Clasificación por estación, urgencia, transferencias sugeridas y ventanas de análisis.',
    },
    stations: {
      label: 'Directorio de estaciones',
      description: 'Consulta la disponibilidad actual y el histórico por estación.',
    },
    methodology: {
      label: 'Metodología y límites',
      description: 'Cómo se calculan las métricas y qué no pueden decir los datos.',
    },
    status: {
      label: 'Estado de los datos',
      description: 'Frescura, cobertura e incidencias de la última muestra.',
    },
  },
};

const EN_COPY: RedistributionCopy = {
  breadcrumbHome: 'Home',
  breadcrumbStats: 'Statistics',
  breadcrumbCurrent: 'Redistribution',
  eyebrow: 'Network balance',
  description:
    'A network is balanced when there are bikes to start a trip and free docks to end it, in every area and at every hour. This page explains how to read recurring shortages and pile-ups of {system} in {city}, what period the data covers and what limits the recommendations have.',
  metaCadence: 'Daily update',
  metaWindow: '15-day moving window',
  metaUpdatedAt: 'Latest observation: {date}',
  metaNoObservation: 'No recent observation',
  ctaAdvanced: 'Open advanced operational diagnosis',
  ctaStations: 'Explore stations',
  partialTitle: 'Partial data',
  partialDefaultDescription:
    'The historical summary is incomplete or some figures are unavailable. Do not read gaps as zero or as a current measurement.',
  emptyTitle: 'Not enough data',
  emptyDescription:
    'There is not yet enough historical sample to summarise network balance. Check the data status or explore the stations.',
  metricsTitle: 'Network summary for the last 15 days',
  metricsIntro:
    'These three figures summarise recent historical network behaviour. They are not a real-time snapshot and do not identify a specific station.',
  metricMissing: 'No data',
  metrics: [
    {
      label: 'Stations with data',
      detail: 'Stations included in the historical summary for the 15-day moving window.',
    },
    {
      label: 'Time without bikes',
      detail:
        'Average share per station of recorded hours with no bikes available (15-day moving window).',
    },
    {
      label: 'Time without docks',
      detail:
        'Average share per station of recorded hours with no free docks to return a bike (15-day moving window).',
    },
  ],
  metricSourceNote:
    'Source: aggregated hourly availability summary (bikes and docks) for the 15-day moving window. It is an average per station, not continuous duration or a forecast.',
  conceptsEyebrow: 'How to read it',
  conceptsTitle: 'Balance, recurring shortages and pile-ups',
  conceptsIntro:
    'Balance does not mean having the same number of bikes at every station: it means bikes and free docks are available where and when they are needed. Two different symptoms account for most imbalance.',
  conceptBalance: {
    title: 'Network balance',
    body:
      'A balanced network offers bikes to start a trip and free docks to end it. Balance is measured through availability observed over time, not a single snapshot: a station can look fine on average and run out of bikes every morning.',
  },
  conceptShortage: {
    title: 'Recurring shortages',
    body:
      'They appear when a station repeatedly runs out of bikes, especially at peak times or in departure areas. The share of time without bikes summarises historical frequency; on its own it does not tell whether demand, logistics or an incident caused it.',
  },
  conceptAccumulation: {
    title: 'Recurring pile-ups',
    body:
      'They appear when a station runs out of free docks because bikes pile up, often over sustained periods. Being full does not mean bikes are unused: it may be a brief overshoot, an arrival station or a chronic build-up.',
  },
  conceptRecurring: {
    title: 'Recurring is not the same as occasional',
    body:
      'An occasional shortage or pile-up appears at specific hours and recovers by itself; a recurring one repeats daily or lasts for days. The advanced diagnosis separates both cases by station and time band; this page only shows the network aggregate.',
  },
  periodTitle: 'Period, data and real limitations',
  periodIntro:
    'The figures on this page come from an aggregated historical summary. Read them with these rules in mind before drawing operational conclusions.',
  periodItems: [
    {
      title: '15-day moving window',
      body:
        'The summary covers the last 15 days counted from the latest available observation. It is not a calendar month or a closed period: it moves with the date and should not be compared directly with a monthly report.',
    },
    {
      title: 'Average per station, not weighted by size',
      body:
        'Percentages are the average of each station’s hourly share among stations with data. A large station does not weigh more than a small one and a station without samples is not filled with zero.',
    },
    {
      title: 'Hourly rollup, not a current snapshot',
      body:
        'Each percentage is calculated from aggregated station-hours in the hourly rollup. It does not describe availability this minute or a continuous duration measured to the second.',
    },
    {
      title: 'No individual trips or operator movements',
      body:
        'The database does not store user journeys, bike identifiers or rebalancing vehicle movements. Activity is derived from aggregated changes in bikes and free docks.',
    },
    {
      title: 'Causes and anomalies beyond the aggregate',
      body:
        'Rain, events, roadworks or incidents are not modelled explicitly. Sensors can also fail or report inconsistent data, which is why the advanced diagnosis reserves a data-review class.',
    },
    {
      title: 'If history is missing, there is an approximation',
      body:
        'When the historical summary is unavailable, the source may fall back to the latest station snapshot so the page is not empty. In that case the figures are an approximation, not a 15-day historical percentage.',
    },
  ],
  limitationsTitle: 'What this page cannot tell you',
  limitations: [
    'It does not identify which specific station is empty or full: the three figures are network aggregates.',
    'It does not prove the cause of an imbalance or reliably predict what will happen in the next hour.',
    'It does not record whether an operator moved bikes or how many; it is not a log of real logistics.',
    'It does not replace checking a station’s current status before travelling or operator service instructions.',
  ],
  advancedEyebrow: 'More detail',
  advancedTitle: 'Advanced operational diagnosis',
  advancedBody:
    'The advanced operational diagnosis works with station-level detail and lets you review A–F classification, urgency, donor and receiver stations, suggested transfers and 7, 15, 30 and 60-day windows (longer windows and CSV export require an account). It is an analysis and prioritisation tool, not an automatic dispatch system.',
  advancedLink: 'Open advanced operational diagnosis',
  classificationTitle: 'How stations are grouped in the advanced diagnosis',
  classificationIntro:
    'The advanced diagnosis classifies each station from A to F by combining average occupancy, time without bikes or docks, rotation, persistence and peak-hour behaviour. This public landing does not calculate or show each station’s group.',
  groups: [
    {
      code: 'A',
      title: 'Overstock',
      description:
        'High average occupancy, low rotation and long periods without movement. A candidate to release bikes after reviewing its pattern.',
    },
    {
      code: 'B',
      title: 'Deficit',
      description:
        'Low average occupancy and frequent peak-hour shortages. A candidate to receive bikes and strengthen its base stock.',
    },
    {
      code: 'C',
      title: 'Peak saturation',
      description:
        'It fills mainly in specific time slots and returns to normal outside them. Timing matters more than the average.',
    },
    {
      code: 'D',
      title: 'Peak emptying',
      description:
        'It runs out of bikes at peak times and usually recovers afterwards without intervention. Confirm the trend before acting.',
    },
    {
      code: 'E',
      title: 'Balanced',
      description:
        'It stays within a useful range of bikes and free docks. It usually does not need active intervention.',
    },
    {
      code: 'F',
      title: 'Review data',
      description:
        'There are anomalous or inconsistent signals, such as incompatible capacity or suspicious variability. It is excluded from automatic decisions until validated.',
    },
  ],
  estimatesBadge: 'Estimate',
  estimatesTitle: 'Recommendations and transfers: estimates, not orders',
  estimatesBody:
    'Recommendations in the advanced diagnosis are estimates to prioritise human review. They rely on historical patterns, the recent state and distance/network rules; they are not service instructions and do not guarantee an outcome.',
  estimatesBullets: [
    'Which station donates, which receives, how many bikes and in which time slot is an indicative proposal.',
    'Urgency, confidence and 1 or 3-hour risk are estimated probabilities, not certainties.',
    'Expected impact (episodes avoided or uses recovered) is a proxy for comparing scenarios; it is not an official count of trips or revenue.',
    'Target bands and classification thresholds are internal rules that must be checked against real operations.',
  ],
  dataNoteTitle: 'Data and methodology',
  dataNoteBody:
    'You can review how metrics are calculated, where the data comes from and which coverage states exist. If you need to check service freshness, see the data status page.',
  dataNoteMethodology: 'Read methodology and limits',
  dataNoteStatus: 'View data status',
  relatedTitle: 'More context and data',
  errorEyebrow: 'Partial data',
  errorTitle: 'Redistribution is temporarily unavailable',
  errorBody:
    'We could not load this page right now. Try again in a few minutes or check the system status.',
  errorStatus: 'View status',
  errorBack: 'Back to statistics',
  related: {
    advanced: {
      label: 'Advanced operational diagnosis',
      description: 'Station-level classification, urgency, suggested transfers and analysis windows.',
    },
    stations: {
      label: 'Station directory',
      description: 'Check current availability and history by station.',
    },
    methodology: {
      label: 'Methodology and limits',
      description: 'How metrics are calculated and what the data cannot tell you.',
    },
    status: {
      label: 'Data status',
      description: 'Freshness, coverage and incidents from the latest sample.',
    },
  },
};

export function getRedistributionCopy(locale: Locale): RedistributionCopy {
  return locale === 'en' ? EN_COPY : ES_COPY;
}

export function formatRedistributionCopy(
  template: string,
  params: Record<string, string>,
): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    key in params ? params[key]! : placeholder,
  );
}

export function getRedistributionRelatedLinks(locale: Locale): RelatedContentLink[] {
  const copy = getRedistributionCopy(locale);
  return [
    {
      href: appRoutes.dashboardRedistribucion(),
      label: copy.related.advanced.label,
      description: copy.related.advanced.description,
    },
    {
      href: appRoutes.statsEstaciones(),
      label: copy.related.stations.label,
      description: copy.related.stations.description,
    },
    {
      href: appRoutes.methodology(),
      label: copy.related.methodology.label,
      description: copy.related.methodology.description,
    },
    {
      href: appRoutes.status(),
      label: copy.related.status.label,
      description: copy.related.status.description,
    },
  ];
}

export function formatRedistributionDateLabel(
  value: string | Date,
  locale: Locale,
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return locale === 'en' ? 'No date' : 'Sin fecha';
  }
  return date.toLocaleDateString(locale === 'en' ? 'en-US' : 'es-ES', {
    timeZone: getInstanceTimezone(),
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
