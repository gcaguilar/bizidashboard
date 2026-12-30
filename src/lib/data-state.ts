import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { translate } from '@/lib/i18n/messages';
import { DEFAULT_INSIGHT_QUALITY } from '@/lib/insights/config';
import type {
  CoverageSummary,
  PipelineStatusSummary,
} from '@/services/shared-data/types';

export type DataState =
  | 'loading'
  | 'empty'
  | 'no_coverage'
  | 'insufficient'
  | 'partial'
  | 'provisional'
  | 'stale'
  | 'error'
  | 'ok';

/**
 * Umbrales compartidos para derivar los estados explícitos `insufficient` y
 * `provisional` desde cobertura, muestras y frecuencia. Reutilizan la puerta de
 * calidad de descubrimientos para no inventar escalas paralelas.
 */
export type DataStateThresholds = {
  minCoverageRatio: number;
  minCoveredDays: number;
  minSamples: number;
  completeCoverageRatio: number;
  minSampleCoverageRatio: number;
  staleAfterMinutes?: number | null;
};

export const DEFAULT_DATA_STATE_THRESHOLDS: DataStateThresholds = {
  minCoverageRatio: DEFAULT_INSIGHT_QUALITY.minCoverageRatio,
  minCoveredDays: DEFAULT_INSIGHT_QUALITY.minCoveredDays,
  minSamples: DEFAULT_INSIGHT_QUALITY.minSamples,
  completeCoverageRatio: 1,
  minSampleCoverageRatio: 0.5,
  staleAfterMinutes: 10,
};

export type CoverageDataStateInput = {
  expectedDays?: number | null;
  coveredDays?: number | null;
  sampleCount?: number | null;
  /** Frecuencia esperada de muestras por día según la cadencia observada. */
  expectedSamplesPerDay?: number | null;
  latestSampleAgeMinutes?: number | null;
  /** `false` marca un periodo en curso o un dato que aún puede cambiar. */
  isClosed?: boolean;
  thresholds?: Partial<DataStateThresholds>;
  isLoading?: boolean;
  error?: unknown;
};

type CoverageLike = Pick<
  CoverageSummary,
  'generatedAt' | 'lastRecordedAt' | 'totalDays' | 'totalSamples'
>;

type StatusLike = Pick<PipelineStatusSummary, 'pipeline' | 'quality'>;

type ResolveDataStateInput = {
  isLoading?: boolean;
  error?: unknown;
  hasCoverage?: boolean;
  hasData?: boolean;
  isInsufficient?: boolean;
  isPartial?: boolean;
  isProvisional?: boolean;
  isStale?: boolean;
};

type DataStateMeta = {
  state: DataState;
  label: string;
  title: string;
  description: string;
  toneClasses: string;
  badgeClasses: string;
};

type DataStateCopyOptions = {
  locale?: Locale;
  subject?: string;
  loadingDescription?: string;
  emptyDescription?: string;
  noCoverageDescription?: string;
  insufficientDescription?: string;
  partialDescription?: string;
  provisionalDescription?: string;
  staleDescription?: string;
  errorDescription?: string;
  okDescription?: string;
};

type CollectionStateInput = {
  count: number;
  coverage?: CoverageLike | null;
  status?: StatusLike | null;
  isPartial?: boolean;
  thresholds?: Partial<DataStateThresholds>;
  isClosed?: boolean;
  latestSampleAgeMinutes?: number | null;
  expectedSamplesPerDay?: number | null;
};

function normalizeCount(value: number | null | undefined): number {
  return Number.isFinite(value) ? Number(value) : 0;
}

export function hasCoverageData(coverage?: CoverageLike | null): boolean {
  if (!coverage) {
    return false;
  }

  return normalizeCount(coverage.totalDays) > 0 || normalizeCount(coverage.totalSamples) > 0;
}

export function isDataStateStale(status?: StatusLike | null): boolean {
  if (!status) {
    return false;
  }

  return !status.quality.freshness.isFresh;
}

/**
 * Deriva un `DataState` explícito desde cobertura, umbrales y frecuencia real.
 * Un periodo sin muestras no se interpreta como cero: queda `no_coverage` o
 * `empty`; por debajo de los umbrales mínimos queda `insufficient`; un periodo
 * abierto o una muestra demasiado antigua queda `provisional`.
 */
