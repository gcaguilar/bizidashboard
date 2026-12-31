import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const buildMonthlyReportMock = vi.hoisted(() => vi.fn());
const loadPressCalendarMock = vi.hoisted(() => vi.fn());
const fetchCachedMonthlyDemandCurveMock = vi.hoisted(() => vi.fn());
const fetchCachedDailyDemandCurveMock = vi.hoisted(() => vi.fn());
const fetchAvailableDataMonthsMock = vi.hoisted(() => vi.fn());
const fetchHistoryMetadataMock = vi.hoisted(() => vi.fn());
const fetchSharedDatasetSnapshotMock = vi.hoisted(() => vi.fn());
const fetchStatusMock = vi.hoisted(() => vi.fn());

vi.mock('@tanstack/react-start', () => {
  const createServerFn = () => {
    let validator: (input: unknown) => unknown = (input) => input;
    const builder = {
      validator: (next: (input: unknown) => unknown) => {
        validator = next;
        return builder;
      },
      handler: (fn: (context: { data: unknown }) => unknown) => async (options?: {
        data?: unknown;
      }) => fn({ data: validator(options?.data) }),
    };
    return builder;
  };
  return { createServerFn };
});

vi.mock('@/lib/monthly-report', () => ({
  buildMonthlyReport: buildMonthlyReportMock,
}));
vi.mock('@/lib/press-calendar.server', () => ({
  loadPressCalendar: loadPressCalendarMock,
}));
vi.mock('@/lib/analytics-series', () => ({
  fetchCachedMonthlyDemandCurve: fetchCachedMonthlyDemandCurveMock,
  fetchCachedDailyDemandCurve: fetchCachedDailyDemandCurveMock,
}));
vi.mock('@/lib/api', () => ({
  fetchAvailableDataMonths: fetchAvailableDataMonthsMock,
  fetchHistoryMetadata: fetchHistoryMetadataMock,
  fetchSharedDatasetSnapshot: fetchSharedDatasetSnapshotMock,
  fetchStatus: fetchStatusMock,
}));
vi.mock('@/services/shared-data', () => ({
  buildFallbackDatasetSnapshot: () => ({
    dataState: 'ok',
    coverage: { totalDays: 1 },
    lastUpdated: { lastSampleAt: '2026-12-01T00:00:00.000Z' },
  }),
}));

import { buildMonthlyReportFixture } from '@tests/helpers/monthly-report-fixture';

function setSystemTime(value: string) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(value));
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchCachedMonthlyDemandCurveMock.mockResolvedValue([
    { monthKey: '2026-10', demandScore: 3000, avgOccupancy: 0.5, activeStations: 10, sampleCount: 100 },
    { monthKey: '2026-11', demandScore: 3100, avgOccupancy: 0.5, activeStations: 10, sampleCount: 100 },
    { monthKey: '2026-12', demandScore: 800, avgOccupancy: 0.4, activeStations: 10, sampleCount: 40 },
  ]);
  fetchCachedDailyDemandCurveMock.mockResolvedValue([
    { day: '2026-12-01', demandScore: 50, sampleCount: 10 },
  ]);
  fetchAvailableDataMonthsMock.mockResolvedValue({
    months: ['2026-12', '2026-11', '2026-10'],
    generatedAt: '2026-12-31T12:00:00.000Z',
  });
  fetchHistoryMetadataMock.mockResolvedValue(null);
  fetchStatusMock.mockResolvedValue(null);
  fetchSharedDatasetSnapshotMock.mockResolvedValue({
    dataState: 'ok',
    coverage: { totalDays: 30 },
    lastUpdated: { lastSampleAt: '2026-12-01T00:00:00.000Z' },
  });
  loadPressCalendarMock.mockResolvedValue({ events: [], unavailable: [] });
  buildMonthlyReportMock.mockResolvedValue(
    buildMonthlyReportFixture({
      monthKey: '2026-11',
      monthlyConclusions: ['Uno', 'Dos', 'Tres', 'Cuatro'],
      trends: {
        monthly: [
          { monthKey: '2026-10', demandScore: 3000, avgOccupancy: 0.5, activeStations: 10, sampleCount: 100 },
          { monthKey: '2026-11', demandScore: 3100, avgOccupancy: 0.5, activeStations: 10, sampleCount: 100 },
        ],
        daily: [{ day: '2026-11-01', demandScore: 100, avgOccupancy: 0.5, sampleCount: 10 }],
        hourly: [],
      },
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

describe('report loaders performance contracts', () => {
  it('derives adjacent months without an extra analytics fetch in the month loader', async () => {
    setSystemTime('2026-12-31T12:00:00.000Z');
    const { getReportMonthPageData } = await import('@/server-functions/informes-month');

    const data = await getReportMonthPageData({ data: '2026-11' });

    expect(fetchCachedMonthlyDemandCurveMock).not.toHaveBeenCalled();
    expect(data.adjacentMonths).toEqual({ previous: '2026-10', next: '2026-12' });
    expect(data.report.monthKey).toBe('2026-11');
  });

  it('returns only compact conclusions and coverage for the archive index payload', async () => {
    setSystemTime('2026-12-31T12:00:00.000Z');
    const { getReportsIndexPageData } = await import('@/server-functions/informes');

    const data = await getReportsIndexPageData({ data: { locale: 'es' } });

    expect(buildMonthlyReportMock).toHaveBeenCalledTimes(1);
    expect(data.latestClosedMonth).toBe('2026-11');
    expect(data.latestClosedConclusions).toEqual(['Uno', 'Dos', 'Tres']);
    expect(data.latestClosedCoverage).toBeTruthy();
    expect('latestClosedReport' in data).toBe(false);
    expect('provisionalReport' in data).toBe(false);
    expect(data.provisionalMonth).toBe('2026-12');
    expect(data.provisionalCoverage).toBeTruthy();
  });
});
