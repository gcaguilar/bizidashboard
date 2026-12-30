import { resolveDataState, type DataState } from '@/lib/data-state';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { DEFAULT_INSIGHT_QUALITY } from '@/lib/insights/config';

/**
 * Estados de cobertura para las superficies nuevas y el registro de métricas.
 *
 * Complementan a `DataState` (`loading`, `empty`, `no_coverage`, `insufficient`,
 * `partial`, `provisional`, `stale`, `error`, `ok`): `mapDataStateToCoverageState`
 * y `mapCoverageStateToDataState` traducen entre ambos la semántica visible en
 * español (`completo`, `parcial`, `insuficiente`, `provisional`, `sin datos`).
 * Una ausencia de muestras nunca se interpreta como actividad cero.
 */
export type CoverageState =
  | 'complete'
  | 'partial'
  | 'insufficient'
  | 'provisional'
  | 'no_data';

export type CoverageReason =
  | 'no_period'
  | 'no_covered_days'
  | 'no_samples'
  | 'error'
  | 'loading'
  | 'insufficient_coverage'
  | 'insufficient_days'
  | 'insufficient_samples'
  | 'insufficient_active_days'
  | 'insufficient_active_stations'
  | 'insufficient_station_coverage'
  | 'insufficient_baseline_days'
  | 'stale_data'
  | 'period_open'
  | 'partial_coverage';

export type CoverageThresholds = {
  /** Fracción mínima de días esperados con muestras para interpretar el dato. */
  minCoverageRatio: number;
  /** Días mínimos con al menos una muestra válida. */
  minCoveredDays: number;
  /** Muestras agregadas mínimas en la ventana. */
  minSamples: number;
  /** Días activos mínimos (cuando aplica, p. ej. estaciones o red). */
  minActiveDays: number;
  /** Estaciones activas mínimas (cuando aplica). */
  minActiveStations: number;
  /** Fracción de cobertura que se considera periodo completo. */
  completeCoverageRatio: number;
  /**
   * Antigüedad máxima de la última muestra para métricas en vivo. `null`
   * desactiva el control de frescura (series históricas cerradas); si se omite
   * se usa el valor por defecto o se deriva de la cadencia observada.
   */
  staleAfterMinutes?: number | null;
  /**
   * Fracción mínima de las muestras esperadas según la frecuencia real de
   * recogida (`expectedSamplesPerDay`). Se combina con `minSamples` usando el
   * umbral más alto.
   */
  minSampleCoverageRatio?: number;
  /** Fracción mínima de estaciones activas por hora real (p. ej. acontecimientos). */
  minStationCoverageRatio?: number;
  /** Días equivalentes mínimos por cada día de evento. */
  minBaselineDaysPerEventDay?: number;
};

export type CoverageCadence = {
  /** Sondeos/samples observados en las últimas 24 h para derivar el intervalo. */
  pollsLast24Hours?: number | null;
  /** Intervalo observado entre recogidas, en minutos. */
  observedIntervalMinutes?: number | null;
  /** Muestras válidas esperadas por día para esta métrica y ámbito. */
  expectedSamplesPerDay?: number | null;
  /** Multiplicador del intervalo observado antes de marcar el dato como no fresco. */
  staleIntervalMultiplier?: number;
};

export type CoverageInput = {
  coveredDays?: number | null;
  expectedDays?: number | null;
  sampleCount?: number | null;
  activeDays?: number | null;
  activeStations?: number | null;
  stationCoverageRatio?: number | null;
  baselineDaysPerEventDay?: number | null;
  /** Periodo cerrado (mes pasado, evento finalizado). `false` = en curso. */
  isClosed?: boolean;
  isLoading?: boolean;
  error?: unknown;
  /** Permite reutilizar directamente un estado ya resuelto por `data-state`. */
  dataState?: DataState | null;
  latestSampleAgeMinutes?: number | null;
};

