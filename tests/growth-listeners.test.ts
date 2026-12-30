import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  collectionStartMock,
  collectionStopMock,
  analyticsStartMock,
  analyticsStopMock,
  reportSealStartMock,
  reportSealStopMock,
  prewarmStartMock,
  prewarmStopMock,
  insightsStartMock,
  insightsStopMock,
  loggerInfoMock,
  acquireLockMock,
  lockReleaseMock,
  syncDailySystemStatsMock,
} = vi.hoisted(() => ({
  collectionStartMock: vi.fn(),
  collectionStopMock: vi.fn(),
  analyticsStartMock: vi.fn(),
  analyticsStopMock: vi.fn(),
  reportSealStartMock: vi.fn(),
  reportSealStopMock: vi.fn(),
  prewarmStartMock: vi.fn(),
  prewarmStopMock: vi.fn(),
  insightsStartMock: vi.fn(),
  insightsStopMock: vi.fn(),
  loggerInfoMock: vi.fn(),
  acquireLockMock: vi.fn(),
  lockReleaseMock: vi.fn(),
  syncDailySystemStatsMock: vi.fn(),
}));

vi.mock('@/instrument.server', () => ({}));

vi.mock('@/jobs/bizi-collection', () => ({
  startCollectionJob: collectionStartMock,
  stopCollectionJob: collectionStopMock,
}));

vi.mock('@/jobs/analytics-aggregation', () => ({
  startAnalyticsAggregationJob: analyticsStartMock,
  stopAnalyticsAggregationJob: analyticsStopMock,
}));

vi.mock('@/jobs/monthly-report-seal', () => ({
  startMonthlyReportSealJob: reportSealStartMock,
  stopMonthlyReportSealJob: reportSealStopMock,
}));

vi.mock('@/jobs/rebalancing-prewarm', () => ({
  startRebalancingPrewarmJob: prewarmStartMock,
  stopRebalancingPrewarmJob: prewarmStopMock,
}));

vi.mock('@/jobs/insights-generation', () => ({
  startInsightsGenerationJob: insightsStartMock,
  stopInsightsGenerationJob: insightsStopMock,
}));

vi.mock('@/analytics/job-lock', () => ({
  acquireJobLock: acquireLockMock,
}));

vi.mock('@/analytics/queries/daily-system', () => ({
  startOfUtcDay: () => new Date('2026-10-20T00:00:00.000Z'),
  syncDailySystemStats: syncDailySystemStatsMock,
}));

vi.mock('@/lib/logger', () => ({
  logger: {
    info: loggerInfoMock,
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

const PROCESS_SIGNALS = ['SIGINT', 'SIGTERM'] as const;
type ProcessSignal = (typeof PROCESS_SIGNALS)[number];
type ProcessListener = ReturnType<typeof process.listeners>[number];
type SignalListenerSnapshot = Map<ProcessSignal, Set<ProcessListener>>;

function snapshotSignalListeners(): SignalListenerSnapshot {
  return new Map(
    PROCESS_SIGNALS.map((signal) => [signal, new Set(process.listeners(signal))])
  );
}

function addedSignalListeners(
  snapshot: SignalListenerSnapshot,
  signal: ProcessSignal
): ProcessListener[] {
  const baseline = snapshot.get(signal) ?? new Set<ProcessListener>();
  return process.listeners(signal).filter((listener) => !baseline.has(listener));
}

function removeSignalListenersAddedAfter(snapshot: SignalListenerSnapshot): void {
  for (const signal of PROCESS_SIGNALS) {
    const baseline = snapshot.get(signal);
    if (!baseline) continue;
    for (const listener of process.listeners(signal)) {
      if (!baseline.has(listener)) {
        process.removeListener(signal, listener);
      }
    }
  }
}

describe('process signal listeners', () => {
  let signalListenersBeforeImport: SignalListenerSnapshot | null = null;

  function captureSignalListeners(): void {
    signalListenersBeforeImport = snapshotSignalListeners();
  }

  function restoreSignalListeners(): void {
    if (!signalListenersBeforeImport) return;
    removeSignalListenersAddedAfter(signalListenersBeforeImport);
    signalListenersBeforeImport = null;
  }

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    collectionStartMock.mockReset();
    collectionStopMock.mockReset();
    analyticsStartMock.mockReset();
    analyticsStopMock.mockReset();
    reportSealStartMock.mockReset();
    reportSealStopMock.mockReset();
    prewarmStartMock.mockReset();
    prewarmStopMock.mockReset();
    insightsStartMock.mockReset();
    insightsStopMock.mockReset();
    loggerInfoMock.mockReset();
    acquireLockMock.mockReset();
    lockReleaseMock.mockReset();
    syncDailySystemStatsMock.mockReset();

    acquireLockMock.mockResolvedValue({ release: lockReleaseMock });
    syncDailySystemStatsMock.mockResolvedValue({ seeded: true, days: 0 });
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(
      () => ({ unref: () => {} }) as ReturnType<typeof setTimeout>
    );
    vi.spyOn(globalThis, 'clearTimeout').mockImplementation(() => {});
    vi.stubEnv('ENABLE_INTERNAL_JOBS', '1');
    vi.stubEnv('NODE_ENV', 'production');
  });

  afterEach(() => {
    restoreSignalListeners();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  for (const signal of PROCESS_SIGNALS) {
    it(`${signal} runs shutdownJobs once and exits cleanly`, async () => {
      captureSignalListeners();
      const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);

      await import('@/jobs/standalone');

      const listeners = addedSignalListeners(signalListenersBeforeImport!, signal);
      expect(listeners).toHaveLength(1);

      listeners[0](signal);

      expect(collectionStopMock).toHaveBeenCalledTimes(1);
      expect(analyticsStopMock).toHaveBeenCalledTimes(1);
      expect(prewarmStopMock).toHaveBeenCalledTimes(1);
      expect(reportSealStopMock).toHaveBeenCalledTimes(1);
      expect(insightsStopMock).toHaveBeenCalledTimes(1);
      expect(exitSpy).toHaveBeenCalledTimes(1);
      expect(exitSpy).toHaveBeenCalledWith(0);
    });
  }

  it('removes only listeners added by each import and preserves existing listeners', async () => {
    const preserved = vi.fn();
    process.on('SIGINT', preserved);

    try {
      const baselineCount = process.listenerCount('SIGINT');

      for (let attempt = 0; attempt < 12; attempt += 1) {
        vi.resetModules();
        captureSignalListeners();

        await import('@/jobs/standalone');
        expect(process.listenerCount('SIGINT')).toBe(baselineCount + 1);

        restoreSignalListeners();
        expect(process.listenerCount('SIGINT')).toBe(baselineCount);
        expect(process.listeners('SIGINT')).toContain(preserved);
      }
    } finally {
      process.removeListener('SIGINT', preserved);
    }
  });
});
