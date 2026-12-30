import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  InsightDailyRow,
  InsightStation,
  InsightStationMetric,
  InsightsCatalog,
  InsightsDataset,
} from '@/lib/insights/types';

const { redisStore, redisSetCalls, redisState, redisClient } = vi.hoisted(() => {
  const store = new Map<string, string>();
  const setCalls: Array<{ key: string; value: string; options?: unknown }> = [];
  const state: {
    failGet?: ((key: string) => boolean) | null;
  } = {};
  const client = {
    async get(key: string): Promise<string | null> {
      if (state.failGet?.(key)) throw new Error('redis get failed');
      return store.get(key) ?? null;
    },
    async set(key: string, value: string, options?: unknown): Promise<'OK'> {
      setCalls.push({ key, value, options });
      store.set(key, value);
      return 'OK';
    },
    async del(key: string): Promise<number> {
      return store.delete(key) ? 1 : 0;
    },
    async mGet(keys: string[]): Promise<Array<string | null>> {
      return keys.map((key) => store.get(key) ?? null);
    },
  };
  return { redisStore: store, redisSetCalls: setCalls, redisState: state, redisClient: client };
});

vi.mock('@/lib/cache/redis', () => ({
  getRedisClient: async () => redisClient,
}));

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

import {
  getCachedPublicInsights,
  getInsightsCatalog,
  regenerateInsightsCatalog,
  insightsCatalogCacheKey,
} from '@/lib/insights/catalog';
import { withInsightsConfig } from '@/lib/insights/config';
import {
  insightsArchiveKey,
  retireArchivedInsight,
} from '@/lib/insights/archive';
import { getHttpErrorStatus, isClientError } from '@/lib/http-error';
import { getInsightDetailData } from '@/server-functions/insights';
import { monthDayCount } from '@/lib/months';

const NOW = '2026-04-05T12:00:00.000Z';
const LATER = '2026-04-06T12:00:00.000Z';
const MONTH = '2026-03';
const REFERENCE = '2026-02';

function daysOfMonth(monthKey: string): string[] {
  return Array.from(
    { length: monthDayCount(monthKey) },
    (_, index) => `${monthKey}-${String(index + 1).padStart(2, '0')}`
  );
}

