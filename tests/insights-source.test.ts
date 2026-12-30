import { describe, expect, it, vi } from 'vitest';
import {
  getFeaturedInsight,
  getInsightsCatalog,
  getInsightBySlug,
  regenerateInsightsCatalog,
} from '@/lib/insights/catalog';
import { withInsightsConfig } from '@/lib/insights/config';
import {
  defaultInsightsMonthKey,
  loadInsightsDatasetFromSource,
  type InsightsSourceLoaders,
} from '@/lib/insights/source';
import type {
  InsightDailyRow,
  InsightStationMetric,
  InsightsDataset,
} from '@/lib/insights/types';
import { getMonthPeriod, normalizeDailyRows } from '@/lib/insights/rules/context';

vi.mock('@/lib/cache/redis', () => ({
  getRedisClient: async () => null,
}));

const NOW = '2026-04-05T12:00:00.000Z';
const TARGET = '2026-03';

function dayRows(monthKey: string, demand: number): InsightDailyRow[] {
  const count = new Date(Date.UTC(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)), 0)).getUTCDate();
  return Array.from({ length: count }, (_, index) => ({
    day: `${monthKey}-${String(index + 1).padStart(2, '0')}`,
    demandScore: demand,
    avgOccupancy: 0.5,
    sampleCount: 200,
  }));
}

function metric(stationId: string, demandScore: number, activeDays: number): InsightStationMetric {
  return {
    stationId,
    demandScore,
    avgOccupancy: 0.5,
    emptyHours: 0,
    fullHours: 0,
    totalHours: activeDays * 24,
    activeDays,
  };
}

function fakeDataset(): InsightsDataset {
  return {
    cityId: 'zaragoza',
    targetMonthKey: TARGET,
    stations: [{ id: 's1', name: 'Estación Uno', isActive: true }],
    dailySystem: [...dayRows('2026-02', 1000), ...dayRows(TARGET, 1200)],
    stationMetricsCurrent: [metric('s1', 4000, 31)],
    stationMetricsReference: [metric('s1', 3000, 28)],
  };
}

function workingSource(): InsightsSourceLoaders {
  return {
    loadStations: async () => [{ id: 's1', name: 'Estación Uno', isActive: true }],
    loadDailySystem: async () => dailyRowsForSource(),
    loadMonthDaily: async (monthKey) => dayRows(monthKey, monthKey === TARGET ? 1200 : 1000),
    loadDailyStations: async () => [],
    loadHourlyProfile: async () => [],
    loadHourlySignals: async () => [],
    loadStationMetrics: async (monthKey) => [
      metric('s1', monthKey === TARGET ? 4000 : 3000, monthKey === TARGET ? 31 : 28),
    ],
    loadEpisodes: async () => [],
    loadMonthlySeries: async () => [],
    loadServiceCalendar: async () => ({ holidays: [], events: [] }),
  };
}

function dailyRowsForSource(): InsightDailyRow[] {
  return [...dayRows('2026-02', 1000), ...dayRows(TARGET, 1200)];
}

