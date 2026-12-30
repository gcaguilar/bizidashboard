import { describe, expect, it } from 'vitest';
import {
  DEFAULT_COVERAGE_THRESHOLDS,
  METRIC_IDS,
  METRIC_REGISTRY,
  evaluateCoverage,
  evaluateMetricCoverage,
  formatCoverageThresholds,
  coverageEvaluationToDataState,
  evaluateMetricDataState,
  getCoverageStateLegend,
  getMetricById,
  getMetricCoverageThresholds,
  getMetricRegistry,
  getMetricVocabulary,
  mapCoverageStateToDataState,
  mapDataStateToCoverageState,
  resolveCoverageThresholds,
} from '@/lib/metric-registry';
import { DEFAULT_INSIGHT_QUALITY } from '@/lib/insights/config';
import { getActivityIndexUnits, getProductTerms } from '@/lib/product-copy';

const baseInput = {
  expectedDays: 30,
  coveredDays: 30,
  sampleCount: 100,
  activeDays: 20,
  activeStations: 10,
  isClosed: true,
};

describe('central metric registry', () => {
  it('registers every declared id once with complete es/en definitions', () => {
    expect(METRIC_REGISTRY.map((metric) => metric.id)).toEqual([...METRIC_IDS]);
    expect(new Set(METRIC_REGISTRY.map((metric) => metric.id)).size).toBe(METRIC_IDS.length);

    for (const locale of ['es', 'en'] as const) {
      const metrics = getMetricRegistry(locale);
      expect(metrics).toHaveLength(METRIC_IDS.length);
      for (const metric of metrics) {
        expect(metric.name.trim().length).toBeGreaterThan(0);
        expect(metric.unit.trim().length).toBeGreaterThan(0);
        expect(metric.formula.trim().length).toBeGreaterThan(0);
        expect(metric.source.trim().length).toBeGreaterThan(0);
        expect(metric.window.trim().length).toBeGreaterThan(0);
        expect(metric.limitations.length).toBeGreaterThan(0);
        expect(metric.coverage.formattedThresholds.trim().length).toBeGreaterThan(0);
        expect(metric.coverage.notes.trim().length).toBeGreaterThan(0);
        expect(metric.coverage.thresholds.minCoverageRatio).toBeGreaterThan(0);
        expect(metric.coverage.thresholds.minCoverageRatio).toBeLessThanOrEqual(1);
        expect(metric.coverage.thresholds.completeCoverageRatio).toBeGreaterThanOrEqual(
          metric.coverage.thresholds.minCoverageRatio
        );
        expect(metric.coverage.thresholds.minCoveredDays).toBeGreaterThan(0);
        expect(metric.coverage.thresholds.minSamples).toBeGreaterThan(0);
      }
    }
  });

  it('reuses product-copy units, vocabulary and insight quality thresholds', () => {
    const esUnits = getActivityIndexUnits('es');
    const enUnits = getActivityIndexUnits('en');

    expect(getMetricById('activity_index_total', 'es')?.unit).toBe(esUnits.total);
    expect(getMetricById('activity_index_total', 'en')?.unit).toBe(enUnits.total);
    expect(getMetricById('activity_index_per_day', 'es')?.unit).toBe(esUnits.perDay);
    expect(getMetricById('activity_index_per_month', 'en')?.unit).toBe(enUnits.perMonth);
    expect(getMetricById('activity_index_total', 'es')?.limitations).toContain(esUnits.tooltip);
    expect(getMetricById('activity_index_total', 'en')?.limitations).toContain(enUnits.tooltip);

    const thresholds = getMetricCoverageThresholds('activity_index_total');
    expect(thresholds.minCoverageRatio).toBe(DEFAULT_INSIGHT_QUALITY.minCoverageRatio);
    expect(thresholds.minCoveredDays).toBe(DEFAULT_INSIGHT_QUALITY.minCoveredDays);
    expect(thresholds.minSamples).toBe(DEFAULT_INSIGHT_QUALITY.minSamples);
    expect(thresholds.minActiveDays).toBe(DEFAULT_INSIGHT_QUALITY.minActiveDays);
    expect(thresholds.minActiveStations).toBe(DEFAULT_INSIGHT_QUALITY.minActiveStations);

    const vocabulary = getMetricVocabulary('en');
    expect(vocabulary.terms).toEqual(getProductTerms('en'));
    expect(vocabulary.activityUnits).toEqual(enUnits);
  });

  it('serves English copy without leaking the Spanish metric title', () => {
    const es = getMetricById('activity_index_total', 'es');
    const en = getMetricById('activity_index_total', 'en');
    expect(es?.name).toBe('Índice de actividad');
    expect(en?.name).toBe('Activity index');
    expect(en?.formula).not.toBe(es?.formula);
    expect(en?.source).not.toBe(es?.source);
    expect(en?.window).not.toBe(es?.window);
    expect(en?.limitations.every((item) => item.length > 0)).toBe(true);
  });

  it('rejects unknown metric ids through the safe accessors', () => {
    expect(getMetricById('unknown' as never)).toBeNull();
    expect(() => evaluateMetricCoverage('unknown' as never, baseInput)).toThrow(
      /Unknown metric/
    );
  });
});