function dailyMonth(monthKey: string, demand: number): InsightDailyRow[] {
  return daysOfMonth(monthKey).map((day) => ({
    day,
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

function findingsDataset(): InsightsDataset {
  const stations: InsightStation[] = [{ id: 's1', name: 'Estación Uno', isActive: true }];
  return {
    cityId: 'zaragoza',
    nowIso: NOW,
    targetMonthKey: MONTH,
    stations,
    dailySystem: [...dailyMonth(REFERENCE, 1000), ...dailyMonth(MONTH, 1200)],
    stationMetricsCurrent: [metric('s1', 4000, 31)],
    stationMetricsReference: [metric('s1', 3000, 28)],
  };
}

function emptyNonDegradedDataset(): InsightsDataset {
  return {
    cityId: 'zaragoza',
    nowIso: LATER,
    targetMonthKey: MONTH,
    stations: [],
    dailySystem: [],
    stationMetricsCurrent: [],
    stationMetricsReference: null,
    monthlySeries: [
      {
        monthKey: MONTH,
        demandScore: 100,
        avgOccupancy: 0.5,
        activeStations: 1,
        sampleCount: 100,
      },
    ],
  };
}

function catalogCacheStoreKey(config = withInsightsConfig()): string {
  return `${process.env.CITY ?? 'default'}:${insightsCatalogCacheKey(
    'zaragoza',
    MONTH,
    config
  )}`;
}

async function seedArchivedFinding() {
  const first = await regenerateInsightsCatalog({
    monthKey: MONTH,
    nowIso: NOW,
    cityId: 'zaragoza',
    config: withInsightsConfig(),
    loadDataset: async () => findingsDataset(),
  });
  const insight = first.insights[0];
  if (!insight) throw new Error('fixture did not generate an insight');
  const second = await regenerateInsightsCatalog({
    monthKey: MONTH,
    nowIso: LATER,
    cityId: 'zaragoza',
    config: withInsightsConfig(),
    loadDataset: async () => emptyNonDegradedDataset(),
  });
  return { first, second, insight };
}

beforeEach(() => {
  redisStore.clear();
  redisSetCalls.length = 0;
  redisState.failGet = null;
  vi.unstubAllEnvs();
});

describe('insights archive integration through regeneration and detail', () => {
  it('publishes non-degraded findings without TTL and keeps detail readable after regeneration', async () => {
    const first = await regenerateInsightsCatalog({
      monthKey: MONTH,
      nowIso: NOW,
      cityId: 'zaragoza',
      config: withInsightsConfig(),
      loadDataset: async () => findingsDataset(),
    });
    const insight = first.insights[0];
    expect(insight).toBeDefined();
    if (!insight) return;

    const recordKey = insightsArchiveKey('zaragoza', MONTH, insight.slug);
    expect(redisStore.has(recordKey)).toBe(true);
    const recordWrite = redisSetCalls.find((call) => call.key === recordKey);
    expect(recordWrite).toBeDefined();
    expect(recordWrite?.options).toBeUndefined();

    const second = await regenerateInsightsCatalog({
      monthKey: MONTH,
      nowIso: LATER,
      cityId: 'zaragoza',
      config: withInsightsConfig(),
      loadDataset: async () => emptyNonDegradedDataset(),
    });
    expect(second.degraded).toBeUndefined();
    expect(second.insights.some((item) => item.slug === insight.slug)).toBe(false);

    const detail = await getInsightDetailData({
      data: { year: '2026', month: '03', slug: insight.slug },
    });
    expect(detail.insight).toEqual(insight);
    expect(detail.monthKey).toBe(MONTH);
    expect(detail.relatedInsights).toEqual([]);

    // Un catálogo degradado no puede ocultar una ficha ya archivada.
    redisStore.set(
      catalogCacheStoreKey(),
      JSON.stringify({
        ...second,
        degraded: true,
        insights: [],
        stats: { total: 0, indexable: 0, byType: {} },
      } satisfies InsightsCatalog)
    );
    const detailDuringDegradation = await getInsightDetailData({
      data: { year: '2026', month: '03', slug: insight.slug },
    });
    expect(detailDuringDegradation.insight).toEqual(insight);
  });

  it('does not cache or archive a freshly closed month before it is sealable', async () => {
    const loadDataset = vi.fn(async () => findingsDataset());
    const catalog = await regenerateInsightsCatalog({
      monthKey: MONTH,
      nowIso: '2026-04-01T01:00:00.000Z',
      cityId: 'zaragoza',
      config: withInsightsConfig(),
      loadDataset,
    });
    expect(catalog.degraded).toBe(true);
    expect(catalog.insights).toEqual([]);
    expect(loadDataset).not.toHaveBeenCalled();
    expect(
      Array.from(redisStore.keys()).some(
        (key) => key.includes(':insights:archive:') || key.includes(':insights:catalog:')
      )
    ).toBe(false);
  });

  it('preserves publishedAt across regenerations of the same month', async () => {
    const first = await regenerateInsightsCatalog({
      monthKey: MONTH,
      nowIso: NOW,
      cityId: 'zaragoza',
      config: withInsightsConfig(),
      loadDataset: async () => findingsDataset(),
    });
    const firstInsight = first.insights[0];
    expect(firstInsight).toBeDefined();
    if (!firstInsight) return;
    expect(firstInsight.publishedAt).toBe(NOW);

    const second = await regenerateInsightsCatalog({
      monthKey: MONTH,
      nowIso: LATER,
      cityId: 'zaragoza',
      config: withInsightsConfig(),
      loadDataset: async () => findingsDataset(),
    });
    const secondInsight = second.insights.find((item) => item.slug === firstInsight.slug);
    expect(secondInsight).toBeDefined();
    expect(secondInsight?.publishedAt).toBe(NOW);
    expect(secondInsight?.updatedAt).toBe(LATER);
  });

  it('hides a retired insight immediately from cache, catalog, featured and detail', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-04-15T10:00:00.000Z'));
      const first = await regenerateInsightsCatalog({
        monthKey: MONTH,
        nowIso: NOW,
        cityId: 'zaragoza',
        config: withInsightsConfig(),
        loadDataset: async () => findingsDataset(),
      });
      const insight = first.insights[0];
      expect(insight).toBeDefined();
      if (!insight) return;

      const cachedBefore = await getCachedPublicInsights();
      expect(cachedBefore?.insights.some((item) => item.slug === insight.slug)).toBe(true);

      const retired = await retireArchivedInsight({
        cityId: 'zaragoza',
        monthKey: MONTH,
        slug: insight.slug,
        reason: 'Retirada inmediata',
        nowIso: LATER,
      });
      expect(retired.status).toBe('retired');

      const cachedAfter = await getCachedPublicInsights();
      expect(cachedAfter).not.toBeNull();
      expect(cachedAfter?.insights.some((item) => item.slug === insight.slug)).toBe(false);
      expect(cachedAfter?.insights).toHaveLength(1);

      const catalog = await getInsightsCatalog({
        monthKey: MONTH,
        nowIso: LATER,
        cityId: 'zaragoza',
        config: withInsightsConfig(),
        readOnly: true,
      });
      expect(catalog.insights.some((item) => item.slug === insight.slug)).toBe(false);

      const detail = await getInsightDetailData({
        data: { year: '2026', month: '03', slug: insight.slug },
      }).then(
        () => null,
        (error: unknown) => error
      );
      expect(detail).toMatchObject({ isNotFound: true });
    } finally {
      vi.useRealTimers();
    }
  });

  it('never regenerates or publishes months outside the public window in detail', async () => {
    redisStore.clear();
    redisSetCalls.length = 0;

    const outside = await getInsightDetailData({
      data: { year: '2020', month: '01', slug: 'no-existe' },
    }).then(
      () => null,
      (error: unknown) => error
    );
    expect(outside).toMatchObject({ isNotFound: true });
    expect((outside as { data?: { description?: string } }).data?.description).toContain(
      'ventana pública'
    );

    const coldMissing = await getInsightDetailData({
      data: { year: '2026', month: '02', slug: 'no-existe' },
    }).then(
      () => null,
      (error: unknown) => error
    );
    expect(coldMissing).toMatchObject({ isNotFound: true });
    expect(redisSetCalls).toEqual([]);
    expect(Array.from(redisStore.keys())).toEqual([]);
  });

  it('does not archive degraded regenerations', async () => {
    const degraded = await regenerateInsightsCatalog({
      monthKey: MONTH,
      nowIso: NOW,
      cityId: 'zaragoza',
      config: withInsightsConfig(),
      loadDataset: async () => ({
        ...emptyNonDegradedDataset(),
        monthlySeries: [],
        degraded: true,
      }),
    });
    expect(degraded.degraded).toBe(true);
    expect(
      Array.from(redisStore.keys()).some((key) => key.includes(':insights:archive:'))
    ).toBe(false);
  });

  it('distinguishes temporary archive failures from a real 404 and honors retirement', async () => {
    const { insight } = await seedArchivedFinding();

    const missing = await getInsightDetailData({
      data: { year: '2026', month: '03', slug: 'no-existe' },
    }).then(
      () => null,
      (error: unknown) => error
    );
    expect(missing).toMatchObject({ isNotFound: true });

    redisState.failGet = (key) =>
      key.includes(`:insights:archive:v1:`) && key.includes(insight.slug);
    const temporary = await getInsightDetailData({
      data: { year: '2026', month: '03', slug: insight.slug },
    }).then(
      () => null,
      (error: unknown) => error
    );
    expect(temporary).not.toBeNull();
    expect(temporary).not.toMatchObject({ isNotFound: true });
    expect(getHttpErrorStatus(temporary)).toBe(503);
    expect(isClientError(temporary)).toBe(false);
    expect((temporary as Error).message).toContain('temporalmente');
    expect((missing as { data?: { description?: string } }).data?.description).toBeTruthy();
    redisState.failGet = null;

    const retired = await retireArchivedInsight({
      cityId: 'zaragoza',
      monthKey: MONTH,
      slug: insight.slug,
      reason: 'Solicitud de retirada',
    });
    expect(retired.status).toBe('retired');

    const afterRetire = await getInsightDetailData({
      data: { year: '2026', month: '03', slug: insight.slug },
    }).then(
      () => null,
      (error: unknown) => error
    );
    expect(afterRetire).toMatchObject({ isNotFound: true });

    const regenerated = await regenerateInsightsCatalog({
      monthKey: MONTH,
      nowIso: '2026-04-07T12:00:00.000Z',
      cityId: 'zaragoza',
      config: withInsightsConfig(),
      loadDataset: async () => findingsDataset(),
    });
    expect(regenerated.insights.some((item) => item.slug === insight.slug)).toBe(false);
  });

  it('serves the live catalog when the archive is temporarily unavailable', async () => {
    const first = await regenerateInsightsCatalog({
      monthKey: MONTH,
      nowIso: NOW,
      cityId: 'zaragoza',
      config: withInsightsConfig(),
      loadDataset: async () => findingsDataset(),
    });
    const insight = first.insights[0];
    expect(insight).toBeDefined();
    if (!insight) return;

    redisState.failGet = (key) => key.includes(':insights:archive:');

    const detail = await getInsightDetailData({
      data: { year: '2026', month: '03', slug: insight.slug },
    });
    expect(detail.insight).toEqual(insight);
  });

  it('returns 404 for archived types disabled by configuration', async () => {
    const { second, insight } = await seedArchivedFinding();
    const disabledConfig = withInsightsConfig({ disabledTypes: [insight.type] });

    redisStore.set(
      catalogCacheStoreKey(disabledConfig),
      JSON.stringify({
        ...second,
        insights: [],
        stats: { total: 0, indexable: 0, byType: {} },
      } satisfies InsightsCatalog)
    );
    vi.stubEnv('INSIGHTS_DISABLED_TYPES', insight.type);

    const disabled = await getInsightDetailData({
      data: { year: '2026', month: '03', slug: insight.slug },
    }).then(
      () => null,
      (error: unknown) => error
    );
    expect(disabled).toMatchObject({ isNotFound: true });
  });
});