export function resolveCoverageDataState(input: CoverageDataStateInput): DataState {
  if (input.isLoading) {
    return 'loading';
  }

  if (input.error) {
    return 'error';
  }

  const thresholds: DataStateThresholds = {
    ...DEFAULT_DATA_STATE_THRESHOLDS,
    ...input.thresholds,
  };
  const expectedDays = normalizeCount(input.expectedDays);
  const coveredDays = normalizeCount(input.coveredDays);
  const sampleCount = normalizeCount(input.sampleCount);

  if (expectedDays <= 0) {
    return 'no_coverage';
  }

  if (coveredDays <= 0 || sampleCount <= 0) {
    return 'empty';
  }

  const expectedSamplesPerDay = normalizeCount(input.expectedSamplesPerDay);
  const expectedSamples =
    expectedSamplesPerDay > 0 ? expectedSamplesPerDay * expectedDays : null;
  const effectiveMinSamples = Math.max(
    thresholds.minSamples,
    expectedSamples !== null
      ? Math.ceil(expectedSamples * thresholds.minSampleCoverageRatio)
      : 0
  );
  const coverageRatio = Math.min(1, Math.max(0, coveredDays / expectedDays));
  const latestSampleAgeMinutes = input.latestSampleAgeMinutes;

  if (
    coverageRatio < thresholds.minCoverageRatio ||
    coveredDays < thresholds.minCoveredDays ||
    sampleCount < effectiveMinSamples
  ) {
    return 'insufficient';
  }

  const stale =
    latestSampleAgeMinutes !== undefined &&
    latestSampleAgeMinutes !== null &&
    typeof thresholds.staleAfterMinutes === 'number' &&
    Number.isFinite(Number(latestSampleAgeMinutes)) &&
    Number(latestSampleAgeMinutes) > thresholds.staleAfterMinutes;

  if (stale || input.isClosed === false) {
    return 'provisional';
  }

  if (
    coverageRatio < thresholds.completeCoverageRatio ||
    coveredDays < expectedDays
  ) {
    return 'partial';
  }

  return 'ok';
}

export function resolveDataState({
  isLoading = false,
  error = null,
  hasCoverage = true,
  hasData = true,
  isInsufficient = false,
  isPartial = false,
  isProvisional = false,
  isStale = false,
}: ResolveDataStateInput): DataState {
  if (isLoading) {
    return 'loading';
  }

  if (error) {
    return 'error';
  }

  if (!hasCoverage) {
    return 'no_coverage';
  }

  if (!hasData) {
    return 'empty';
  }

  if (isInsufficient) {
    return 'insufficient';
  }

  if (isStale) {
    return 'stale';
  }

  if (isProvisional) {
    return 'provisional';
  }

  if (isPartial) {
    return 'partial';
  }

  return 'ok';
}

export function combineDataStates(
  states: Array<DataState | null | undefined>
): DataState {
  const normalized = states.filter(Boolean) as DataState[];

  if (normalized.length === 0) {
    return 'empty';
  }

  if (normalized.includes('error')) {
    return 'error';
  }

  if (normalized.includes('loading')) {
    return 'loading';
  }

  if (normalized.every((state) => state === 'no_coverage')) {
    return 'no_coverage';
  }

  if (normalized.every((state) => state === 'empty' || state === 'no_coverage')) {
    return normalized.includes('empty') ? 'empty' : 'no_coverage';
  }

  if (normalized.includes('insufficient')) {
    return 'insufficient';
  }

  if (normalized.includes('stale')) {
    return 'stale';
  }

  if (normalized.includes('provisional')) {
    return 'provisional';
  }

  if (normalized.includes('partial')) {
    return 'partial';
  }

  if (normalized.includes('empty') || normalized.includes('no_coverage')) {
    return 'partial';
  }

  return 'ok';
}

export function resolveStatusDataState(status: StatusLike): DataState {
  const recentStations = normalizeCount(status.quality.volume.recentStationCount);
  const totalRows = normalizeCount(status.pipeline.totalRowsCollected);

  return resolveDataState({
    hasCoverage:
      recentStations > 0 || totalRows > 0 || Boolean(status.quality.freshness.lastUpdated),
    hasData:
      recentStations > 0 || totalRows > 0 || Boolean(status.quality.freshness.lastUpdated),
    isPartial:
      recentStations > 0 &&
      recentStations < normalizeCount(status.quality.volume.expectedRange.min),
    isStale: isDataStateStale(status),
  });
}

