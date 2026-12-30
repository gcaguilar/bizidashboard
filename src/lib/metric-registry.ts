import { ANALYTICS_WINDOWS } from '@/analytics/types';
import type { DataState } from '@/lib/data-state';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { DEFAULT_INSIGHT_QUALITY } from '@/lib/insights/config';
import {
  DEFAULT_COVERAGE_THRESHOLDS,
  coverageEvaluationToDataState,
  evaluateCoverage,
  formatCoverageThresholds,
  resolveCoverageThresholds,
  type CoverageCadence,
  type CoverageEvaluation,
  type CoverageInput,
  type CoverageOptions,
  type CoverageThresholds,
} from '@/lib/metric-registry-coverage';
import { getActivityIndexUnits, getProductTerms } from '@/lib/product-copy';

export * from '@/lib/metric-registry-coverage';

export type LocalizedText = {
  es: string;
  en: string;
};

export type MetricId =
  | 'activity_index_total'
  | 'activity_index_per_day'
  | 'activity_index_per_month'
  | 'station_daily_activity'
  | 'station_activity_per_100_anchors'
  | 'current_bikes'
  | 'current_free_anchors'
  | 'current_occupancy'
  | 'network_balance_index'
  | 'network_balance_status'
  | 'problem_time_share'
  | 'peak_hour_service_share'
  | 'station_friction_hours'
  | 'critical_episode_duration'
  | 'daily_balance_index'
  | 'monthly_occupancy'
  | 'event_activity_comparison';

export const METRIC_IDS: readonly MetricId[] = [
  'activity_index_total',
  'activity_index_per_day',
  'activity_index_per_month',
  'station_daily_activity',
  'station_activity_per_100_anchors',
  'current_bikes',
  'current_free_anchors',
  'current_occupancy',
  'network_balance_index',
  'network_balance_status',
  'problem_time_share',
  'peak_hour_service_share',
  'station_friction_hours',
  'critical_episode_duration',
  'daily_balance_index',
  'monthly_occupancy',
  'event_activity_comparison',
];

export type MetricCategory =
  | 'availability'
  | 'activity'
  | 'balance'
  | 'reliability'
  | 'events';

export type MetricEvidence = 'observed' | 'estimated' | 'derived' | 'prediction';

export type MetricCoverageProfile =
  | 'live_snapshot'
  | 'daily_series'
  | 'insight_month'
  | 'monthly_report'
  | 'rolling_window'
  | 'event_comparison';

export type MetricDefinition = {
  id: MetricId;
  category: MetricCategory;
  evidence: MetricEvidence;
  evidenceLabel: string;
  name: string;
  unit: string;
  formula: string;
  source: string;
  window: string;
  limitations: readonly string[];
  coverage: {
    profile: MetricCoverageProfile;
    thresholds: CoverageThresholds;
    formattedThresholds: string;
    notes: string;
  };
};

type RawMetricDefinition = {
  id: MetricId;
  category: MetricCategory;
  evidence: MetricEvidence;
  name: LocalizedText;
  unit: LocalizedText;
  formula: LocalizedText;
  source: LocalizedText;
  window: LocalizedText;
  limitations: readonly LocalizedText[];
  coverage: {
    profile: MetricCoverageProfile;
    thresholds: CoverageThresholds;
    notes: LocalizedText;
  };
};

const activityUnitsEs = getActivityIndexUnits('es');
const activityUnitsEn = getActivityIndexUnits('en');
const productTermsEs = getProductTerms('es');
const productTermsEn = getProductTerms('en');

function t(es: string, en: string): LocalizedText {
  return { es, en };
}

function pick(value: LocalizedText, locale: Locale): string {
  return locale === 'en' ? value.en : value.es;
}

const EVIDENCE_LABELS: Record<MetricEvidence, LocalizedText> = {
  observed: t('Observado', 'Observed'),
  estimated: t('Estimado', 'Estimated'),
  derived: t('Derivado', 'Derived'),
  prediction: t('Predicción', 'Prediction'),
};

const CATEGORY_LABELS: Record<MetricCategory, LocalizedText> = {
  availability: t('Disponibilidad', 'Availability'),
  activity: t('Actividad', 'Activity'),
  balance: t('Equilibrio', 'Balance'),
  reliability: t('Fiabilidad operativa', 'Operational reliability'),
  events: t('Acontecimientos', 'Events'),
};

export function getMetricCategoryLabel(
  category: MetricCategory,
  locale: Locale = DEFAULT_LOCALE
): string {
  return pick(CATEGORY_LABELS[category], locale);
}

const STATUS_EVIDENCE_LABELS: Record<MetricEvidence, LocalizedText> = EVIDENCE_LABELS;

