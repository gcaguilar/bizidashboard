import type { Locale } from '@/lib/i18n/locales';
import type { MetricId } from '@/lib/metric-registry';
import type { RelatedContentLink } from '@/components/layout/interior';
import { appRoutes } from '@/lib/routes';

type LocalizedText = { es: string; en: string };

/**
 * Anclas permanentes de la página de metodología. Los ids de las métricas usan
 * el identificador estable del registro (`metrica-<id>`) y no cambian con el
 * idioma ni con el orden de la lista.
 */
export const METHODOLOGY_ANCHORS = {
  source: 'fuente-datos',
  kinds: 'tipos-datos',
  registry: 'registro-metricas',
  coverage: 'estados-cobertura',
  vocabulary: 'vocabulario',
  metrics: 'fichas-metricas',
  faq: 'preguntas-frecuentes',
} as const;

export function metricAnchorId(metricId: MetricId | string): string {
  return `metrica-${metricId}`;
}

export function coverageStateAnchorId(state: string): string {
  return `estado-${state}`;
}

/**
 * Explicación en lenguaje llano por métrica. No sustituye a la definición
 * oficial: el detalle técnico desplegable conserva unidad, fórmula, fuente,
 * ventana, cobertura y límites del registro central.
 */
export const SIMPLE_METRIC_EXPLANATIONS: Record<MetricId, LocalizedText> = {
  activity_index_total: {
    es: 'Suma cuánto cambian las bicis y los huecos disponibles en cada estación a lo largo del tiempo. Sirve para comparar actividad, pero no cuenta viajes.',
    en: 'Adds up how bikes and free docks change at each station over time. It is useful for comparing activity, but it does not count trips.',
  },
  activity_index_per_day: {
    es: 'El mismo índice de actividad acotado a un día completo. Ayuda a ver cómo cambia la actividad de un día a otro.',
    en: 'The same activity index limited to one calendar day. It helps compare how activity changes from one day to the next.',
  },
  activity_index_per_month: {
    es: 'Suma la actividad de los días con datos del mes. Al comparar meses se ajusta por día para no favorecer a los meses más largos.',
    en: 'Adds up activity on the days with data in the month. When months are compared, it is normalized per day so longer months are not favoured.',
  },
  station_daily_activity: {
    es: 'Promedio de actividad diaria por estación y día en la zona analizada. Ayuda a comparar barrios o estaciones de tamaño distinto con cautela.',
    en: 'Average daily activity per station and day in the area being analysed. It helps compare districts or stations of different sizes with care.',
  },
  station_activity_per_100_anchors: {
    es: 'Compara la actividad media de una estación con su capacidad: cuánta actividad hay por cada 100 anclajes. Útil para comparar estaciones de tamaños distintos; no mide viajes ni ingresos.',
    en: 'Compares a station’s average activity with its capacity: how much activity there is per 100 docks. Useful for comparing stations of different sizes; it does not measure trips or revenue.',
  },
  current_bikes: {
    es: 'Bicis disponibles en el último dato recibido de cada estación. Es una foto actual, no una media histórica.',
    en: 'Bikes available in the latest reading from each station. It is a current snapshot, not a historical average.',
  },
  current_free_anchors: {
    es: 'Huecos libres para devolver la bici en el último dato de cada estación. También es una foto actual.',
    en: 'Free docks to return a bike in the latest reading from each station. It is also a current snapshot.',
  },
  current_occupancy: {
    es: 'Porcentaje de anclajes ocupados por bicis ahora mismo. No es una media histórica ni asegura que una estación concreta tenga bici o hueco.',
    en: 'Percentage of docks currently occupied by bikes. It is not a historical average and does not guarantee a bike or dock at a specific station.',
  },
  network_balance_index: {
    es: 'Mide de 0 a 100 cuánto se acerca la ocupación de la red al 50 %. Un valor alto indica mejor reparto general, pero no garantiza disponibilidad en una estación concreta.',
    en: 'Measures from 0 to 100 how close network occupancy is to 50%. A high value indicates better overall distribution, but does not guarantee availability at a specific station.',
  },
  network_balance_status: {
    es: 'Resumen sencillo: la red está tensa si alguna estación se queda sin bicis o sin huecos en el último dato; está equilibrada si no ocurre.',
    en: 'A simple summary: the network is strained if any station has no bikes or no free docks in the latest snapshot; it is balanced if that does not happen.',
  },
  problem_time_share: {
    es: 'Porcentaje del tiempo observado (en horas-estación) en que las estaciones estuvieron prácticamente vacías o llenas. Es una proporción ponderada por muestras, no una duración continua.',
    en: 'Percentage of observed time (in station-hours) when stations were practically empty or full. It is a sample-weighted proportion, not continuous duration.',
  },
  peak_hour_service_share: {
    es: 'Porcentaje de horas-estación con servicio en las franjas punta de mañana (07:00–09:59) y tarde (17:00–19:59). Las franjas son fijas y pueden no coincidir con la punta real de cada zona.',
    en: 'Percentage of station-hours with service in the morning (07:00–09:59) and afternoon (17:00–19:59) peak slots. The slots are fixed and may not match the real peak of each area.',
  },
  station_friction_hours: {
    es: 'Número de horas de la ventana del ranking en que una estación estuvo casi vacía o casi llena. Cuenta horas agregadas, no minutos continuos.',
    en: 'Number of hours in the ranking window when a station was almost empty or almost full. It counts aggregated hours, not continuous minutes.',
  },
  critical_episode_duration: {
    es: 'Cuánto duró, en minutos, un episodio continuo de estación vacía o llena. Solo se publica como hallazgo si supera el umbral mínimo de 45 minutos.',
    en: 'How long, in minutes, a continuous empty or full station episode lasted. It is only published as an insight when it passes the 45-minute minimum threshold.',
  },
  daily_balance_index: {
    es: 'Resumen diario de 0 a 100 de cómo de cerca estuvo la ocupación media de cada estación del 50 %. No garantiza que hubiera bicis y huecos a todas horas.',
    en: 'Daily 0–100 summary of how close each station’s average occupancy was to 50%. It does not guarantee bikes and docks were available at every hour.',
  },
  monthly_occupancy: {
    es: 'Ocupación media del mes, ponderada por las horas observadas en cada estación. Un mes en curso es provisional y no se compara como un mes cerrado.',
    en: 'Average monthly occupancy, weighted by the hours observed at each station. A running month is provisional and is not compared as a closed month.',
  },
  event_activity_comparison: {
    es: 'Compara la actividad media durante un acontecimiento con la de días equivalentes (mismo día de la semana). Es una comparación temporal, no una prueba de causalidad.',
    en: 'Compares average activity during an event with equivalent days (same weekday). It is a temporal comparison, not proof of causality.',
  },
};

