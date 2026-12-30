import { describe, expect, it } from 'vitest';
import {
  resolveStationBestTimeDataState,
  resolveStationDistrictDataState,
  resolveStationHistoryDataState,
} from '@/app/estadisticas/estaciones/_components/station-data-state';
import {
  resolveDestinationBestTimesDataState,
  resolveDestinationFreshnessState,
  resolveDestinationHistoryDataState,
} from '@/app/destinos/_components/destination-data-state';
import { resolveEventCoverageDataState } from '@/app/eventos/_components/event-data-state';
import { resolveInsightDataState } from '@/app/descubre/insight-data-state';
import type {
  DestinationBestTimes,
  DestinationHistorySummary,
} from '@/lib/destinations';
import type { CityEventAnalysis } from '@/lib/city-event-analysis';
import type { Insight } from '@/lib/insights/types';

function pattern(dayType: string, hour: number, sampleCount = 5) {
  return {
    stationId: '1',
    dayType,
    hour,
    bikesAvg: 5,
    anchorsAvg: 5,
    occupancyAvg: 0.5,
    sampleCount,
  };
}

function fullPatterns(dayTypes: string[] = ['WEEKDAY', 'WEEKEND'], sampleCount = 5) {
  return dayTypes.flatMap((dayType) =>
    Array.from({ length: 24 }, (_, hour) => pattern(dayType, hour, sampleCount))
  );
}

describe('station historical data states', () => {
  it('distinguishes empty, insufficient, partial and complete pattern coverage', () => {
    expect(resolveStationHistoryDataState([])).toBe('empty');
    expect(resolveStationBestTimeDataState([pattern('WEEKDAY', 7, 1)])).toBe(
      'insufficient'
    );

    const partial = resolveStationHistoryDataState(
      fullPatterns(['WEEKDAY']).slice(0, 20)
    );
    expect(partial).toBe('partial');
    expect(resolveStationHistoryDataState(fullPatterns())).toBe('ok');
  });

  it('marks district comparison empty, insufficient, partial or complete', () => {
    const full = { occupancy: 0.5, emptyShare: 0.1, fullShare: 0.1, movement: 100 };
    expect(
      resolveStationDistrictDataState(full, null, [full, full])
    ).toBe('empty');
    expect(
      resolveStationDistrictDataState(full, 'Centro', [])
    ).toBe('empty');
    expect(
      resolveStationDistrictDataState(full, 'Centro', [full])
    ).toBe('insufficient');
    expect(
      resolveStationDistrictDataState(full, 'Centro', [
        { ...full, movement: null, fullShare: null },
        { ...full, movement: null, fullShare: null },
      ])
    ).toBe('partial');
    expect(
      resolveStationDistrictDataState(full, 'Centro', [full, full])
    ).toBe('ok');
  });
});

describe('destination historical and freshness data states', () => {
  const history = (
    days: number,
    sampleCount = 1000
  ): DestinationHistorySummary => ({
    state: days > 0 && sampleCount > 0 ? 'ok' : 'empty',
    days,
    firstDay: days > 0 ? '2026-01-01' : null,
    lastDay: days > 0 ? '2026-03-31' : null,
    stationCount: days > 0 ? 1 : 0,
    totalDemand: days * 100,
    averageDailyDemand: days > 0 ? 100 : 0,
    averageOccupancy: days > 0 ? 0.5 : 0,
    sampleCount,
  });

  const bestTimes = (
    hours: number,
    sampleCount = 5,
    stationCount = 1
  ): DestinationBestTimes => ({
    state: hours > 0 ? 'ok' : 'empty',
    hours: Array.from({ length: hours }, (_, hour) => ({
      hour,
      avgBikes: 5,
      avgAnchors: 5,
      avgOccupancy: 0.5,
      emptyShare: 0,
      fullShare: 0,
      sampleCount,
      stationCount,
    })),
    bestForBikes: [],
    bestForAnchors: [],
  });

  it('maps stale destination freshness to provisional', () => {
    expect(resolveDestinationFreshnessState('stale')).toBe('provisional');
    expect(resolveDestinationFreshnessState('provisional')).toBe('provisional');
    expect(resolveDestinationFreshnessState('ok')).toBe('ok');
    expect(resolveDestinationFreshnessState('partial')).toBe('partial');
    expect(resolveDestinationFreshnessState(null)).toBe('empty');
  });

  it('maps 90-day history coverage to insufficient, partial and complete', () => {
    expect(resolveDestinationHistoryDataState(history(0, 0))).toBe('empty');
    expect(resolveDestinationHistoryDataState(history(3))).toBe('insufficient');
    expect(resolveDestinationHistoryDataState(history(45))).toBe('insufficient');
    expect(resolveDestinationHistoryDataState(history(90, 10))).toBe('insufficient');
    expect(resolveDestinationHistoryDataState(history(70))).toBe('partial');
    expect(resolveDestinationHistoryDataState(history(90))).toBe('ok');
  });

  it('maps hourly best-time coverage and partial station coverage', () => {
    expect(resolveDestinationBestTimesDataState(bestTimes(0), 0)).toBe(
      'no_coverage'
    );
    expect(resolveDestinationBestTimesDataState(bestTimes(0), 2)).toBe('empty');
    expect(resolveDestinationBestTimesDataState(bestTimes(10), 1)).toBe(
      'insufficient'
    );
    expect(resolveDestinationBestTimesDataState(bestTimes(20), 1)).toBe(
      'partial'
    );
    expect(resolveDestinationBestTimesDataState(bestTimes(24), 1)).toBe('ok');
    expect(resolveDestinationBestTimesDataState(bestTimes(24, 5, 1), 2)).toBe(
      'partial'
    );
  });
});

