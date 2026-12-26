import { expect, it, vi } from 'vitest';
import { buildMonthlyReport, cachedSealedMonths, invalidateMonthlyReport } from '@/lib/monthly-report';
import type { MonthlyReportSources } from '@/lib/monthly-report-sources';
import { buildFallbackMonthlyReport } from '@/lib/shared-data-fallbacks';
import { readMonthlyReportSnapshot, writeMonthlyReportSnapshot } from '@/lib/monthly-report-snapshot';
import { isUncached } from '@/lib/cache/transient';
vi.mock('@/lib/monthly-report-snapshot', () => ({ readMonthlyReportSnapshot: vi.fn(), writeMonthlyReportSnapshot: vi.fn() }));
const { release, locks } = vi.hoisted(() => ({ release: vi.fn(), locks: new Set<string>() }));
vi.mock('@/analytics/job-lock', () => ({
  acquireJobLock: async (name: string) => {
    if (locks.has(name)) return null;
    locks.add(name);
    return { release: async () => { locks.delete(name); release(); } };
  },
}));

const { client, mGet } = vi.hoisted(() => ({ client: vi.fn(), mGet: vi.fn() }));
vi.mock('@/lib/cache/redis', () => ({ getRedisClient: client }));
vi.mock('@/lib/sentry-reporting', () => ({ captureExceptionWithContext: vi.fn(), captureWarningWithContext: vi.fn() }));

it('blocks invalidation until a pending Redis write has finished', async () => {
  const now = '2026-02-04T12:00:00Z';
  const report = buildFallbackMonthlyReport('2026-01', now);
  let started!: () => void;
  let finish!: () => void;
  const writing = new Promise<void>(resolve => { started = resolve; });
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const del = vi.fn();
  client.mockResolvedValue({ get: async () => null, set: () => { started(); return pending; }, del });
  vi.mocked(readMonthlyReportSnapshot).mockResolvedValueOnce(report);
  const read = buildMonthlyReport('2026-01', now);
  await writing;
  try {
    await expect(invalidateMonthlyReport('2026-01')).rejects.toThrow('being rebuilt');
    expect(del).not.toHaveBeenCalled();
  } finally {
    finish();
    await read;
  }
  expect(locks.size).toBe(0);
});

it.each(['2026-01', '2026-02'])('serves partial results without persisting %s', async month => {
  const set = vi.fn();
  client.mockResolvedValue({ get: async () => null, set });
  vi.mocked(writeMonthlyReportSnapshot).mockClear();
  const sources: MonthlyReportSources = {
    loadMonthlySeries: async () => [],
    loadDailyCurve: async () => [],
    loadHourlyProfile: async () => [],
    loadConclusions: async () => { throw new Error('offline'); },
    loadStationMetrics: async () => [],
    loadEpisodes: async () => ({}),
    loadHeatmap: async () => [{ hour: 5, dayOfWeek: 1, occupancyAvg: 0.6, sampleCount: 6 }],
    loadStations: async () => [],
    loadDistricts: async () => null,
  };
  const report = await buildMonthlyReport(month, '2026-02-04T12:00:00Z', sources);
  expect(report.heatmap[0].occupancyAvg).toBe(0.6);
  expect(isUncached(report)).toBe(true);
  expect(set).not.toHaveBeenCalled();
  expect(writeMonthlyReportSnapshot).not.toHaveBeenCalled();
});

it('checks namespaced sealed reports in bulk and isolates broken entries', async () => {
  const months = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07'];
  client.mockResolvedValue({ mGet });
  const valid = JSON.stringify(buildFallbackMonthlyReport(months[0], '2026-02-01T12:00:00Z'));
  mGet.mockResolvedValueOnce([valid, null, '{', 'null', 'false', '{}', valid]);
  expect(await cachedSealedMonths(months)).toEqual(new Set(['2026-01']));
  expect(mGet).toHaveBeenCalledWith(months.map(month =>
    `${process.env.CITY ?? 'default'}:reports:monthly:v2:sealed:${month}`));
  mGet.mockRejectedValueOnce(new Error('offline'));
  expect(await cachedSealedMonths(months)).toEqual(new Set());
  client.mockResolvedValueOnce(null);
  expect(await cachedSealedMonths(months)).toEqual(new Set());
});

it('serves the persisted copy during a competing rebuild without rewriting Redis', async () => {
  const now = '2026-02-04T12:00:00Z';
  const report = buildFallbackMonthlyReport('2026-01', now);
  const set = vi.fn();
  client.mockResolvedValue({ get: async () => null, set });
  vi.mocked(readMonthlyReportSnapshot).mockResolvedValueOnce(report);
  locks.add('monthly-report-write:2026-01');
  try {
    expect(await buildMonthlyReport('2026-01', now)).toEqual(report);
    expect(set).not.toHaveBeenCalled();
  } finally {
    locks.clear();
  }
});

it('replaces a truncated Redis report with a complete persisted report', async () => {
  const now = '2026-02-04T12:00:00Z';
  const report = buildFallbackMonthlyReport('2026-01', now);
  const get = vi.fn().mockResolvedValue(JSON.stringify({ monthKey: '2026-01', generatedAt: now, hasReport: true }));
  const set = vi.fn();
  release.mockClear();
  set.mockImplementation(() => expect(release).not.toHaveBeenCalled());
  client.mockResolvedValue({ get, set });
  vi.mocked(readMonthlyReportSnapshot).mockResolvedValueOnce(report);
  expect(await buildMonthlyReport('2026-01', now)).toEqual(report);
  expect(readMonthlyReportSnapshot).toHaveBeenCalledWith('2026-01');
  expect(JSON.parse(set.mock.calls[0][1])).toEqual(report);
  expect(release).toHaveBeenCalledOnce();
});

it('serves a valid legacy report without caching it if persistence fails', async () => {
  const now = '2026-02-04T12:00:00Z';
  const report = buildFallbackMonthlyReport('2026-01', now);
  const get = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(JSON.stringify(report));
  const set = vi.fn();
  client.mockResolvedValue({ get, set });
  vi.mocked(readMonthlyReportSnapshot).mockResolvedValueOnce(null);
  vi.mocked(writeMonthlyReportSnapshot).mockRejectedValueOnce(new Error('offline'));
  const result = await buildMonthlyReport('2026-01', now);
  expect(result).toEqual(report);
  expect(isUncached(result)).toBe(true);
  expect(set).not.toHaveBeenCalled();
});

it('bounds the number of reports loaded in one request', async () => {
  client.mockResolvedValue({ mGet });
  mGet.mockClear().mockImplementation(async (keys: string[]) => keys.map(() => null));
  await cachedSealedMonths(Array.from({ length: 10 }, (_, i) => `2025-${String(i + 1).padStart(2, '0')}`));
  expect(mGet.mock.calls.map(([keys]) => keys.length)).toEqual([8, 2]);
});