describe('coverage states and configurable thresholds', () => {
  it('maps data-state semantics to the explicit coverage states', () => {
    expect(mapDataStateToCoverageState('ok')).toBe('complete');
    expect(mapDataStateToCoverageState('partial')).toBe('partial');
    expect(mapDataStateToCoverageState('insufficient')).toBe('insufficient');
    expect(mapDataStateToCoverageState('provisional')).toBe('provisional');
    expect(mapDataStateToCoverageState('stale')).toBe('provisional');
    expect(mapDataStateToCoverageState('loading')).toBe('provisional');
    expect(mapDataStateToCoverageState('empty')).toBe('no_data');
    expect(mapDataStateToCoverageState('no_coverage')).toBe('no_data');
    expect(mapDataStateToCoverageState('error')).toBe('no_data');

    expect(mapCoverageStateToDataState('complete')).toBe('ok');
    expect(mapCoverageStateToDataState('partial')).toBe('partial');
    expect(mapCoverageStateToDataState('insufficient')).toBe('insufficient');
    expect(mapCoverageStateToDataState('provisional')).toBe('provisional');
    expect(mapCoverageStateToDataState('no_data')).toBe('no_coverage');
  });

  it('maps full coverage evaluations to data states, including insufficient and provisional', () => {
    const insufficient = evaluateMetricCoverage('activity_index_total', {
      ...baseInput,
      coveredDays: 5,
      sampleCount: 10,
    });
    expect(coverageEvaluationToDataState(insufficient)).toBe('insufficient');
    expect(
      evaluateMetricDataState('activity_index_total', {
        ...baseInput,
        coveredDays: 5,
        sampleCount: 10,
      }).state
    ).toBe('insufficient');

    const provisional = evaluateMetricCoverage('current_bikes', {
      expectedDays: 1,
      coveredDays: 1,
      sampleCount: 1,
      activeDays: 1,
      activeStations: 1,
      latestSampleAgeMinutes: 30,
      isClosed: true,
    });
    expect(coverageEvaluationToDataState(provisional)).toBe('provisional');
    expect(
      evaluateMetricDataState('current_bikes', {
        expectedDays: 1,
        coveredDays: 1,
        sampleCount: 1,
        activeDays: 1,
        activeStations: 1,
        latestSampleAgeMinutes: 30,
        isClosed: true,
      }).state
    ).toBe('provisional');

    const noData = evaluateMetricCoverage('activity_index_total', {
      expectedDays: 30,
      coveredDays: 0,
      sampleCount: 0,
    });
    expect(coverageEvaluationToDataState(noData)).toBe('no_coverage');
    expect(
      coverageEvaluationToDataState(evaluateCoverage({ error: new Error('boom') }))
    ).toBe('error');
  });

  it('exposes the five visible states in Spanish and English', () => {
    expect(getCoverageStateLegend('es').map((state) => state.label)).toEqual([
      'completo',
      'parcial',
      'insuficiente',
      'provisional',
      'sin datos',
    ]);
    expect(getCoverageStateLegend('en').map((state) => state.label)).toEqual([
      'complete',
      'partial',
      'insufficient',
      'provisional',
      'no data',
    ]);
  });

  it('distinguishes no data, insufficient, partial, provisional and complete', () => {
    const noData = evaluateCoverage({
      expectedDays: 30,
      coveredDays: 0,
      sampleCount: 0,
      isClosed: true,
    });
    expect(noData.state).toBe('no_data');
    expect(noData.label).toBe('sin datos');
    expect(noData.meetsMinimum).toBe(false);
    expect(noData.publishable).toBe(false);
    expect(noData.reasons).toEqual(
      expect.arrayContaining(['no_covered_days', 'no_samples'])
    );

    const insufficient = evaluateCoverage({
      expectedDays: 30,
      coveredDays: 5,
      sampleCount: 10,
      isClosed: true,
    });
    expect(insufficient.state).toBe('insufficient');
    expect(insufficient.label).toBe('insuficiente');
    expect(insufficient.publishable).toBe(false);
    expect(insufficient.reasons).toEqual(
      expect.arrayContaining([
        'insufficient_coverage',
        'insufficient_days',
        'insufficient_samples',
      ])
    );

    const partial = evaluateCoverage({
      ...baseInput,
      coveredDays: 25,
    });
    expect(partial.state).toBe('partial');
    expect(partial.meetsMinimum).toBe(true);
    expect(partial.publishable).toBe(true);
    expect(partial.reasons).toContain('partial_coverage');

    const provisional = evaluateCoverage({
      ...baseInput,
      expectedDays: 10,
      coveredDays: 10,
      isClosed: false,
    });
    expect(provisional.state).toBe('provisional');
    expect(provisional.meetsMinimum).toBe(true);
    expect(provisional.publishable).toBe(false);
    expect(provisional.reasons).toContain('period_open');

    const complete = evaluateCoverage(baseInput);
    expect(complete.state).toBe('complete');
    expect(complete.coverageRatio).toBe(1);
    expect(complete.publishable).toBe(true);
  });

  it('uses legacy data-state inputs without changing its contract', () => {
    expect(
      evaluateCoverage({ dataState: 'ok', ...baseInput }).state
    ).toBe('complete');
    expect(
      evaluateCoverage({ dataState: 'stale', ...baseInput }).state
    ).toBe('provisional');
    expect(
      evaluateCoverage({ dataState: 'loading', ...baseInput }).state
    ).toBe('provisional');
    expect(
      evaluateCoverage({ dataState: 'no_coverage' }).state
    ).toBe('no_data');
    expect(
      evaluateCoverage({ error: new Error('boom'), ...baseInput }).state
    ).toBe('no_data');
  });

  it('marks stale live snapshots as provisional and adapts freshness to observed cadence', () => {
    const snapshotInput = {
      expectedDays: 1,
      coveredDays: 1,
      sampleCount: 1,
      activeDays: 1,
      activeStations: 1,
      isClosed: true,
      latestSampleAgeMinutes: 30,
    };

    const stale = evaluateMetricCoverage('current_bikes', snapshotInput);
    expect(stale.state).toBe('provisional');
    expect(stale.reasons).toContain('stale_data');

    const freshWithDefault = evaluateMetricCoverage('current_bikes', {
      ...snapshotInput,
      latestSampleAgeMinutes: 5,
    });
    expect(freshWithDefault.state).toBe('complete');

    // Cadencia real de 20 min: el umbral de frescura pasa a 60 min.
    const slowerCadence = evaluateMetricCoverage(
      'current_bikes',
      snapshotInput,
      { cadence: { observedIntervalMinutes: 20 } }
    );
    expect(slowerCadence.thresholds.staleAfterMinutes).toBe(60);
    expect(slowerCadence.state).toBe('complete');

    // 48 sondeos/día = intervalo de 30 min -> umbral 90 min.
    const pollsCadence = resolveCoverageThresholds(
      { staleAfterMinutes: undefined },
      { pollsLast24Hours: 48 }
    );
    expect(pollsCadence.staleAfterMinutes).toBe(90);
  });

  it('scales the minimum samples with observed frequency and rejects insufficient coverage', () => {
    expect(DEFAULT_COVERAGE_THRESHOLDS.minSampleCoverageRatio).toBe(0.5);

    const evaluation = evaluateCoverage(
      {
        expectedDays: 10,
        coveredDays: 10,
        sampleCount: 200,
        activeDays: 10,
        activeStations: 5,
        isClosed: true,
      },
      { cadence: { expectedSamplesPerDay: 100 } }
    );

    expect(evaluation.expectedSamples).toBe(1000);
    expect(evaluation.effectiveMinSamples).toBe(500);
    expect(evaluation.sampleCoverageRatio).toBeCloseTo(0.2);
    expect(evaluation.state).toBe('insufficient');
    expect(evaluation.reasons).toContain('insufficient_samples');
  });

  it('applies event comparison gates for station-hour coverage and baseline days', () => {
    const eventInput = {
      expectedDays: 1,
      coveredDays: 1,
      sampleCount: 100,
      activeDays: 1,
      activeStations: 5,
      isClosed: true,
      stationCoverageRatio: 0.95,
      baselineDaysPerEventDay: 4,
    };

    expect(evaluateMetricCoverage('event_activity_comparison', eventInput).state).toBe(
      'complete'
    );

    const weakStations = evaluateMetricCoverage('event_activity_comparison', {
      ...eventInput,
      stationCoverageRatio: 0.8,
    });
    expect(weakStations.state).toBe('insufficient');
    expect(weakStations.reasons).toContain('insufficient_station_coverage');

    const weakBaseline = evaluateMetricCoverage('event_activity_comparison', {
      ...eventInput,
      baselineDaysPerEventDay: 3,
    });
    expect(weakBaseline.state).toBe('insufficient');
    expect(weakBaseline.reasons).toContain('insufficient_baseline_days');
  });

  it('formats thresholds explicitly in both languages', () => {
    const thresholds = resolveCoverageThresholds(undefined);
    const es = formatCoverageThresholds(thresholds, 'es');
    const en = formatCoverageThresholds(thresholds, 'en');
    expect(es).toContain('70%');
    expect(es).toContain('7 días con muestras');
    expect(es).toContain('20 muestras');
    expect(en).toContain('70%');
    expect(en).toContain('7 days with samples');
    expect(en).toContain('20 samples');
  });
});
