import { beforeEach, describe, expect, it, vi } from 'vitest';

const { acquireJobLockMock, regenerateMock, captureExceptionMock, loggerMock } = vi.hoisted(() => ({
  acquireJobLockMock: vi.fn(),
  regenerateMock: vi.fn(),
  captureExceptionMock: vi.fn(),
  loggerMock: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/analytics/job-lock', () => ({
  acquireJobLock: acquireJobLockMock,
}));

vi.mock('@/lib/insights/catalog', () => ({
  regenerateInsightsCatalog: regenerateMock,
}));

vi.mock('@/lib/sentry-reporting', () => ({
  captureExceptionWithContext: captureExceptionMock,
  captureWarningWithContext: vi.fn(),
}));

vi.mock('@sentry/tanstackstart-react', () => ({
  withMonitor: <T>(_monitor: string, callback: () => T): T => callback(),
  startSpan: <T>(_options: unknown, callback: () => T): T => callback(),
}));

vi.mock('@/lib/logger', () => ({
  logger: loggerMock,
}));

import { runInsightsGeneration } from '@/jobs/insights-generation';

describe('insights generation job', () => {
  const releaseMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    acquireJobLockMock.mockReset();
    regenerateMock.mockReset();
    captureExceptionMock.mockReset();
    loggerMock.info.mockReset();
    loggerMock.warn.mockReset();
    loggerMock.error.mockReset();
    releaseMock.mockClear();
    acquireJobLockMock.mockResolvedValue({ release: releaseMock });
    regenerateMock.mockResolvedValue({
      targetMonthKey: '2026-03',
      degraded: false,
      dataVersion: 'abc123',
      stats: { total: 4, indexable: 3, byType: {} },
    });
  });

  it('regenerates the latest closed month under lock and releases it', async () => {
    await runInsightsGeneration();
    expect(acquireJobLockMock).toHaveBeenCalledWith('insights-generation', expect.any(Number));
    expect(regenerateMock).toHaveBeenCalledWith({
      monthKey: expect.stringMatching(/^\d{4}-\d{2}$/u),
      nowIso: expect.any(String),
    });
    expect(releaseMock).toHaveBeenCalledTimes(1);
    expect(loggerMock.info).toHaveBeenCalledWith(
      'insights.generation_completed',
      expect.objectContaining({ insights: 4, indexable: 3 })
    );
  });

  it('skips when another process holds the lock', async () => {
    acquireJobLockMock.mockResolvedValue(null);
    await runInsightsGeneration();
    expect(regenerateMock).not.toHaveBeenCalled();
    expect(releaseMock).not.toHaveBeenCalled();
  });

  it('skips a freshly closed month until the seal grace period passes', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-04-01T01:00:00.000Z'));
      await runInsightsGeneration();
      expect(regenerateMock).not.toHaveBeenCalled();
      expect(loggerMock.info).toHaveBeenCalledWith(
        'insights.generation_not_sealable',
        { monthKey: '2026-03' }
      );
      expect(releaseMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('logs degradation and still releases the lock', async () => {
    regenerateMock.mockResolvedValue({
      targetMonthKey: '2026-03',
      degraded: true,
      dataVersion: 'abc',
      stats: { total: 0, indexable: 0, byType: {} },
    });
    await runInsightsGeneration();
    expect(loggerMock.warn).toHaveBeenCalledWith(
      'insights.generation_degraded',
      expect.objectContaining({ monthKey: expect.stringMatching(/^\d{4}-\d{2}$/u) })
    );
    expect(releaseMock).toHaveBeenCalledTimes(1);
  });

  it('reports errors and releases the lock when regeneration throws', async () => {
    regenerateMock.mockRejectedValue(new Error('db down'));
    await runInsightsGeneration();
    expect(captureExceptionMock).toHaveBeenCalledTimes(1);
    expect(loggerMock.error).toHaveBeenCalledWith('insights.run_failed', { error: expect.any(Error) });
    expect(releaseMock).toHaveBeenCalledTimes(1);
  });
});