describe('insights source adapter', () => {
  it('resolves the latest closed month by default', () => {
    expect(defaultInsightsMonthKey('2026-04-05T12:00:00.000Z')).toBe('2026-03');
    expect(defaultInsightsMonthKey('2026-01-10T12:00:00.000Z')).toBe('2025-12');
  });

  it('resolves the local calendar month around midnight and DST boundaries', () => {
    // 31/03/2026 22:30 UTC ya es 01/04/2026 00:30 CEST en Europe/Madrid.
    expect(defaultInsightsMonthKey('2026-03-31T22:30:00.000Z')).toBe('2026-03');
    // 31/10/2026 23:30 UTC ya es 01/11/2026 00:30 CET en Europe/Madrid.
    expect(defaultInsightsMonthKey('2026-10-31T23:30:00.000Z')).toBe('2026-10');
    expect(
      defaultInsightsMonthKey('2026-03-31T22:30:00.000Z', 'Atlantic/Canary')
    ).toBe('2026-02');
  });

  it('falls back to DailySystemStat when hourly monthly rows are empty', async () => {
    const source = workingSource();
    const dataset = await loadInsightsDatasetFromSource(
      {
        ...source,
        loadMonthDaily: async () => [],
        loadDailySystem: async () =>
          dailyRowsForSource().map((row) => ({
            ...row,
            balanceIndex: 0.6,
          })),
      },
      { monthKey: TARGET, nowIso: NOW, cityId: 'zaragoza' }
    );
    expect(dataset.monthDaily?.[TARGET]).toHaveLength(31);
    expect(dataset.monthDaily?.['2026-02']).toHaveLength(28);
    expect(dataset.monthDaily?.[TARGET]?.[0]?.balanceIndex).toBe(0.6);
    expect(dataset.degraded).toBeUndefined();
    const period = getMonthPeriod(dataset, TARGET, NOW);
    expect(period.coveredDays).toBe(31);
    expect(period.isComplete).toBe(true);
  });

  it('keeps balanceIndex when merging hourly and DailySystemStat rows', async () => {
    const source = workingSource();
    const dataset = await loadInsightsDatasetFromSource(
      {
        ...source,
        loadMonthDaily: async (monthKey) => dayRows(monthKey, 1200),
        loadDailySystem: async () =>
          dailyRowsForSource().map((row) => ({
            ...row,
            sampleCount: 100,
            balanceIndex: 0.42,
          })),
      },
      { monthKey: TARGET, nowIso: NOW, cityId: 'zaragoza' }
    );
    const rows = dataset.monthDaily?.[TARGET] ?? [];
    expect(rows).toHaveLength(31);
    expect(rows.every((row) => row.balanceIndex === 0.42)).toBe(true);
    expect(rows.every((row) => row.sampleCount === 200)).toBe(true);

    const merged = normalizeDailyRows([
      { day: '2026-03-01', demandScore: 1200, sampleCount: 200 },
      {
        day: '2026-03-01',
        demandScore: 900,
        balanceIndex: 0.42,
        sampleCount: 50,
      },
    ]);
    expect(merged).toEqual([
      {
        day: '2026-03-01',
        demandScore: 1200,
        avgOccupancy: undefined,
        balanceIndex: 0.42,
        sampleCount: 200,
      },
    ]);
  });

  it('loads all aggregates once per period and builds the dataset without N+1', async () => {
    const calls = { stations: 0, dailyStations: 0, metrics: 0, monthly: 0 };
    const source = workingSource();
    const wrapped: InsightsSourceLoaders = {
      ...source,
      loadStations: async () => {
        calls.stations += 1;
        return source.loadStations();
      },
      loadDailyStations: async (monthKeys) => {
        calls.dailyStations += 1;
        expect(monthKeys).toEqual(['2026-02', TARGET]);
        return source.loadDailyStations(monthKeys);
      },
      loadStationMetrics: async (monthKey) => {
        calls.metrics += 1;
        return source.loadStationMetrics(monthKey);
      },
      loadMonthlySeries: async () => {
        calls.monthly += 1;
        return source.loadMonthlySeries();
      },
    };
    const dataset = await loadInsightsDatasetFromSource(wrapped, {
      monthKey: TARGET,
      nowIso: NOW,
      cityId: 'zaragoza',
    });
    expect(dataset.cityId).toBe('zaragoza');
    expect(dataset.targetMonthKey).toBe(TARGET);
    expect(dataset.monthDaily?.[TARGET]).toHaveLength(31);
    expect(dataset.monthDaily?.['2026-02']).toHaveLength(28);
    expect(dataset.stationMetricsCurrent).toHaveLength(1);
    expect(dataset.stationMetricsReference).toHaveLength(1);
    expect(dataset.hourlyProfileReference).toBeNull();
    expect(dataset.serviceCalendar).toEqual({ holidays: [], events: [] });
    expect(dataset.degraded).toBeUndefined();
    expect(calls).toEqual({ stations: 1, dailyStations: 1, metrics: 2, monthly: 1 });
  });

  it('degrades a failed source to empty and marks the dataset as degraded', async () => {
    const source = workingSource();
    const partial = await loadInsightsDatasetFromSource(
      {
        ...source,
        loadStationMetrics: async () => {
          throw new Error('db down');
        },
      },
      { monthKey: TARGET, nowIso: NOW, cityId: 'zaragoza' }
    );
    expect(partial.degraded).toBe(true);
    expect(partial.stationMetricsCurrent).toEqual([]);
    expect(partial.stationMetricsReference).toBeNull();
    expect(partial.stations).toHaveLength(1);
    expect(partial.dailySystem.length).toBeGreaterThan(0);

    const failed = await loadInsightsDatasetFromSource(
      {
        loadStations: async () => {
          throw new Error('offline');
        },
        loadDailySystem: async () => {
          throw new Error('offline');
        },
        loadMonthDaily: async () => {
          throw new Error('offline');
        },
        loadDailyStations: async () => {
          throw new Error('offline');
        },
        loadHourlyProfile: async () => {
          throw new Error('offline');
        },
        loadHourlySignals: async () => {
          throw new Error('offline');
        },
        loadStationMetrics: async () => {
          throw new Error('offline');
        },
        loadEpisodes: async () => {
          throw new Error('offline');
        },
        loadMonthlySeries: async () => {
          throw new Error('offline');
        },
        loadServiceCalendar: async () => {
          throw new Error('offline');
        },
      },
      { monthKey: TARGET, nowIso: NOW, cityId: 'zaragoza' }
    );
    expect(failed.degraded).toBe(true);
    expect(failed.stations).toEqual([]);
    expect(failed.dailySystem).toEqual([]);
    expect(failed.stationMetricsCurrent).toEqual([]);
    expect(failed.monthlySeries).toEqual([]);
  });
});