export function resolveDatasetDataState(input: {
  coverage?: CoverageLike | null;
  status?: StatusLike | null;
  thresholds?: Partial<DataStateThresholds>;
  isClosed?: boolean;
  latestSampleAgeMinutes?: number | null;
  expectedSamplesPerDay?: number | null;
}): DataState {
  const coverage = input.coverage ?? null;
  const thresholds: DataStateThresholds = {
    ...DEFAULT_DATA_STATE_THRESHOLDS,
    ...input.thresholds,
  };
  const hasCoverage = hasCoverageData(coverage);
  const totalDays = normalizeCount(coverage?.totalDays);
  const totalSamples = normalizeCount(coverage?.totalSamples);
  const expectedSamples =
    normalizeCount(input.expectedSamplesPerDay) > 0
      ? normalizeCount(input.expectedSamplesPerDay) * Math.max(totalDays, 1)
      : null;
  const minSamples = Math.max(
    thresholds.minSamples,
    expectedSamples !== null
      ? Math.ceil(expectedSamples * thresholds.minSampleCoverageRatio)
      : 0
  );
  const staleProvisional =
    input.latestSampleAgeMinutes !== undefined &&
    input.latestSampleAgeMinutes !== null &&
    typeof thresholds.staleAfterMinutes === 'number' &&
    input.latestSampleAgeMinutes > thresholds.staleAfterMinutes;

  return resolveDataState({
    hasCoverage,
    hasData:
      hasCoverage || Boolean(input.status?.quality.freshness.lastUpdated),
    isInsufficient:
      hasCoverage &&
      ((totalDays > 0 && totalDays < thresholds.minCoveredDays) ||
        (totalDays > 0 && totalSamples < minSamples)),
    isPartial: hasCoverage && totalDays > 0 && totalDays < 30,
    isProvisional: hasCoverage && (input.isClosed === false || staleProvisional),
    isStale: isDataStateStale(input.status),
  });
}

export function resolveStationsDataState({
  count,
  coverage,
  status,
  latestSampleAgeMinutes,
  isClosed,
}: CollectionStateInput): DataState {
  const normalizedCount = normalizeCount(count);

  return resolveDataState({
    hasCoverage: normalizedCount > 0 || hasCoverageData(coverage),
    hasData: normalizedCount > 0,
    isPartial:
      normalizedCount > 0 &&
      Boolean(status) &&
      normalizedCount < normalizeCount(status?.quality.volume.expectedRange.min),
    isProvisional:
      normalizedCount > 0 &&
      (isClosed === false ||
        (latestSampleAgeMinutes !== undefined &&
          latestSampleAgeMinutes !== null &&
          latestSampleAgeMinutes > (DEFAULT_DATA_STATE_THRESHOLDS.staleAfterMinutes ?? 10))),
    isStale: normalizedCount > 0 && isDataStateStale(status),
  });
}

export function resolveRankingsDataState({
  count,
  coverage,
  status,
  requestedLimit,
  latestSampleAgeMinutes,
  isClosed,
}: CollectionStateInput & { requestedLimit?: number }): DataState {
  const normalizedCount = normalizeCount(count);
  const normalizedLimit = normalizeCount(requestedLimit);

  return resolveDataState({
    hasCoverage: normalizedCount > 0 || hasCoverageData(coverage),
    hasData: normalizedCount > 0,
    isPartial:
      normalizedCount > 0 &&
      normalizedLimit > 0 &&
      normalizedCount < normalizedLimit &&
      normalizeCount(coverage?.totalDays) > 0,
    isProvisional:
      normalizedCount > 0 &&
      (isClosed === false ||
        (latestSampleAgeMinutes !== undefined &&
          latestSampleAgeMinutes !== null &&
          latestSampleAgeMinutes > (DEFAULT_DATA_STATE_THRESHOLDS.staleAfterMinutes ?? 10))),
    isStale: normalizedCount > 0 && isDataStateStale(status),
  });
}