/**
 * Presets de umbrales alineados con las puertas reales del repositorio:
 * - insights: `DEFAULT_INSIGHT_QUALITY` (70 % de días, 7 días, 20 muestras...)
 * - reportes mensuales: misma puerta sobre el mes seleccionado
 * - snapshots: una muestra fresca por estación
 * - eventos: 90 % de estaciones activas por hora real y 4 días equivalentes
 */
const INSIGHT_THRESHOLDS: CoverageThresholds = {
  minCoverageRatio: DEFAULT_INSIGHT_QUALITY.minCoverageRatio,
  minCoveredDays: DEFAULT_INSIGHT_QUALITY.minCoveredDays,
  minSamples: DEFAULT_INSIGHT_QUALITY.minSamples,
  minActiveDays: DEFAULT_INSIGHT_QUALITY.minActiveDays,
  minActiveStations: DEFAULT_INSIGHT_QUALITY.minActiveStations,
  completeCoverageRatio: 1,
  staleAfterMinutes: null,
  minSampleCoverageRatio: DEFAULT_COVERAGE_THRESHOLDS.minSampleCoverageRatio,
};

const LIVE_SNAPSHOT_THRESHOLDS: CoverageThresholds = {
  minCoverageRatio: 1,
  minCoveredDays: 1,
  minSamples: 1,
  minActiveDays: 1,
  minActiveStations: 1,
  completeCoverageRatio: 1,
  staleAfterMinutes: undefined,
  minSampleCoverageRatio: undefined,
};

const EVENT_COMPARISON_THRESHOLDS: CoverageThresholds = {
  minCoverageRatio: 1,
  minCoveredDays: 1,
  minSamples: DEFAULT_INSIGHT_QUALITY.minSamples,
  minActiveDays: 1,
  minActiveStations: 1,
  completeCoverageRatio: 1,
  staleAfterMinutes: null,
  minSampleCoverageRatio: DEFAULT_COVERAGE_THRESHOLDS.minSampleCoverageRatio,
  minStationCoverageRatio: 0.9,
  minBaselineDaysPerEventDay: 4,
};

const ACTIVITY_LIMITS: readonly LocalizedText[] = [
  t(activityUnitsEs.tooltip, activityUnitsEn.tooltip),
  t(productTermsEs.estimate.definition, productTermsEn.estimate.definition),
  t(
    'Una variación porcentual describe el cambio observado; no atribuye una causa ni equivale a viajes oficiales.',
    'A percentage variation describes the observed change; it does not attribute a cause and is not official trips.'
  ),
];

const SNAPSHOT_LIMITS: readonly LocalizedText[] = [
  t(
    'Es una foto del último estado conocido: puede cambiar en minutos y no es una media histórica.',
    'It is a snapshot of the last known state: it can change within minutes and is not a historical average.'
  ),
  t(
    'Las estaciones sin muestra o con capacidad cero se excluyen; no se rellenan con cero.',
    'Stations without a sample or with zero capacity are excluded; they are not filled with zero.'
  ),
];