export type CoverageOptions = {
  thresholds?: Partial<CoverageThresholds>;
  cadence?: CoverageCadence;
  locale?: Locale;
};

export type CoverageEvaluation = {
  state: CoverageState;
  label: string;
  description: string;
  legacyState: DataState;
  meetsMinimum: boolean;
  /** Publicable/indexable con la puerta de calidad; provisional no lo es. */
  publishable: boolean;
  coverageRatio: number;
  sampleCoverageRatio: number | null;
  expectedSamples: number | null;
  effectiveMinSamples: number;
  stale: boolean;
  thresholds: CoverageThresholds;
  reasons: CoverageReason[];
};

export const DEFAULT_COVERAGE_THRESHOLDS: CoverageThresholds = {
  minCoverageRatio: DEFAULT_INSIGHT_QUALITY.minCoverageRatio,
  minCoveredDays: DEFAULT_INSIGHT_QUALITY.minCoveredDays,
  minSamples: DEFAULT_INSIGHT_QUALITY.minSamples,
  minActiveDays: DEFAULT_INSIGHT_QUALITY.minActiveDays,
  minActiveStations: DEFAULT_INSIGHT_QUALITY.minActiveStations,
  completeCoverageRatio: 1,
  staleAfterMinutes: 10,
  minSampleCoverageRatio: 0.5,
};

export const COVERAGE_STATES: readonly CoverageState[] = [
  'complete',
  'partial',
  'insufficient',
  'provisional',
  'no_data',
];

type LocalizedCoverageMeta = {
  label: string;
  description: string;
};

const COVERAGE_STATE_COPY: Record<CoverageState, { es: LocalizedCoverageMeta; en: LocalizedCoverageMeta }> = {
  complete: {
    es: {
      label: 'completo',
      description:
        'El periodo está cerrado o la muestra está fresca y cumple toda la cobertura exigida.',
    },
    en: {
      label: 'complete',
      description:
        'The period is closed or the snapshot is fresh and meets all required coverage.',
    },
  },
  partial: {
    es: {
      label: 'parcial',
      description:
        'Cumple la cobertura mínima para interpretarse, pero faltan días o muestras respecto al periodo completo.',
    },
    en: {
      label: 'partial',
      description:
        'It meets the minimum coverage to be interpreted, but some days or samples are missing compared with the full period.',
    },
  },
  insufficient: {
    es: {
      label: 'insuficiente',
      description:
        'Hay algunas muestras, pero no alcanzan los umbrales mínimos. No se interpreta ni se publica como cifra cerrada; los días sin muestras no son cero.',
    },
    en: {
      label: 'insufficient',
      description:
        'Some samples exist but fall below the minimum thresholds. It is not interpreted or published as a closed figure; days without samples are not zero.',
    },
  },
  provisional: {
    es: {
      label: 'provisional',
      description:
        'El periodo sigue en curso o la muestra aún puede cambiar. Se muestra con aviso y no se trata como resultado final.',
    },
    en: {
      label: 'provisional',
      description:
        'The period is still in progress or the sample may still change. It is shown with a warning and is not treated as a final result.',
    },
  },
  no_data: {
    es: {
      label: 'sin datos',
      description:
        'No hay muestras o cobertura suficiente de la fuente. No se sustituye por cero ni se inventan cifras.',
    },
    en: {
      label: 'no data',
      description:
        'There are no samples or sufficient source coverage. Missing data is never replaced by zero or made-up figures.',
    },
  },
};

function finiteNonNegative(value: number | null | undefined): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
}

