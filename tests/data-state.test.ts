import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DATA_STATE_THRESHOLDS,
  combineDataStates,
  getDataStateMeta,
  resolveCoverageDataState,
  resolveDataState,
  resolveDatasetDataState,
  resolveHistoryDataState,
  resolveStatusDataState,
} from '@/lib/data-state';

describe('data-state helpers', () => {
  it('prioritizes loading, error, coverage, and content in resolveDataState', () => {
    expect(resolveDataState({ isLoading: true })).toBe('loading');
    expect(resolveDataState({ error: new Error('boom') })).toBe('error');
    expect(resolveDataState({ hasCoverage: false, hasData: false })).toBe('no_coverage');
    expect(resolveDataState({ hasCoverage: true, hasData: false })).toBe('empty');
    expect(resolveDataState({ hasCoverage: true, hasData: true, isInsufficient: true })).toBe(
      'insufficient'
    );
    expect(resolveDataState({ hasCoverage: true, hasData: true, isStale: true })).toBe('stale');
    expect(resolveDataState({ hasCoverage: true, hasData: true, isProvisional: true })).toBe(
      'provisional'
    );
    expect(resolveDataState({ hasCoverage: true, hasData: true, isPartial: true })).toBe('partial');
    expect(resolveDataState({ hasCoverage: true, hasData: true })).toBe('ok');
  });

  it('combines multiple states with the highest-severity outcome', () => {
    expect(combineDataStates(['ok', 'partial'])).toBe('partial');
    expect(combineDataStates(['ok', 'stale'])).toBe('stale');
    expect(combineDataStates(['ok', 'provisional'])).toBe('provisional');
    expect(combineDataStates(['partial', 'insufficient'])).toBe('insufficient');
    expect(combineDataStates(['empty', 'ok'])).toBe('partial');
    expect(combineDataStates(['error', 'ok'])).toBe('error');
    expect(combineDataStates(['no_coverage', 'no_coverage'])).toBe('no_coverage');
  });

  it('marks healthy status as ok and incomplete history as partial', () => {
    expect(
      resolveStatusDataState({
        pipeline: {
          totalRowsCollected: 1440,
          healthStatus: 'healthy',
        },
        quality: {
          freshness: {
            isFresh: true,
            lastUpdated: '2026-03-09T10:30:00.000Z',
          },
          volume: {
            recentStationCount: 276,
            expectedRange: { min: 200, max: 500 },
          },
        },
      } as never)
    ).toBe('ok');

    expect(
      resolveHistoryDataState({
        count: 9,
        expectedDays: 30,
        coverage: {
          generatedAt: '2026-03-09T10:35:00.000Z',
          lastRecordedAt: '2026-03-09T10:30:00.000Z',
          totalDays: 9,
          totalSamples: 1440,
        },
      })
    ).toBe('partial');
  });
});

describe('coverage-derived data states', () => {
  it('uses the documented thresholds for insufficient, partial and complete', () => {
    expect(DEFAULT_DATA_STATE_THRESHOLDS.minCoverageRatio).toBe(0.7);
    expect(DEFAULT_DATA_STATE_THRESHOLDS.minCoveredDays).toBe(7);
    expect(DEFAULT_DATA_STATE_THRESHOLDS.minSamples).toBe(20);

    expect(resolveCoverageDataState({ expectedDays: 0 })).toBe('no_coverage');
    expect(resolveCoverageDataState({ expectedDays: 30, coveredDays: 0, sampleCount: 0 })).toBe(
      'empty'
    );
    expect(
      resolveCoverageDataState({ expectedDays: 30, coveredDays: 5, sampleCount: 100 })
    ).toBe('insufficient');
    expect(
      resolveCoverageDataState({ expectedDays: 30, coveredDays: 9, sampleCount: 100 })
    ).toBe('insufficient');
    expect(
      resolveCoverageDataState({ expectedDays: 30, coveredDays: 25, sampleCount: 100 })
    ).toBe('partial');
    expect(
      resolveCoverageDataState({ expectedDays: 30, coveredDays: 30, sampleCount: 100 })
    ).toBe('ok');
  });

  it('scales minimum samples with observed frequency and marks open periods provisional', () => {
    expect(
      resolveCoverageDataState({
        expectedDays: 10,
        coveredDays: 10,
        sampleCount: 200,
        expectedSamplesPerDay: 100,
      })
    ).toBe('insufficient');
    expect(
      resolveCoverageDataState({
        expectedDays: 10,
        coveredDays: 10,
        sampleCount: 500,
        expectedSamplesPerDay: 100,
      })
    ).toBe('ok');
    expect(
      resolveCoverageDataState({
        expectedDays: 10,
        coveredDays: 10,
        sampleCount: 500,
        expectedSamplesPerDay: 100,
        isClosed: false,
      })
    ).toBe('provisional');
    expect(
      resolveCoverageDataState({
        expectedDays: 1,
        coveredDays: 1,
        sampleCount: 1,
        latestSampleAgeMinutes: 15,
        thresholds: { minCoveredDays: 1, minSamples: 1 },
      })
    ).toBe('provisional');
  });

  it('propagates insufficient and provisional through history and dataset helpers', () => {
    expect(
      resolveHistoryDataState({
        count: 2,
        expectedDays: 30,
        coverage: {
          generatedAt: '2026-03-09T10:35:00.000Z',
          lastRecordedAt: '2026-03-09T10:30:00.000Z',
          totalDays: 2,
          totalSamples: 10,
        },
      })
    ).toBe('insufficient');

    expect(
      resolveHistoryDataState({
        count: 10,
        expectedDays: 10,
        isClosed: false,
        coverage: {
          generatedAt: '2026-03-09T10:35:00.000Z',
          lastRecordedAt: '2026-03-09T10:30:00.000Z',
          totalDays: 10,
          totalSamples: 1440,
        },
      })
    ).toBe('provisional');

    expect(
      resolveDatasetDataState({
        coverage: {
          generatedAt: '2026-03-09T10:35:00.000Z',
          lastRecordedAt: '2026-03-09T10:30:00.000Z',
          totalDays: 3,
          totalSamples: 30,
        },
      })
    ).toBe('insufficient');
  });

  it('exposes translated labels and descriptions for the new states', () => {
    expect(getDataStateMeta('insufficient', { subject: 'el histórico' })).toMatchObject({
      state: 'insufficient',
      label: 'Insuficiente',
      title: 'Cobertura insuficiente',
    });
    expect(getDataStateMeta('insufficient', { subject: 'el histórico' }).description).toContain(
      'el histórico'
    );
    expect(
      getDataStateMeta('provisional', { locale: 'en', subject: 'station history' })
    ).toMatchObject({
      state: 'provisional',
      label: 'Provisional',
      title: 'Provisional data',
    });
    expect(
      getDataStateMeta('provisional', { locale: 'en', subject: 'station history' }).description
    ).toContain('station history');
    expect(getDataStateMeta('ok').label).toBe('Completo');
    expect(getDataStateMeta('ok', { locale: 'en' }).label).toBe('Complete');
  });
});