const RAW_METRICS: readonly RawMetricDefinition[] = [
  {
    id: 'activity_index_total',
    category: 'activity',
    evidence: 'estimated',
    name: t('Índice de actividad', 'Activity index'),
    unit: t(activityUnitsEs.total, activityUnitsEn.total),
    formula: t(
      'Σ por estación y franja de ((bikesMax − bikesMin) + (anchorsMax − anchorsMin)); agregado desde demand-sql.ts: (bikesMax - bikesMin) + (anchorsMax - anchorsMin).',
      'Σ per station and slot of ((bikesMax − bikesMin) + (anchorsMax − anchorsMin)), aggregated from demand-sql.ts: (bikesMax - bikesMin) + (anchorsMax - anchorsMin).'
    ),
    source: t(
      'Agregados de GBFS: HourlyStationStat y DailyStationStat; rankings y MonthlyReportSnapshot.',
      'GBFS aggregates: HourlyStationStat and DailyStationStat; rankings and MonthlyReportSnapshot.'
    ),
    window: t(
      `Ventana del ranking (${ANALYTICS_WINDOWS.rankingDays} días por defecto), día natural o mes seleccionado según la vista.`,
      `Ranking window (${ANALYTICS_WINDOWS.rankingDays} days by default), calendar day or selected month depending on the view.`
    ),
    limitations: ACTIVITY_LIMITS,
    coverage: {
      profile: 'rolling_window',
      thresholds: INSIGHT_THRESHOLDS,
      notes: t(
        'Solo se interpreta si el periodo supera la puerta de calidad; los días sin muestras no cuentan como actividad cero.',
        'It is only interpreted when the period passes the quality gate; days without samples do not count as zero activity.'
      ),
    },
  },
  {
    id: 'activity_index_per_day',
    category: 'activity',
    evidence: 'estimated',
    name: t('Índice de actividad diario', 'Daily activity index'),
    unit: t(activityUnitsEs.perDay, activityUnitsEn.perDay),
    formula: t(
      'Suma de la variación de bicis y huecos de cada estación en el día: Σ ((bikesMax − bikesMin) + (anchorsMax − anchorsMin)).',
      'Sum of each station bike and dock variation during the day: Σ ((bikesMax − bikesMin) + (anchorsMax − anchorsMin)).'
    ),
    source: t(
      'DailyStationStat / DailySystemStat, agregados a partir de los snapshots GBFS.',
      'DailyStationStat / DailySystemStat, aggregated from GBFS snapshots.'
    ),
    window: t('Día natural en hora local; mes en curso o mes cerrado.', 'Calendar day in local time; running or closed month.'),
    limitations: ACTIVITY_LIMITS,
    coverage: {
      profile: 'daily_series',
      thresholds: INSIGHT_THRESHOLDS,
      notes: t(
        'Para comparar meses se emparejan días equivalentes o se normaliza por día con muestras; el mes en curso es provisional.',
        'Month comparisons pair equivalent days or normalize by days with samples; the running month is provisional.'
      ),
    },
  },
  {
    id: 'activity_index_per_month',
    category: 'activity',
    evidence: 'estimated',
    name: t('Índice de actividad mensual', 'Monthly activity index'),
    unit: t(activityUnitsEs.perMonth, activityUnitsEn.perMonth),
    formula: t(
      'Σ del índice de actividad diario de los días con muestras del mes; los meses se normalizan por día cuando se comparan.',
      'Σ of the daily activity index for days with samples in the month; months are normalized per day when compared.'
    ),
    source: t(
      'DailySystemStat, informes mensuales sellados en MonthlyReportSnapshot y caché Redis.',
      'DailySystemStat, monthly reports sealed in MonthlyReportSnapshot and Redis cache.'
    ),
    window: t(
      'Mes calendario seleccionado; archivo de informes de 36 meses.',
      'Selected calendar month; 36-month report archive.'
    ),
    limitations: [
      ...ACTIVITY_LIMITS,
      t(
        'Un mes incompleto no se extrapola ni se equipara a un mes cerrado; los días ausentes no se rellenan.',
        'An incomplete month is not extrapolated or treated as a closed month; missing days are not filled in.'
      ),
    ],
    coverage: {
      profile: 'monthly_report',
      thresholds: INSIGHT_THRESHOLDS,
      notes: t(
        'Un mes cerrado completo es `completo`; si falta cobertura pero supera el mínimo es `parcial`; por debajo del mínimo es `insuficiente`.',
        'A complete closed month is `complete`; if coverage is missing but above the minimum it is `partial`; below the minimum it is `insufficient`.'
      ),
    },
  },
  {
    id: 'station_daily_activity',
    category: 'activity',
    evidence: 'estimated',
    name: t('Actividad media por estación y día', 'Average daily activity per station'),
    unit: t(activityUnitsEs.perDay, activityUnitsEn.perDay),
    formula: t(
      'Σ demanda diaria de las estaciones del ámbito / número de días-estación con muestras (demandScore / station-days).',
      'Σ daily demand of stations in scope / number of station-days with samples (demandScore / station-days).'
    ),
    source: t(
      'DailyStationStat y perfiles diarios cacheados; comparador de barrios y descubrimientos.',
      'DailyStationStat and cached daily profiles; district comparison and insights.'
    ),
    window: t('Últimos 90 días en comparativas de barrio; mes seleccionado en descubrimientos.', 'Last 90 days in district comparisons; selected month in insights.'),
    limitations: ACTIVITY_LIMITS,
    coverage: {
      profile: 'rolling_window',
      thresholds: INSIGHT_THRESHOLDS,
      notes: t(
        'Se informa de cuántas estaciones y días tienen muestras; si faltan estaciones del ámbito la métrica no se muestra como completa.',
        'The number of stations and days with samples is reported; if stations in scope are missing the metric is not shown as complete.'
      ),
    },
  },
  {
    id: 'station_activity_per_100_anchors',
    category: 'activity',
    evidence: 'estimated',
    name: t('Actividad por 100 anclajes', 'Activity per 100 docks'),
    unit: t(
      `${activityUnitsEs.total} / 100 anclajes`,
      `${activityUnitsEn.total} / 100 docks`
    ),
    formula: t(
      '(actividad media por estación / capacidad media por estación) × 100.',
      '(average activity per station / average capacity per station) × 100.'
    ),
    source: t(
      'StationRanking (turnoverScore) junto a la capacidad del snapshot de estaciones.',
      'StationRanking (turnoverScore) together with station snapshot capacity.'
    ),
    window: t(
      `Ventana del ranking (${ANALYTICS_WINDOWS.rankingDays} días por defecto).`,
      `Ranking window (${ANALYTICS_WINDOWS.rankingDays} days by default).`
    ),
    limitations: [
      ...ACTIVITY_LIMITS,
      t(
        'Normaliza por capacidad para comparar estaciones o barrios de tamaño distinto; no mide viajes ni ingresos.',
        'It normalizes by capacity to compare stations or districts of different sizes; it does not measure trips or revenue.'
      ),
    ],
    coverage: {
      profile: 'rolling_window',
      thresholds: INSIGHT_THRESHOLDS,
      notes: t(
        'Si falta alguna estación del ámbito en el ranking, la métrica queda sin datos comparables en lugar de estimarse con una parte.',
        'If any station in scope is missing from the ranking, the metric has no comparable data instead of being estimated from a partial set.'
      ),
    },
  },
  {
    id: 'current_bikes',
    category: 'availability',
    evidence: 'observed',
    name: t('Bicis disponibles ahora', 'Bikes available now'),
    unit: t('bicis', 'bikes'),
    formula: t('Suma de bikesAvailable del último snapshot válido por estación.', 'Sum of bikesAvailable from the latest valid snapshot per station.'),
    source: t('Feed GBFS oficial: station_status, última muestra almacenada.', 'Official GBFS feed: station_status, latest stored sample.'),
    window: t('Último snapshot disponible; se muestra con su hora de actualización.', 'Latest available snapshot; shown with its update time.'),
    limitations: SNAPSHOT_LIMITS,
    coverage: {
      profile: 'live_snapshot',
      thresholds: LIVE_SNAPSHOT_THRESHOLDS,
      notes: t(
        'Exige al menos una estación en el último snapshot y frescura dentro del umbral derivado de la cadencia real de recogida.',
        'Requires at least one station in the latest snapshot and freshness within the threshold derived from the real collection cadence.'
      ),
    },
  },
  {
    id: 'current_free_anchors',
    category: 'availability',
    evidence: 'observed',
    name: t('Huecos libres ahora', 'Free docks now'),
    unit: t('huecos libres', 'free docks'),
    formula: t('Suma de anchorsFree del último snapshot válido por estación.', 'Sum of anchorsFree from the latest valid snapshot per station.'),
    source: t('Feed GBFS oficial: station_status, última muestra almacenada.', 'Official GBFS feed: station_status, latest stored sample.'),
    window: t('Último snapshot disponible; se muestra con su hora de actualización.', 'Latest available snapshot; shown with its update time.'),
    limitations: SNAPSHOT_LIMITS,
    coverage: {
      profile: 'live_snapshot',
      thresholds: LIVE_SNAPSHOT_THRESHOLDS,
      notes: t(
        'Exige al menos una estación en el último snapshot y frescura dentro del umbral derivado de la cadencia real de recogida.',
        'Requires at least one station in the latest snapshot and freshness within the threshold derived from the real collection cadence.'
      ),
    },
  },
  {
    id: 'current_occupancy',
    category: 'availability',
    evidence: 'derived',
    name: t('Ocupación actual', 'Current occupancy'),
    unit: t('% de ocupación', '% occupancy'),
    formula: t(
      'bikesAvailable / capacity por estación; en agregados, bicis disponibles / anclajes totales del último snapshot.',
      'bikesAvailable / capacity per station; in aggregates, available bikes / total docks from the latest snapshot.'
    ),
    source: t(
      'StationStatus más capacidad de station_information.',
      'StationStatus plus capacity from station_information.'
    ),
    window: t('Último snapshot disponible.', 'Latest available snapshot.'),
    limitations: [
      ...SNAPSHOT_LIMITS,
      t(
        'No es una ocupación media histórica ni una garantía de disponibilidad futura; las estaciones con capacidad cero se excluyen.',
        'It is not a historical average occupancy or a guarantee of future availability; stations with zero capacity are excluded.'
      ),
    ],
    coverage: {
      profile: 'live_snapshot',
      thresholds: LIVE_SNAPSHOT_THRESHOLDS,
      notes: t(
        'Sin estaciones con capacidad válida en el snapshot el estado es `sin datos`.',
        'Without stations with valid capacity in the snapshot the state is `no data`.'
      ),
    },
  },
  {
    id: 'network_balance_index',
    category: 'balance',
    evidence: 'derived',
    name: t('Índice de equilibrio de la red', 'Network balance index'),
    unit: t('% (índice 0–100)', '% (index 0–100)'),
    formula: t(
      '1 − (2 / n) × Σ |ocupación_estación − 0,5|, con ocupación = bicis / capacidad; se expresa de 0 a 100.',
      '1 − (2 / n) × Σ |station_occupancy − 0.5|, with occupancy = bikes / capacity; displayed from 0 to 100.'
    ),
    source: t(
      'Último snapshot de estaciones (StationStatus + capacidad).',
      'Latest station snapshot (StationStatus + capacity).'
    ),
    window: t('Último snapshot disponible.', 'Latest available snapshot.'),
    limitations: [
      ...SNAPSHOT_LIMITS,
      t(
        'Mide cuánto se acerca la ocupación al 50 %; un valor alto no garantiza una estación concreta con bicis y huecos a la vez.',
        'It measures how close occupancy is to 50%; a high value does not guarantee bikes and docks at a specific station at the same time.'
      ),
    ],
    coverage: {
      profile: 'live_snapshot',
      thresholds: LIVE_SNAPSHOT_THRESHOLDS,
      notes: t(
        'Necesita al menos una estación con capacidad positiva; si no hay muestras se devuelve `sin datos` en lugar de cero.',
        'Requires at least one station with positive capacity; without samples it returns `no data` instead of zero.'
      ),
    },
  },
  {
    id: 'network_balance_status',
    category: 'balance',
    evidence: 'derived',
    name: t('Estado de equilibrio de la red', 'Network balance status'),
    unit: t('estado', 'status'),
    formula: t(
      'Cuenta estaciones críticas con bikesAvailable ≤ 0 o anchorsFree ≤ 0: tenso si hay alguna, equilibrado si ninguna; sin muestra suficiente queda «sin evidencia suficiente».',
      'Counts critical stations with bikesAvailable ≤ 0 or anchorsFree ≤ 0: strained if any, balanced if none; without enough sample it stays "not enough evidence".'
    ),
    source: t(
      'Último snapshot de estaciones (StationStatus).',
      'Latest station snapshot (StationStatus).'
    ),
    window: t('Último snapshot disponible.', 'Latest available snapshot.'),
    limitations: [
      t(
        `${productTermsEs.networkBalance.definition} No es una instrucción de redistribución.`,
        `${productTermsEn.networkBalance.definition} It is not a redistribution instruction.`
      ),
      ...SNAPSHOT_LIMITS,
    ],
    coverage: {
      profile: 'live_snapshot',
      thresholds: LIVE_SNAPSHOT_THRESHOLDS,
      notes: t(
        'Sin estaciones en el snapshot no se afirma equilibrio: el estado de cobertura es `sin datos`.',
        'Without stations in the snapshot balance is not asserted: coverage state is `no data`.'
      ),
    },
  },
  {
    id: 'problem_time_share',
    category: 'reliability',
    evidence: 'derived',
    name: t('Tiempo con problemas', 'Problem time share'),
    unit: t('% de horas-estación', '% of station-hours'),
    formula: t(
      '(Σ emptyShare + fullShare ponderado por sampleCount) sobre el total de muestras horarias; en rankings, (emptyHours + fullHours) / totalHours.',
      '(Σ emptyShare + fullShare weighted by sampleCount) over total hourly samples; in rankings, (emptyHours + fullHours) / totalHours.'
    ),
    source: t(
      'HourlyStationStat (perfiles horarios) y StationRanking; vacío = bicis medias ≤ 1, lleno = huecos medios ≤ 1.',
      'HourlyStationStat (hourly profiles) and StationRanking; empty = average bikes ≤ 1, full = average docks ≤ 1.'
    ),
    window: t('Últimos 30 días en comparativas de barrio; ventana del ranking o mes en informes.', 'Last 30 days in district comparisons; ranking window or month in reports.'),
    limitations: [
      t(
        'Es una proporción ponderada por muestras, no una duración continua de episodios ni una valoración contractual.',
        'It is a sample-weighted proportion, not continuous episode duration or a contractual assessment.'
      ),
      t(
        'Las estaciones sin perfil horario se ocultan del cálculo; no se sustituyen por cero.',
        'Stations without an hourly profile are hidden from the calculation; they are not replaced by zero.'
      ),
    ],
    coverage: {
      profile: 'rolling_window',
      thresholds: INSIGHT_THRESHOLDS,
      notes: t(
        'Se exige cobertura suficiente de perfiles horarios del ámbito; el estado nunca pasa de `parcial` si faltan estaciones.',
        'Sufficient hourly profile coverage in scope is required; the state never goes beyond `partial` if stations are missing.'
      ),
    },
  },
  {
    id: 'peak_hour_service_share',
    category: 'reliability',
    evidence: 'derived',
    name: t('Servicio en hora punta', 'Peak-hour service share'),
    unit: t('% de horas-estación con servicio', '% of station-hours with service'),
    formula: t(
      '1 − proporción ponderada de horas-estación vacías o llenas en las franjas 07:00–09:59 y 17:00–19:59 (hora local).',
      '1 − weighted share of empty or full station-hours in 07:00–09:59 and 17:00–19:59 (local time).'
    ),
    source: t(
      'HourlyStationStat (perfiles horarios cacheados de 30 días).',
      'HourlyStationStat (cached 30-day hourly profiles).'
    ),
    window: t('Últimos 30 días en hora local del sistema.', 'Last 30 days in the system local time.'),
    limitations: [
      t(
        'Las franjas punta son fijas (mañana y tarde) y pueden no coincidir con la punta real de cada barrio o estación.',
        'Peak slots are fixed (morning and afternoon) and may not match the real peak of each district or station.'
      ),
      t(
        'Un valor alto indica servicio en los buckets horarios observados, no una garantía de disponibilidad puntual.',
        'A high value indicates service in observed hourly buckets, not a guarantee of point-in-time availability.'
      ),
    ],
    coverage: {
      profile: 'rolling_window',
      thresholds: INSIGHT_THRESHOLDS,
      notes: t(
        'Se muestra el número de estaciones con perfil horario frente al total; sin muestras en hora punta queda `sin datos`.',
        'The number of stations with an hourly profile versus the total is shown; without peak-hour samples it stays `no data`.'
      ),
    },
  },
  {
    id: 'station_friction_hours',
    category: 'reliability',
    evidence: 'derived',
    name: t('Horas con problemas por estación', 'Problem hours per station'),
    unit: t('horas', 'hours'),
    formula: t(
      'emptyHours + fullHours de StationRanking: horas con bicis medias ≤ 1 o huecos medios ≤ 1 en la ventana.',
      'emptyHours + fullHours from StationRanking: hours with average bikes ≤ 1 or average docks ≤ 1 in the window.'
    ),
    source: t(
      'StationRanking calculado sobre HourlyStationStat por el job de rankings.',
      'StationRanking computed over HourlyStationStat by the rankings job.'
    ),
    window: t(
      `Ventana del ranking (${ANALYTICS_WINDOWS.rankingDays} días por defecto).`,
      `Ranking window (${ANALYTICS_WINDOWS.rankingDays} days by default).`
    ),
    limitations: [
      t(
        'Cuenta buckets horarios agregados, no minutos continuos; una hora con muestras parciales no equivale a una hora completa.',
        'It counts aggregated hourly buckets, not continuous minutes; an hour with partial samples is not a full hour.'
      ),
      t(
        'Las estaciones sin datos suficientes en la ventana no aparecen en el ranking.',
        'Stations without enough data in the window do not appear in the ranking.'
      ),
    ],
    coverage: {
      profile: 'rolling_window',
      thresholds: INSIGHT_THRESHOLDS,
      notes: t(
        'El ranking exige muestras en la ventana; ausencia de una estación no se interpreta como cero horas problema.',
        'The ranking requires samples in the window; a missing station is not interpreted as zero problem hours.'
      ),
    },
  },
  {
    id: 'critical_episode_duration',
    category: 'reliability',
    evidence: 'derived',
    name: t('Duración de episodio crítico', 'Critical episode duration'),
    unit: t('minutos', 'minutes'),
    formula: t(
      'Duración continua máxima (o media) de episodios vacío/lleno registrados en StationCriticalEpisode; en descubrimientos se exige un mínimo de 45 minutos.',
      'Maximum (or average) continuous duration of empty/full episodes stored in StationCriticalEpisode; insights require at least 45 minutes.'
    ),
    source: t(
      'StationCriticalEpisode y agregados por estación del informe mensual.',
      'StationCriticalEpisode and monthly report station aggregates.'
    ),
    window: t('Mes del informe o ventana histórica del descubrimiento.', 'Report month or insight historical window.'),
    limitations: [
      t(
        'Mide la racha detectada con las marcas agregadas; no identifica la causa ni la disponibilidad de estaciones alternativas.',
        'It measures the episode detected from aggregated timestamps; it does not identify the cause or nearby alternative availability.'
      ),
      t(
        'Los episodios más cortos que el umbral no se publican como hallazgo.',
        'Episodes shorter than the threshold are not published as insights.'
      ),
    ],
    coverage: {
      profile: 'insight_month',
      thresholds: { ...INSIGHT_THRESHOLDS, minCoveredDays: 1, minActiveDays: 1, minActiveStations: 1 },
      notes: t(
        'Exige muestras de la estación en el mes, estación activa y racha ≥ 45 minutos; sin muestra suficiente no hay hallazgo.',
        'Requires station samples in the month, an active station and an episode ≥ 45 minutes; without enough sample there is no insight.'
      ),
    },
  },
  {
    id: 'daily_balance_index',
    category: 'balance',
    evidence: 'derived',
    name: t('Índice de equilibrio diario', 'Daily balance index'),
    unit: t('índice 0–100', 'index 0–100'),
    formula: t(
      'Media por estación de 1 − 2 × |ocupación media diaria − 0,5|, con 0,5 cuando no hay ocupación; se muestra de 0 a 100.',
      'Average per station of 1 − 2 × |average daily occupancy − 0.5|, using 0.5 when occupancy is missing; displayed from 0 to 100.'
    ),
    source: t(
      'DailySystemStat y serie diaria histórica (history-read-model).',
      'DailySystemStat and historical daily series (history-read-model).'
    ),
    window: t('Día natural; serie histórica de hasta 365 días y ventana de récords de 365 días.', 'Calendar day; historical series up to 365 days and 365-day record window.'),
    limitations: [
      t(
        'Es un resumen de ocupación media diaria, no una garantía de que cada estación tuviera bicis y huecos durante todo el día.',
        'It summarizes average daily occupancy, not a guarantee that every station had bikes and docks all day.'
      ),
      t(
        'Los días sin muestras no se interpretan como equilibrio cero ni como récord.',
        'Days without samples are not interpreted as zero balance or as records.'
      ),
    ],
    coverage: {
      profile: 'insight_month',
      thresholds: INSIGHT_THRESHOLDS,
      notes: t(
        'Para récords se exige una ventana de 365 días con al menos 14 días previos con datos y muestras suficientes.',
        'Records require a 365-day window with at least 14 prior days with data and enough samples.'
      ),
    },
  },
  {
    id: 'monthly_occupancy',
    category: 'balance',
    evidence: 'derived',
    name: t('Ocupación media mensual', 'Average monthly occupancy'),
    unit: t('% de ocupación', '% occupancy'),
    formula: t(
      'Media ponderada por totalHours de la ocupación media por estación en el mes (occupancyWeighted / totalHours).',
      'Total-hours-weighted average of average station occupancy in the month (occupancyWeighted / totalHours).'
    ),
    source: t(
      'HourlyStationStat agregado en el informe mensual (MonthlyReportSnapshot).',
      'HourlyStationStat aggregated in the monthly report (MonthlyReportSnapshot).'
    ),
    window: t('Mes calendario seleccionado.', 'Selected calendar month.'),
    limitations: [
      t(
        'Pondera por horas observadas, no da el mismo peso a cada estación ni sustituye horas sin muestras.',
        'It weights by observed hours, does not give each station equal weight and does not replace hours without samples.'
      ),
      t(
        'Un mes en curso es provisional y no se compara como si estuviera cerrado.',
        'A running month is provisional and is not compared as if it were closed.'
      ),
    ],
    coverage: {
      profile: 'monthly_report',
      thresholds: INSIGHT_THRESHOLDS,
      notes: t(
        'Se aplica la misma puerta de cobertura que al informe mensual; un mes sin datos queda `sin datos`.',
        'The same coverage gate as the monthly report applies; a month without data stays `no data`.'
      ),
    },
  },
  {
    id: 'event_activity_comparison',
    category: 'events',
    evidence: 'estimated',
    name: t('Comparación de actividad de un acontecimiento', 'Event activity comparison'),
    unit: t(activityUnitsEs.perDay, activityUnitsEn.perDay),
    formula: t(
      'Media diaria del índice de actividad de los días del evento frente a la media de días equivalentes (4 anteriores y 4 posteriores, mismo día de la semana, hasta 12 semanas; se excluyen otros eventos). Variación = (evento − referencia) / referencia con división segura.',
      'Daily average activity index on event days versus the average of equivalent days (4 before and 4 after, same weekday, up to 12 weeks back; other events excluded). Variation = (event − baseline) / baseline with safe division.'
    ),
    source: t(
      'HourlyStationStat agregado por día local en Europe/Madrid; calendario de la instancia y archivo de prensa.',
      'HourlyStationStat aggregated by local day in Europe/Madrid; instance calendar and press archive.'
    ),
    window: t(
      'Días del acontecimiento y hasta 12 semanas de días equivalentes anteriores/posteriores.',
      'Event days and up to 12 weeks of equivalent days before/after.'
    ),
    limitations: [
      ...ACTIVITY_LIMITS,
      t(
        'La coincidencia temporal no demuestra causalidad; un evento futuro, en curso o cancelado no muestra resultados históricos.',
        'Temporal coincidence does not prove causality; a future, ongoing or cancelled event shows no historical results.'
      ),
    ],
    coverage: {
      profile: 'event_comparison',
      thresholds: EVENT_COMPARISON_THRESHOLDS,
      notes: t(
        'Cada día del evento debe estar completo y con al menos el 90 % de las estaciones activas actuales en cada hora real; se necesitan 4 días equivalentes válidos por cada día de evento. Si falta, el estado es `insuficiente` y no se calcula comparación.',
        'Every event day must be complete with at least 90% of current active stations in each real hour; 4 valid equivalent days are required per event day. If missing, the state is `insufficient` and no comparison is calculated.'
      ),
    },
  },
];