function finitePositive(value: number | null | undefined): number | null {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function getCoverageStateMeta(
  state: CoverageState,
  locale: Locale = DEFAULT_LOCALE
): LocalizedCoverageMeta & { state: CoverageState } {
  const copy = COVERAGE_STATE_COPY[state][locale === 'en' ? 'en' : 'es'];
  return { state, ...copy };
}

export function getCoverageStateLegend(locale: Locale = DEFAULT_LOCALE) {
  return COVERAGE_STATES.map((state) => getCoverageStateMeta(state, locale));
}

/**
 * Equivalencia explícita con `src/lib/data-state.ts` para consumidores que ya
 * resuelven un `DataState`:
 * - `ok` -> `complete`
 * - `partial` -> `partial`
 * - `insufficient` -> `insufficient`
 * - `provisional` / `stale` / `loading` -> `provisional`
 * - `empty` / `no_coverage` / `error` -> `no_data`
 */
export function mapDataStateToCoverageState(state: DataState): CoverageState {
  switch (state) {
    case 'ok':
      return 'complete';
    case 'partial':
      return 'partial';
    case 'insufficient':
      return 'insufficient';
    case 'provisional':
    case 'stale':
    case 'loading':
      return 'provisional';
    case 'empty':
    case 'no_coverage':
    case 'error':
    default:
      return 'no_data';
  }
}

/**
 * Equivalencia inversa para consumidores que reciben un `CoverageState` y
 * quieren pintarlo con `DataStateNotice`. `no_data` se traduce a `no_coverage`;
 * cuando se conserva la evaluación completa, `coverageEvaluationToDataState`
 * respeta la distinción original entre `empty` y `no_coverage`.
 */
export function mapCoverageStateToDataState(state: CoverageState): DataState {
  switch (state) {
    case 'complete':
      return 'ok';
    case 'partial':
      return 'partial';
    case 'insufficient':
      return 'insufficient';
    case 'provisional':
      return 'provisional';
    case 'no_data':
    default:
      return 'no_coverage';
  }
}

/** Traduce una evaluación de cobertura completa a un `DataState` visible. */
export function coverageEvaluationToDataState(
  evaluation: CoverageEvaluation
): DataState {
  if (evaluation.state === 'no_data') {
    if (evaluation.legacyState === 'error') return 'error';
    if (evaluation.legacyState === 'loading') return 'loading';
    if (evaluation.legacyState === 'empty') return 'empty';
    return 'no_coverage';
  }
  return mapCoverageStateToDataState(evaluation.state);
}

function observedIntervalMinutes(cadence?: CoverageCadence): number | null {
  const explicit = finitePositive(cadence?.observedIntervalMinutes);
  if (explicit !== null) return explicit;
  const polls = finitePositive(cadence?.pollsLast24Hours);
  return polls !== null ? 24 * 60 / polls : null;
}

/**
 * Ajusta los umbrales a la frecuencia real de recogida. El límite de frescura
 * se deriva del intervalo observado (por defecto 3 intervalos, con mínimo de
 * 10 minutos) salvo que se indique explícitamente.
 */
export function resolveCoverageThresholds(
  base: Partial<CoverageThresholds> = {},
  cadence?: CoverageCadence
): CoverageThresholds {
  const thresholds: CoverageThresholds = { ...DEFAULT_COVERAGE_THRESHOLDS };
  for (const key of Object.keys(base) as Array<keyof CoverageThresholds>) {
    const value = base[key];
    if (value !== undefined) {
      (thresholds as Record<string, unknown>)[key] = value;
    }
  }
  const interval = observedIntervalMinutes(cadence);
  if (base.staleAfterMinutes === undefined && interval !== null) {
    const multiplier = Math.max(1, cadence?.staleIntervalMultiplier ?? 3);
    thresholds.staleAfterMinutes = Math.max(10, Math.ceil(interval * multiplier));
  }
  return thresholds;
}

export function formatCoverageThresholds(
  thresholds: CoverageThresholds,
  locale: Locale = DEFAULT_LOCALE
): string {
  const isEnglish = locale === 'en';
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  const unit = (count: number, one: string, many: string) =>
    `${count} ${Math.abs(count) === 1 ? one : many}`;
  const parts = isEnglish
    ? [
        `minimum ${percent(thresholds.minCoverageRatio)} of expected days`,
        `${unit(thresholds.minCoveredDays, 'day', 'days')} with samples`,
        unit(thresholds.minSamples, 'sample', 'samples'),
        `${unit(thresholds.minActiveDays, 'active day', 'active days')}`,
        `${unit(thresholds.minActiveStations, 'active station', 'active stations')}`,
        `complete at ${percent(thresholds.completeCoverageRatio)}`,
      ]
    : [
        `mínimo ${percent(thresholds.minCoverageRatio)} de los días esperados`,
        `${unit(thresholds.minCoveredDays, 'día', 'días')} con muestras`,
        unit(thresholds.minSamples, 'muestra', 'muestras'),
        `${unit(thresholds.minActiveDays, 'día activo', 'días activos')}`,
        `${unit(thresholds.minActiveStations, 'estación activa', 'estaciones activas')}`,
        `completo al ${percent(thresholds.completeCoverageRatio)}`,
      ];

  if (thresholds.minSampleCoverageRatio !== undefined) {
    parts.push(
      isEnglish
        ? `at least ${percent(thresholds.minSampleCoverageRatio)} of samples expected from the observed cadence`
        : `al menos ${percent(thresholds.minSampleCoverageRatio)} de las muestras esperadas según la cadencia observada`
    );
  }
  if (typeof thresholds.staleAfterMinutes === 'number') {
    parts.push(
      isEnglish
        ? `freshness up to ${thresholds.staleAfterMinutes} min`
        : `frescura máxima ${thresholds.staleAfterMinutes} min`
    );
  }
  if (thresholds.minStationCoverageRatio !== undefined) {
    parts.push(
      isEnglish
        ? `at least ${percent(thresholds.minStationCoverageRatio)} of active stations per real hour`
        : `al menos ${percent(thresholds.minStationCoverageRatio)} de estaciones activas en cada hora real`
    );
  }
  if (thresholds.minBaselineDaysPerEventDay !== undefined) {
    parts.push(
      isEnglish
        ? `${unit(thresholds.minBaselineDaysPerEventDay, 'equivalent baseline day', 'equivalent baseline days')} per event day`
        : `${unit(thresholds.minBaselineDaysPerEventDay, 'día equivalente de referencia', 'días equivalentes de referencia')} por día de evento`
    );
  }

  return parts.join(isEnglish ? '; ' : '; ') + '.';
}

export function evaluateCoverage(
  input: CoverageInput,
  options: CoverageOptions = {}
): CoverageEvaluation {
  const locale = options.locale ?? DEFAULT_LOCALE;
  const thresholds = resolveCoverageThresholds(options.thresholds, options.cadence);
  const expectedDays = finiteNonNegative(input.expectedDays);
  const coveredDays = finiteNonNegative(input.coveredDays);
  const sampleCount = finiteNonNegative(input.sampleCount);
  const coverageRatio = expectedDays > 0 ? clamp01(coveredDays / expectedDays) : 0;

  const expectedSamplesPerDay = finitePositive(options.cadence?.expectedSamplesPerDay);
  const expectedSamples =
    expectedSamplesPerDay !== null && expectedDays > 0
      ? expectedSamplesPerDay * expectedDays
      : null;
  const effectiveMinSamples = Math.max(
    thresholds.minSamples,
    expectedSamples !== null
      ? Math.ceil(expectedSamples * (thresholds.minSampleCoverageRatio ?? 0))
      : 0
  );
  const sampleCoverageRatio =
    expectedSamples !== null && expectedSamples > 0
      ? clamp01(sampleCount / expectedSamples)
      : null;
  const stale =
    input.latestSampleAgeMinutes !== undefined &&
    input.latestSampleAgeMinutes !== null &&
    typeof thresholds.staleAfterMinutes === 'number' &&
    Number.isFinite(Number(input.latestSampleAgeMinutes)) &&
    Number(input.latestSampleAgeMinutes) > thresholds.staleAfterMinutes;

  const insufficientReasons: CoverageReason[] = [];
  if (expectedDays <= 0) insufficientReasons.push('no_period');
  if (coverageRatio < thresholds.minCoverageRatio) insufficientReasons.push('insufficient_coverage');
  if (coveredDays < thresholds.minCoveredDays) insufficientReasons.push('insufficient_days');
  if (sampleCount < effectiveMinSamples) insufficientReasons.push('insufficient_samples');
  if (
    input.activeDays !== undefined &&
    input.activeDays !== null &&
    finiteNonNegative(input.activeDays) < thresholds.minActiveDays
  ) {
    insufficientReasons.push('insufficient_active_days');
  }
  if (
    input.activeStations !== undefined &&
    input.activeStations !== null &&
    finiteNonNegative(input.activeStations) < thresholds.minActiveStations
  ) {
    insufficientReasons.push('insufficient_active_stations');
  }
  if (
    thresholds.minStationCoverageRatio !== undefined &&
    input.stationCoverageRatio !== undefined &&
    input.stationCoverageRatio !== null &&
    finiteNonNegative(input.stationCoverageRatio) < thresholds.minStationCoverageRatio
  ) {
    insufficientReasons.push('insufficient_station_coverage');
  }
  if (
    thresholds.minBaselineDaysPerEventDay !== undefined &&
    input.baselineDaysPerEventDay !== undefined &&
    input.baselineDaysPerEventDay !== null &&
    finiteNonNegative(input.baselineDaysPerEventDay) < thresholds.minBaselineDaysPerEventDay
  ) {
    insufficientReasons.push('insufficient_baseline_days');
  }

  const legacyState =
    input.dataState ??
    resolveDataState({
      isLoading: input.isLoading,
      error: input.error,
      hasCoverage: expectedDays > 0 && (coveredDays > 0 || sampleCount > 0),
      hasData: coveredDays > 0 && sampleCount > 0,
      isPartial:
        coverageRatio < thresholds.completeCoverageRatio || insufficientReasons.length > 0,
      isStale: stale,
    });

  let state: CoverageState;
  const reasons: CoverageReason[] = [];

  if (legacyState === 'loading') {
    state = 'provisional';
    reasons.push('loading');
  } else if (legacyState === 'error') {
    state = 'no_data';
    reasons.push('error');
  } else if (legacyState === 'empty' || legacyState === 'no_coverage') {
    state = 'no_data';
    if (expectedDays <= 0) reasons.push('no_period');
    if (coveredDays <= 0) reasons.push('no_covered_days');
    if (sampleCount <= 0) reasons.push('no_samples');
    if (reasons.length === 0) reasons.push('insufficient_coverage');
  } else if (insufficientReasons.length > 0 || legacyState === 'insufficient') {
    state = 'insufficient';
    if (insufficientReasons.length > 0) {
      reasons.push(...insufficientReasons);
    } else {
      reasons.push('insufficient_coverage');
    }
  } else if (stale || legacyState === 'stale' || legacyState === 'provisional') {
    state = 'provisional';
    reasons.push('stale_data');
  } else if (input.isClosed === false) {
    state = 'provisional';
    reasons.push('period_open');
  } else if (legacyState === 'partial' || coverageRatio < thresholds.completeCoverageRatio) {
    state = 'partial';
    reasons.push('partial_coverage');
  } else {
    state = 'complete';
  }

  const meta = getCoverageStateMeta(state, locale);
  return {
    state,
    label: meta.label,
    description: meta.description,
    legacyState,
    meetsMinimum: state !== 'insufficient' && state !== 'no_data',
    publishable: state === 'complete' || state === 'partial',
    coverageRatio,
    sampleCoverageRatio,
    expectedSamples,
    effectiveMinSamples,
    stale,
    thresholds,
    reasons,
  };
}
