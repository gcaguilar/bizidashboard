import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DailyHistoryRow } from '@/lib/history-read-model';

const {
  getHistorySeriesMock,
  withCacheMock,
  captureExceptionMock,
  loggerWarnMock,
} = vi.hoisted(() => ({
  getHistorySeriesMock: vi.fn(),
  withCacheMock: vi.fn(),
  captureExceptionMock: vi.fn(),
  loggerWarnMock: vi.fn(),
}));

vi.mock('@/lib/history-read-model', () => ({
  getHistorySeries: getHistorySeriesMock,
}));

vi.mock('@/lib/cache/cache', () => ({
  withCache: withCacheMock,
}));

vi.mock('@/lib/sentry-reporting', () => ({
  captureExceptionWithContext: captureExceptionMock,
}));

vi.mock('@/lib/logger', () => ({
  logger: { warn: loggerWarnMock, info: vi.fn() },
}));

import {
  ACTIVITY_TREND_CACHE_TTL_SECONDS,
  loadActivityTrendData,
} from '@/lib/activity-trend-service.server';

const NOW = new Date('2026-12-31T12:00:00.000Z');

const ROWS: DailyHistoryRow[] = [
  { day: '2026-12-29', demandScore: 30, avgOccupancy: 0.5, balanceIndex: 1, sampleCount: 100 },
  { day: '2026-12-30', demandScore: 40, avgOccupancy: 0.5, balanceIndex: 1, sampleCount: 100 },
  { day: '2026-12-31', demandScore: 20, avgOccupancy: 0.5, balanceIndex: 1, sampleCount: 50 },
];

describe('loadActivityTrendData', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getHistorySeriesMock.mockResolvedValue(ROWS);
    withCacheMock.mockImplementation(
      async (_key: string, _ttl: number, fetcher: () => Promise<unknown>) => fetcher(),
    );
  });

  it('reuses the cached daily history aggregate and caches the home payload by day', async () => {
    const result = await loadActivityTrendData(NOW);

    expect(getHistorySeriesMock).toHaveBeenCalledWith({ days: 365 });
    expect(withCacheMock).toHaveBeenCalledTimes(1);
    const [key, ttl, loader, valid] = withCacheMock.mock.calls[0] as [
      string,
      number,
      () => Promise<unknown>,
      (value: unknown) => boolean,
    ];
    expect(key).toBe('home:activity-trend:v1:2026-12-31');
    expect(ttl).toBe(ACTIVITY_TREND_CACHE_TTL_SECONDS);
    expect(loader).toEqual(expect.any(Function));
    expect(valid(result)).toBe(true);
    expect(valid({ ...result, today: '2026-12-30' })).toBe(false);

    expect(result.status).toBe('ok');
    expect(result.firstDay).toBe('2026-12-29');
    expect(result.days.find((day) => day.day === '2026-12-31')?.incomplete).toBe(true);
  });

  it('returns an empty payload when the aggregate series has no rows', async () => {
    getHistorySeriesMock.mockResolvedValue([]);

    const result = await loadActivityTrendData(NOW);

    expect(result.status).toBe('empty');
    expect(result.days).toEqual([]);
  });

  it('isolates source failures into an error payload and reports them', async () => {
    const error = new Error('database unavailable');
    getHistorySeriesMock.mockRejectedValue(error);

    const result = await loadActivityTrendData(NOW);

    expect(result.status).toBe('error');
    expect(result.today).toBe('2026-12-31');
    expect(result.days).toEqual([]);
    expect(captureExceptionMock).toHaveBeenCalledWith(error, {
      area: 'home.activity_trend',
      operation: 'loadActivityTrendData',
    });
    expect(loggerWarnMock).toHaveBeenCalledWith('home.activity_trend_unavailable', { error });
  });
});