export type MethodologyCopy = {
  navLabel: string;
  nav: {
    source: string;
    kinds: string;
    coverage: string;
    vocabulary: string;
    metrics: string;
    faq: string;
  };
  related: {
    stations: { label: string; description: string };
    districts: { label: string; description: string };
    reports: { label: string; description: string };
    status: { label: string; description: string };
  };
  registry: {
    eyebrow: string;
    title: string;
    intro: string;
    coverageTitle: string;
    coverageIntro: string;
    vocabularyTitle: string;
    vocabularyIntro: string;
    activityUnitsLabel: string;
    registryTitle: string;
    registryIntro: string;
    evidenceLabel: string;
    unitLabel: string;
    formulaLabel: string;
    sourceLabel: string;
    windowLabel: string;
    coverageLabel: string;
    limitsLabel: string;
    searchLabel: string;
    searchPlaceholder: string;
    searchHint: string;
    clearSearch: string;
    resultsCount: string;
    noResultsTitle: string;
    noResultsBody: string;
    simpleLabel: string;
    technicalDetail: string;
    technicalDetailHint: string;
    permalinkLabel: string;
  };
};

const COPY: Record<Locale, MethodologyCopy> = {
  es: {
    navLabel: 'En esta página',
    nav: {
      source: 'Origen de los datos',
      kinds: 'Qué muestra cada bloque',
      coverage: 'Estados de cobertura',
      vocabulary: 'Vocabulario',
      metrics: 'Fichas de métricas',
      faq: 'Preguntas frecuentes',
    },
    related: {
      stations: {
        label: 'Estaciones y disponibilidad',
        description: 'Consulta la disponibilidad actual y el histórico por estación.',
      },
      districts: {
        label: 'Barrios',
        description: 'Compara la actividad y el equilibrio de la red por barrio.',
      },
      reports: {
        label: 'Informes mensuales',
        description: 'Revisa la cobertura, las métricas y la evolución de cada mes.',
      },
      status: {
        label: 'Estado del sistema',
        description: 'Comprueba la frescura de los datos, la cadencia y los incidentes.',
      },
    },
    registry: {
      eyebrow: 'Registro de métricas',
      title: 'Definiciones, fuentes y cobertura de las métricas',
      intro:
        'Cada cifra pública tiene una definición estable: qué mide, qué unidad usa, de qué fuente sale, en qué ventana se calcula, qué límites tiene y qué cobertura mínima exige antes de interpretarse.',
      coverageTitle: 'Estados de cobertura',
      coverageIntro:
        'Los estados amplían la semántica de los estados de datos existentes. Una ausencia de muestras nunca se interpreta como actividad cero ni se publica como cifra cerrada.',
      vocabularyTitle: 'Vocabulario de producto',
      vocabularyIntro:
        'Términos compartidos por las páginas públicas para distinguir estado de los datos, equilibrio de la red, señal operativa y estimaciones.',
      activityUnitsLabel: 'Unidades del índice de actividad',
      registryTitle: 'Fichas de método por métrica',
      registryIntro:
        'Las fórmulas reutilizan los cálculos reales de rankings, informes, comparativas y descubrimientos. No se añaden escalas nuevas ni se confunden estimaciones con viajes oficiales.',
      evidenceLabel: 'Tipo de dato',
      unitLabel: 'Unidad',
      formulaLabel: 'Fórmula',
      sourceLabel: 'Fuente',
      windowLabel: 'Ventana',
      coverageLabel: 'Cobertura explícita',
      limitsLabel: 'Límites de interpretación',
      searchLabel: 'Buscar métrica',
      searchPlaceholder: 'Nombre, fórmula, fuente o concepto',
      searchHint: 'Pulsa / para buscar y Esc para limpiar.',
      clearSearch: 'Limpiar búsqueda',
      resultsCount: '{shown} de {total} métricas',
      noResultsTitle: 'No hay métricas que coincidan',
      noResultsBody: 'Prueba con otro nombre, fuente o concepto, o limpia la búsqueda.',
      simpleLabel: 'En palabras sencillas',
      technicalDetail: 'Detalle técnico',
      technicalDetailHint: 'Definición oficial, fórmula, fuente y cobertura',
      permalinkLabel: 'Enlace permanente a {metric}',
    },
  },
  en: {
    navLabel: 'On this page',
    nav: {
      source: 'Data source',
      kinds: 'What each block shows',
      coverage: 'Coverage states',
      vocabulary: 'Vocabulary',
      metrics: 'Metric sheets',
      faq: 'Frequently asked questions',
    },
    related: {
      stations: {
        label: 'Stations and availability',
        description: 'Check current availability and history for each station.',
      },
      districts: {
        label: 'Districts',
        description: 'Compare network activity and balance by district.',
      },
      reports: {
        label: 'Monthly reports',
        description: 'Review coverage, metrics and trends for each month.',
      },
      status: {
        label: 'System status',
        description: 'Check data freshness, collection cadence and incidents.',
      },
    },
    registry: {
      eyebrow: 'Metric registry',
      title: 'Metric definitions, sources and coverage',
      intro:
        'Every public figure has a stable definition: what it measures, its unit, its source, its calculation window, its limits and the minimum coverage required before it can be interpreted.',
      coverageTitle: 'Coverage states',
      coverageIntro:
        'These states extend the semantics of the existing data states. Missing samples are never interpreted as zero activity or published as a closed figure.',
      vocabularyTitle: 'Product vocabulary',
      vocabularyIntro:
        'Terms shared by public pages to distinguish data status, network balance, operational signals and estimates.',
      activityUnitsLabel: 'Activity index units',
      registryTitle: 'Method sheet per metric',
      registryIntro:
        'Formulas reuse the real calculations behind rankings, reports, comparisons and insights. No new scales are introduced and estimates are never confused with official trips.',
      evidenceLabel: 'Data type',
      unitLabel: 'Unit',
      formulaLabel: 'Formula',
      sourceLabel: 'Source',
      windowLabel: 'Window',
      coverageLabel: 'Explicit coverage',
      limitsLabel: 'Interpretation limits',
      searchLabel: 'Search metrics',
      searchPlaceholder: 'Name, formula, source or concept',
      searchHint: 'Press / to search and Esc to clear.',
      clearSearch: 'Clear search',
      resultsCount: '{shown} of {total} metrics',
      noResultsTitle: 'No matching metrics',
      noResultsBody: 'Try another name, source or concept, or clear the search.',
      simpleLabel: 'In plain words',
      technicalDetail: 'Technical details',
      technicalDetailHint: 'Official definition, formula, source and coverage',
      permalinkLabel: 'Permanent link to {metric}',
    },
  },
};

export function getMethodologyCopy(locale: Locale): MethodologyCopy {
  return COPY[locale] ?? COPY.es;
}

export function formatMetricResultsCount(template: string, shown: number, total: number): string {
  return template.replace('{shown}', String(shown)).replace('{total}', String(total));
}

export function formatMetricPermalinkLabel(template: string, metricName: string): string {
  return template.replace('{metric}', metricName);
}

export function getMethodologyRelatedLinks(locale: Locale): RelatedContentLink[] {
  const { related } = getMethodologyCopy(locale);
  return [
    {
      href: appRoutes.statsEstaciones(),
      label: related.stations.label,
      description: related.stations.description,
    },
    {
      href: appRoutes.statsBarrios(),
      label: related.districts.label,
      description: related.districts.description,
    },
    {
      href: appRoutes.reports(),
      label: related.reports.label,
      description: related.reports.description,
    },
    {
      href: appRoutes.status(),
      label: related.status.label,
      description: related.status.description,
    },
  ];
}