export function resolveHistoryDataState({
  count,
  coverage,
  status,
  expectedDays,
  compareCoverageDays = true,
  thresholds: thresholdOverrides,
  isClosed,
  latestSampleAgeMinutes,
  expectedSamplesPerDay,
}: CollectionStateInput & { expectedDays?: number; compareCoverageDays?: boolean }): DataState {
  const normalizedCount = normalizeCount(count);
  const normalizedExpectedDays = normalizeCount(expectedDays);
  const thresholds: DataStateThresholds = {
    ...DEFAULT_DATA_STATE_THRESHOLDS,
    ...thresholdOverrides,
  };
  const coverageDays = normalizeCount(coverage?.totalDays);
  const totalSamples = normalizeCount(coverage?.totalSamples);
  const expectedSamples =
    normalizeCount(expectedSamplesPerDay) > 0
      ? normalizeCount(expectedSamplesPerDay) *
        (normalizedExpectedDays > 0 ? normalizedExpectedDays : coverageDays)
      : null;
  const minSamples = Math.max(
    thresholds.minSamples,
    expectedSamples !== null
      ? Math.ceil(expectedSamples * thresholds.minSampleCoverageRatio)
      : 0
  );
  const hasSamplesData = Boolean(coverage);
  const staleProvisional =
    latestSampleAgeMinutes !== undefined &&
    latestSampleAgeMinutes !== null &&
    typeof thresholds.staleAfterMinutes === 'number' &&
    latestSampleAgeMinutes > thresholds.staleAfterMinutes;

  return resolveDataState({
    hasCoverage: hasCoverageData(coverage),
    hasData: normalizedCount > 0,
    isInsufficient:
      normalizedCount > 0 &&
      (normalizedCount < thresholds.minCoveredDays ||
        (hasSamplesData && totalSamples < minSamples) ||
        (coverageDays > 0 && coverageDays < thresholds.minCoveredDays)),
    isPartial:
      normalizedCount > 0 &&
      ((normalizedExpectedDays > 0 && normalizedCount < normalizedExpectedDays) ||
        (compareCoverageDays && coverageDays > normalizedCount)),
    isProvisional:
      normalizedCount > 0 && (isClosed === false || staleProvisional),
    isStale: normalizedCount > 0 && isDataStateStale(status),
  });
}

export function resolveMobilityDataState({
  dailyDemandCount,
  hourlySignalCount,
  requestedDemandDays,
  coverage,
  status,
  thresholds: thresholdOverrides,
  isClosed,
  latestSampleAgeMinutes,
}: {
  dailyDemandCount: number;
  hourlySignalCount: number;
  requestedDemandDays?: number;
  coverage?: CoverageLike | null;
  status?: StatusLike | null;
  thresholds?: Partial<DataStateThresholds>;
  isClosed?: boolean;
  latestSampleAgeMinutes?: number | null;
}): DataState {
  const normalizedDemandCount = normalizeCount(dailyDemandCount);
  const normalizedHourlyCount = normalizeCount(hourlySignalCount);
  const hasData = normalizedDemandCount > 0 || normalizedHourlyCount > 0;
  const thresholds: DataStateThresholds = {
    ...DEFAULT_DATA_STATE_THRESHOLDS,
    ...thresholdOverrides,
  };
  const staleProvisional =
    latestSampleAgeMinutes !== undefined &&
    latestSampleAgeMinutes !== null &&
    typeof thresholds.staleAfterMinutes === 'number' &&
    latestSampleAgeMinutes > thresholds.staleAfterMinutes;

  return resolveDataState({
    hasCoverage: hasData || hasCoverageData(coverage),
    hasData,
    isInsufficient:
      normalizedDemandCount > 0 && normalizedDemandCount < thresholds.minCoveredDays,
    isPartial:
      normalizedDemandCount > 0 &&
      normalizeCount(requestedDemandDays) > 0 &&
      normalizedDemandCount < normalizeCount(requestedDemandDays),
    isProvisional: hasData && (isClosed === false || staleProvisional),
    isStale: hasData && isDataStateStale(status),
  });
}

export function shouldShowDataStateNotice(state: DataState): boolean {
  return state !== 'ok';
}