function materializeMetric(raw: RawMetricDefinition, locale: Locale): MetricDefinition {
  const thresholds = resolveCoverageThresholds(raw.coverage.thresholds);
  return {
    id: raw.id,
    category: raw.category,
    evidence: raw.evidence,
    evidenceLabel: pick(EVIDENCE_LABELS[raw.evidence], locale),
    name: pick(raw.name, locale),
    unit: pick(raw.unit, locale),
    formula: pick(raw.formula, locale),
    source: pick(raw.source, locale),
    window: pick(raw.window, locale),
    limitations: raw.limitations.map((limit) => pick(limit, locale)),
    coverage: {
      profile: raw.coverage.profile,
      thresholds,
      formattedThresholds: formatCoverageThresholds(thresholds, locale),
      notes: pick(raw.coverage.notes, locale),
    },
  };
}

const registryCache: Partial<Record<Locale, readonly MetricDefinition[]>> = {};

/** Registro central localizado (es/en) con definiciones, fuentes, ventanas y umbrales. */
export function getMetricRegistry(locale: Locale = DEFAULT_LOCALE): readonly MetricDefinition[] {
  const normalized = locale === 'en' ? 'en' : 'es';
  if (!registryCache[normalized]) {
    registryCache[normalized] = RAW_METRICS.map((raw) => materializeMetric(raw, normalized));
  }
  return registryCache[normalized] ?? [];
}