describe('event coverage data states', () => {
  const baseAnalysis = (
    overrides: Partial<CityEventAnalysis> = {}
  ): CityEventAnalysis =>
    ({
      kind: 'historical',
      eventDays: ['2026-10-10'],
      coverage: {
        eventDays: ['2026-10-10'],
        coveredEventDays: [],
        missingEventDays: ['2026-10-10'],
        baselineDays: [],
        baselineRequestedDays: 4,
        baselineExcludedDays: [],
        baselineIncompleteDays: [],
        posteriorBaselineDays: [],
        dstTransitionDates: [],
        dstTransitionKinds: [],
      },
      comparison: null,
      reason: 'missing_event_samples',
      ...overrides,
    }) as CityEventAnalysis;

  it('handles future, cancelled, ongoing and empty historical events', () => {
    expect(resolveEventCoverageDataState(baseAnalysis({ kind: 'future' }))).toBe(
      'no_coverage'
    );
    expect(
      resolveEventCoverageDataState(baseAnalysis({ kind: 'cancelled' }))
    ).toBe('no_coverage');
    expect(
      resolveEventCoverageDataState(baseAnalysis({ kind: 'ongoing' }))
    ).toBe('provisional');
    expect(
      resolveEventCoverageDataState(baseAnalysis({ eventDays: [] }))
    ).toBe('no_coverage');
    expect(resolveEventCoverageDataState(baseAnalysis())).toBe('empty');
  });

  it('marks missing coverage or baseline as insufficient and valid comparisons as ok', () => {
    const partialCoverage = baseAnalysis({
      coverage: {
        ...baseAnalysis().coverage,
        coveredEventDays: ['2026-10-10'],
      },
    });
    expect(resolveEventCoverageDataState(partialCoverage)).toBe('insufficient');

    const valid = baseAnalysis({
      coverage: {
        ...baseAnalysis().coverage,
        coveredEventDays: ['2026-10-10'],
        missingEventDays: [],
        baselineDays: ['2026-09-12', '2026-09-19', '2026-09-26', '2026-10-03'],
      },
      comparison: {
        eventSampleCount: 480,
      } as CityEventAnalysis['comparison'],
      reason: null,
    });
    expect(resolveEventCoverageDataState(valid)).toBe('ok');
  });
});

describe('insight coverage data states', () => {
  const insight = (overrides: Partial<Insight> = {}): Insight =>
    ({
      coverage: {
        coveredDays: 31,
        expectedDays: 31,
        sampleCount: 6200,
        isComplete: true,
        label: 'periodo completo',
      },
      indexable: true,
      ...overrides,
    }) as Insight;

  it('maps missing, insufficient, partial, provisional and complete findings', () => {
    expect(
      resolveInsightDataState(
        insight({
          coverage: {
            ...insight().coverage,
            expectedDays: 0,
          },
        })
      )
    ).toBe('no_coverage');
    expect(
      resolveInsightDataState(
        insight({
          coverage: {
            ...insight().coverage,
            coveredDays: 0,
            sampleCount: 0,
            isComplete: false,
          },
        })
      )
    ).toBe('empty');
    expect(
      resolveInsightDataState(
        insight({
          coverage: {
            ...insight().coverage,
            coveredDays: 5,
            sampleCount: 100,
            isComplete: false,
          },
        })
      )
    ).toBe('insufficient');
    expect(
      resolveInsightDataState(
        insight({
          coverage: {
            ...insight().coverage,
            coveredDays: 25,
            isComplete: false,
          },
        })
      )
    ).toBe('partial');
    expect(
      resolveInsightDataState(insight({ indexable: false }))
    ).toBe('provisional');
    expect(resolveInsightDataState(insight())).toBe('ok');
  });
});