export function getDataStateMeta(
  state: DataState,
  options: DataStateCopyOptions = {}
): DataStateMeta {
  const locale = options.locale ?? DEFAULT_LOCALE;
  const subject = options.subject ?? translate(locale, 'dataState.defaultSubject');

  switch (state) {
    case 'loading':
      return {
        state,
        label: translate(locale, 'dataState.loading.label'),
        title: translate(locale, 'dataState.loading.title'),
        description:
          options.loadingDescription ?? translate(locale, 'dataState.loading.description', { subject }),
        toneClasses:
          'border-[var(--primary)]/30 bg-[var(--primary)]/10 text-[var(--foreground)]',
        badgeClasses:
          'border-[var(--primary)]/30 bg-[var(--primary)]/15 text-[var(--primary)]',
      };
    case 'empty':
      return {
        state,
        label: translate(locale, 'dataState.empty.label'),
        title: translate(locale, 'dataState.empty.title'),
        description:
          options.emptyDescription ??
          translate(locale, 'dataState.empty.description', { subject }),
        toneClasses:
          'border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)]',
        badgeClasses:
          'border-[var(--border)] bg-[var(--muted)]/15 text-[var(--muted)]',
      };
    case 'no_coverage':
      return {
        state,
        label: translate(locale, 'dataState.no_coverage.label'),
        title: translate(locale, 'dataState.no_coverage.title'),
        description:
          options.noCoverageDescription ??
          translate(locale, 'dataState.no_coverage.description', { subject }),
        toneClasses:
          'border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)]',
        badgeClasses:
          'border-[var(--border)] bg-[var(--muted)]/15 text-[var(--muted)]',
      };
    case 'insufficient':
      return {
        state,
        label: translate(locale, 'dataState.insufficient.label'),
        title: translate(locale, 'dataState.insufficient.title'),
        description:
          options.insufficientDescription ??
          translate(locale, 'dataState.insufficient.description', { subject }),
        toneClasses:
          'border-[var(--warning)]/40 bg-[var(--warning)]/10 text-[var(--foreground)]',
        badgeClasses:
          'border-[var(--warning)]/40 bg-[var(--warning)]/15 text-[var(--warning)]',
      };
    case 'partial':
      return {
        state,
        label: translate(locale, 'dataState.partial.label'),
        title: translate(locale, 'dataState.partial.title'),
        description:
          options.partialDescription ??
          translate(locale, 'dataState.partial.description', { subject }),
        toneClasses:
          'border-[var(--warning)]/30 bg-[var(--warning)]/10 text-[var(--foreground)]',
        badgeClasses:
          'border-[var(--warning)]/30 bg-[var(--warning)]/15 text-[var(--warning)]',
      };
    case 'provisional':
      return {
        state,
        label: translate(locale, 'dataState.provisional.label'),
        title: translate(locale, 'dataState.provisional.title'),
        description:
          options.provisionalDescription ??
          translate(locale, 'dataState.provisional.description', { subject }),
        toneClasses:
          'border-[var(--primary)]/30 bg-[var(--primary)]/10 text-[var(--foreground)]',
        badgeClasses:
          'border-[var(--primary)]/30 bg-[var(--primary)]/15 text-[var(--primary)]',
      };
    case 'stale':
      return {
        state,
        label: translate(locale, 'dataState.stale.label'),
        title: translate(locale, 'dataState.stale.title'),
        description:
          options.staleDescription ??
          translate(locale, 'dataState.stale.description', { subject }),
        toneClasses:
          'border-[var(--warning)]/30 bg-[var(--warning)]/10 text-[var(--foreground)]',
        badgeClasses:
          'border-[var(--warning)]/30 bg-[var(--warning)]/15 text-[var(--warning)]',
      };
    case 'error':
      return {
        state,
        label: translate(locale, 'dataState.error.label'),
        title: translate(locale, 'dataState.error.title'),
        description:
          options.errorDescription ??
          translate(locale, 'dataState.error.description', { subject }),
        toneClasses:
          'border-[var(--danger)]/30 bg-[var(--danger)]/10 text-[var(--foreground)]',
        badgeClasses:
          'border-[var(--danger)]/30 bg-[var(--danger)]/15 text-[var(--danger)]',
      };
    case 'ok':
    default:
      return {
        state: 'ok',
        label: translate(locale, 'dataState.ok.label'),
        title: translate(locale, 'dataState.ok.title'),
        description:
          options.okDescription ?? translate(locale, 'dataState.ok.description', { subject }),
        toneClasses:
          'border-[var(--success)]/30 bg-[var(--success)]/10 text-[var(--foreground)]',
        badgeClasses:
          'border-[var(--success)]/30 bg-[var(--success)]/15 text-[var(--success)]',
      };
  }
}