describe('insights catalog cache and regeneration', () => {
  it('regenerates the catalog idempotently and serves it without Redis by recalculating', async () => {
    const loadDataset = vi.fn(async () => fakeDataset());
    const config = withInsightsConfig();
    const first = await regenerateInsightsCatalog({
      monthKey: TARGET,
      nowIso: NOW,
      cityId: 'zaragoza',
      config,
      loadDataset,
    });
    const second = await regenerateInsightsCatalog({
      monthKey: TARGET,
      nowIso: NOW,
      cityId: 'zaragoza',
      config,
      loadDataset,
    });
    expect(second).toEqual(first);
    expect(first.insights.length).toBeGreaterThan(0);
    expect(first.stats.total).toBe(first.insights.length);

    loadDataset.mockClear();
    const read1 = await getInsightsCatalog({
      monthKey: TARGET,
      nowIso: NOW,
      cityId: 'zaragoza',
      config,
      loadDataset,
    });
    const read2 = await getInsightsCatalog({
      monthKey: TARGET,
      nowIso: NOW,
      cityId: 'zaragoza',
      config,
      loadDataset,
    });
    expect(loadDataset).toHaveBeenCalledTimes(2);
    expect(read1.insights.map((item) => item.slug)).toEqual(
      read2.insights.map((item) => item.slug)
    );

    const lookup = await getInsightBySlug({
      monthKey: TARGET,
      slug: first.insights[0]!.slug,
      nowIso: NOW,
      cityId: 'zaragoza',
      config,
      loadDataset,
    });
    expect(lookup?.insight.id).toBe(first.insights[0]!.id);
    expect(
      await getInsightBySlug({
        monthKey: TARGET,
        slug: 'no-existe',
        nowIso: NOW,
        cityId: 'zaragoza',
        config,
        loadDataset,
      })
    ).toBeNull();
  });

  it('returns an empty degraded catalog for an invalid month', async () => {
    const loadDataset = vi.fn(async () => fakeDataset());
    const catalog = await getInsightsCatalog({
      monthKey: '2026-13',
      nowIso: NOW,
      cityId: 'zaragoza',
      loadDataset,
    });
    expect(catalog.degraded).toBe(true);
    expect(catalog.insights).toEqual([]);
    expect(loadDataset).not.toHaveBeenCalled();
  });

  it('does not publish insights from a degraded catalog through slug or featured lookups', async () => {
    const degraded = { ...fakeDataset(), degraded: true };
    const loadDataset = vi.fn(async () => degraded);
    const config = withInsightsConfig();
    const catalog = await getInsightsCatalog({
      monthKey: TARGET,
      nowIso: NOW,
      cityId: 'zaragoza',
      config,
      loadDataset,
    });
    expect(catalog.degraded).toBe(true);
    expect(catalog.insights.length).toBeGreaterThan(0);

    await expect(
      getInsightBySlug({
        monthKey: TARGET,
        slug: catalog.insights[0]!.slug,
        nowIso: NOW,
        cityId: 'zaragoza',
        config,
        loadDataset,
      })
    ).resolves.toBeNull();
    await expect(
      getFeaturedInsight({
        monthKey: TARGET,
        nowIso: NOW,
        cityId: 'zaragoza',
        config,
        loadDataset,
      })
    ).resolves.toBeNull();
  });

  it('never falls back to a non-indexable insight as featured', async () => {
    const dataset: InsightsDataset = {
      ...fakeDataset(),
      dailySystem: [...dayRows('2026-02', 1000), ...dayRows(TARGET, 1000)],
    };
    const config = withInsightsConfig({
      weights: { magnitude: 100, relevance: 0, quality: 0, novelty: 0, recency: 0 },
    });
    const catalog = await getInsightsCatalog({
      monthKey: TARGET,
      nowIso: NOW,
      cityId: 'zaragoza',
      config,
      loadDataset: async () => dataset,
    });
    expect(catalog.insights.some((insight) => !insight.indexable)).toBe(true);

    await expect(
      getFeaturedInsight({
        monthKey: TARGET,
        nowIso: NOW,
        cityId: 'zaragoza',
        config,
        loadDataset: async () => dataset,
      })
    ).resolves.toBeNull();
  });
});