export const METRIC_REGISTRY: readonly MetricDefinition[] = getMetricRegistry(DEFAULT_LOCALE);

function getRawMetric(id: MetricId): RawMetricDefinition | null {
  return RAW_METRICS.find((metric) => metric.id === id) ?? null;
}

export function getMetricById(
  id: MetricId,
  locale: Locale = DEFAULT_LOCALE
): MetricDefinition | null {
  return getMetricRegistry(locale).find((metric) => metric.id === id) ?? null;
}

export function getMetricVocabulary(locale: Locale = DEFAULT_LOCALE) {
  return {
    terms: getProductTerms(locale),
    activityUnits: getActivityIndexUnits(locale),
    evidenceLabels: STATUS_EVIDENCE_LABELS,
    categoryLabels: CATEGORY_LABELS,
  };
}

/**
 * Evalúa cobertura usando los umbrales declarados por la métrica. Los umbrales
 * pueden sobrescribirse y la frescura/muestras esperadas se adaptan a la
 * cadencia real de recogida.
 */
export function evaluateMetricCoverage(
  id: MetricId,
  input: CoverageInput,
  options: Omit<CoverageOptions, 'thresholds'> & {
    thresholds?: Partial<CoverageThresholds>;
  } = {}
) {
  const metric = getRawMetric(id);
  if (!metric) {
    throw new Error(`Unknown metric: ${id}`);
  }
  return evaluateCoverage(input, {
    ...options,
    thresholds: {
      ...metric.coverage.thresholds,
      ...options.thresholds,
    },
    cadence: options.cadence,
  });
}

export function getMetricCoverageThresholds(
  id: MetricId,
  cadence?: CoverageCadence
): CoverageThresholds {
  const metric = getRawMetric(id);
  if (!metric) {
    throw new Error(`Unknown metric: ${id}`);
  }
  return resolveCoverageThresholds(metric.coverage.thresholds, cadence);
}

/**
 * Evalúa cobertura con los umbrales de la métrica y devuelve tanto el estado
 * de cobertura como su `DataState` equivalente (`ok`, `partial`, `insufficient`,
 * `provisional`, `empty`, `no_coverage`, `error` o `loading`).
 */
export function evaluateMetricDataState(
  id: MetricId,
  input: CoverageInput,
  options: Omit<CoverageOptions, 'thresholds'> & {
    thresholds?: Partial<CoverageThresholds>;
  } = {}
): { state: DataState; evaluation: CoverageEvaluation } {
  const evaluation = evaluateMetricCoverage(id, input, options);
  return {
    state: coverageEvaluationToDataState(evaluation),
    evaluation,
  };
}

export type { CoverageInput, CoverageOptions };
