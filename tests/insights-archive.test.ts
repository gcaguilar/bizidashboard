import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Insight, InsightsCatalog } from '@/lib/insights/types';
import { withInsightsConfig } from '@/lib/insights/config';

const fake = vi.hoisted(() => {
  const store = new Map<string, string>();
  const setCalls: Array<{ key: string; value: string; options?: unknown }> = [];
  const getCalls: string[] = [];
  const state: {
    failGet?: ((key: string) => boolean) | null;
    failSet?: ((key: string) => boolean) | null;
    forceConflictOnce?: boolean;
  } = {};
  const watchedKeys = new Set<string>();
  const client = {
    async get(key: string): Promise<string | null> {
      getCalls.push(key);
      if (state.failGet?.(key)) throw new Error('redis get failed');
      return store.get(key) ?? null;
    },
    async set(key: string, value: string, options?: unknown): Promise<'OK'> {
      if (state.failSet?.(key)) throw new Error('redis set failed');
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
    async watch(key: string): Promise<'OK'> {
      watchedKeys.add(key);
      return 'OK';
    },
    async unwatch(): Promise<'OK'> {
      watchedKeys.clear();
      return 'OK';
    },
    multi() {
      const operations: Array<{ key: string; value: string }> = [];
      const snapshots = new Map<string, string | null>();
      for (const key of watchedKeys) snapshots.set(key, store.get(key) ?? null);
      return {
        set(key: string, value: string) {
          operations.push({ key, value });
          return this;
        },
        async exec(): Promise<Array<'OK'> | null> {
          try {
            if (state.forceConflictOnce) {
              state.forceConflictOnce = false;
              return null;
            }
            for (const [key, snapshot] of snapshots.entries()) {
              if ((store.get(key) ?? null) !== snapshot) return null;
            }
            for (const operation of operations) {
              if (state.failSet?.(operation.key)) throw new Error('redis set failed');
              setCalls.push({ key: operation.key, value: operation.value, options: undefined });
              store.set(operation.key, operation.value);
            }
            return operations.map(() => 'OK' as const);
          } finally {
            watchedKeys.clear();
          }
        },
      };
    },
  };
  return { store, setCalls, getCalls, state, client };
});

vi.mock('@/lib/cache/redis', () => ({
  getRedisClient: async () => fake.client,
}));

import {
  getArchivedInsight,
  insightContentHash,
  insightsArchiveIndexKey,
  insightsArchiveKey,
  listArchivedInsights,
  publishInsightsToArchive,
  retireArchivedInsight,
} from '@/lib/insights/archive';

const NOW = '2026-04-05T12:00:00.000Z';
const MONTH = '2026-03';

function makeInsight(overrides: Partial<Insight> = {}): Insight {
  return {
    id: 'zaragoza:2026-03:weekend-pattern-2026-03',
    cityId: 'zaragoza',
    slug: 'weekend-pattern-2026-03',
    type: 'weekend_pattern',
    title: 'Patrón de prueba',
    summary: 'Resumen de prueba',
    interpretation: 'Interpretación',
    methodology: 'Metodología',
    entityType: 'network',
    entityId: 'zaragoza',
    entityName: 'zaragoza',
    districtSlug: null,
    metric: 'weekend_weekday_activity_gap',
    value: 100,
    baselineValue: 200,
    variation: -0.5,
    variationKind: 'ratio',
    unit: 'index',
    periodStart: '2026-03-01T00:00:00.000Z',
    periodEnd: '2026-03-31T23:59:59.999Z',
    comparisonStart: null,
    comparisonEnd: null,
    coverage: {
      coveredDays: 31,
      expectedDays: 31,
      sampleCount: 6200,
      isComplete: true,
      label: 'periodo completo',
    },
    relevanceScore: 70,
    noveltyScore: 60,
    magnitudeScore: 42,
    methodologyVersion: 'insights-v1',
    dataVersion: 'abc',
    status: 'published',
    generatedAt: NOW,
    publishedAt: NOW,
    updatedAt: NOW,
    indexable: true,
    chart: null,
    related: [],
    windowLabel: null,
    ...overrides,
  };
}

function makeCatalog(
  insights: Insight[] = [makeInsight()],
  overrides: Partial<InsightsCatalog> = {}
): InsightsCatalog {
  return {
    schemaVersion: 1,
    cityId: 'zaragoza',
    targetMonthKey: MONTH,
    generatedAt: NOW,
    dataVersion: 'abc',
    methodologyVersion: 'insights-v1',
    insights,
    stats: {
      total: insights.length,
      indexable: insights.filter((insight) => insight.indexable).length,
      byType: {},
    },
    ...overrides,
  };
}

function recordSetCalls(slug: string) {
  return fake.setCalls.filter((call) => call.key.includes(`:${slug}`));
}

beforeEach(() => {
  fake.store.clear();
  fake.setCalls.length = 0;
  fake.getCalls.length = 0;
  fake.state.failGet = null;
  fake.state.failSet = null;
  fake.state.forceConflictOnce = false;
});

describe('insights archive storage', () => {
  it('stores snapshots in shared Redis without TTL and isolates by instance, month and slug', async () => {
    const cityKey = insightsArchiveKey('zaragoza', MONTH, 'weekend-pattern-2026-03');
    expect(cityKey).toContain('insights:archive:v1:1:zaragoza:2026-03:weekend-pattern-2026-03');
    expect(insightsArchiveKey('madrid', MONTH, 'weekend-pattern-2026-03')).not.toBe(cityKey);
    expect(insightsArchiveKey('zaragoza', '2026-04', 'weekend-pattern-2026-03')).not.toBe(cityKey);
    expect(insightsArchiveKey('zaragoza', MONTH, 'otro-slug')).not.toBe(cityKey);

    const result = await publishInsightsToArchive(makeCatalog(), {
      cityId: 'zaragoza',
      nowIso: NOW,
    });
    expect(result).toMatchObject({
      status: 'published',
      total: 1,
      written: 1,
      unchanged: 0,
    });

    const recordSet = recordSetCalls('weekend-pattern-2026-03');
    expect(recordSet).toHaveLength(1);
    expect(recordSet[0]?.options).toBeUndefined();
    expect(fake.store.has(cityKey)).toBe(true);
    expect(fake.store.has(insightsArchiveIndexKey('zaragoza', MONTH))).toBe(true);

    const found = await getArchivedInsight({
      cityId: 'zaragoza',
      monthKey: MONTH,
      slug: 'weekend-pattern-2026-03',
      config: withInsightsConfig(),
    });
    expect(found.status).toBe('found');
    if (found.status === 'found') {
      expect(found.version).toBe(1);
      expect(found.insight.id).toBe('zaragoza:2026-03:weekend-pattern-2026-03');
    }

    await expect(
      getArchivedInsight({
        cityId: 'madrid',
        monthKey: MONTH,
        slug: 'weekend-pattern-2026-03',
      })
    ).resolves.toEqual({ status: 'not_found' });
    await expect(
      getArchivedInsight({
        cityId: 'zaragoza',
        monthKey: '2026-04',
        slug: 'weekend-pattern-2026-03',
      })
    ).resolves.toEqual({ status: 'not_found' });
    await expect(
      getArchivedInsight({
        cityId: 'zaragoza',
        monthKey: MONTH,
        slug: 'no-existe',
      })
    ).resolves.toEqual({ status: 'not_found' });
  });

  it('never stores degraded catalogs and rejects invalid snapshots', async () => {
    const degraded = await publishInsightsToArchive(
      makeCatalog([makeInsight()], { degraded: true }),
      { cityId: 'zaragoza' }
    );
    expect(degraded.status).toBe('skipped_degraded');
    expect(fake.store.size).toBe(0);
    expect(fake.setCalls).toHaveLength(0);

    const invalid = await publishInsightsToArchive(
      makeCatalog([
        makeInsight({ slug: '' }),
        makeInsight({ slug: 'mala', value: Number.NaN }),
      ]),
      { cityId: 'zaragoza' }
    );
    expect(invalid.status).toBe('published');
    expect(invalid.total).toBe(2);
    expect(invalid.skippedInvalid).toBe(2);
    expect(invalid.written).toBe(0);
    expect(fake.store.has(insightsArchiveKey('zaragoza', MONTH, 'mala'))).toBe(false);
  });

  it('is idempotent, versions only content changes and bounds history per slug', async () => {
    const first = await publishInsightsToArchive(makeCatalog(), {
      cityId: 'zaragoza',
      nowIso: NOW,
    });
    expect(first.written).toBe(1);

    const sameContent = makeInsight({
      generatedAt: '2026-04-06T12:00:00.000Z',
      updatedAt: '2026-04-06T12:00:00.000Z',
      dataVersion: 'otra-version-global',
      relevanceScore: 55,
    });
    expect(insightContentHash(sameContent)).toBe(
      insightContentHash(makeInsight())
    );
    const second = await publishInsightsToArchive(
      makeCatalog([sameContent], { generatedAt: '2026-04-06T12:00:00.000Z' }),
      { cityId: 'zaragoza', nowIso: '2026-04-06T12:00:00.000Z' }
    );
    expect(second).toMatchObject({ written: 0, unchanged: 1 });
    expect(recordSetCalls('weekend-pattern-2026-03')).toHaveLength(1);

    for (let index = 1; index <= 7; index += 1) {
      await publishInsightsToArchive(
        makeCatalog([
          makeInsight({
            value: 100 + index,
            updatedAt: `2026-04-${String(10 + index).padStart(2, '0')}T12:00:00.000Z`,
          }),
        ]),
        {
          cityId: 'zaragoza',
          nowIso: `2026-04-${String(10 + index).padStart(2, '0')}T12:00:00.000Z`,
        }
      );
    }

    const found = await getArchivedInsight({
      cityId: 'zaragoza',
      monthKey: MONTH,
      slug: 'weekend-pattern-2026-03',
    });
    expect(found.status).toBe('found');
    if (found.status === 'found') {
      expect(found.record.latestVersion).toBe(8);
      expect(found.record.versions).toHaveLength(5);
      expect(found.record.versions.map((version) => version.version)).toEqual([
        4, 5, 6, 7, 8,
      ]);
      expect(found.insight.value).toBe(107);
      expect(found.version).toBe(8);
    }
  });

  it('caps archived slugs per month instead of growing without bound', async () => {
    const result = await publishInsightsToArchive(
      makeCatalog([
        makeInsight({ id: 'a', slug: 'hallazgo-a', type: 'station_improvement' }),
        makeInsight({ id: 'b', slug: 'hallazgo-b', type: 'station_decline' }),
        makeInsight({ id: 'c', slug: 'hallazgo-c', type: 'unusual_day' }),
      ]),
      { cityId: 'zaragoza', maxEntriesPerMonth: 2 }
    );
    expect(result.status).toBe('published');
    expect(result.written).toBe(2);
    expect(result.skippedCapped).toBe(1);
    expect(fake.store.has(insightsArchiveKey('zaragoza', MONTH, 'hallazgo-c'))).toBe(false);

    const listed = await listArchivedInsights({
      cityId: 'zaragoza',
      monthKey: MONTH,
      config: withInsightsConfig(),
    });
    expect(listed.status).toBe('ok');
    if (listed.status === 'ok') {
      expect(listed.total).toBe(2);
      expect(listed.insights.map((insight) => insight.slug)).toEqual([
        'hallazgo-a',
        'hallazgo-b',
      ]);
    }
  });

  it('validates stored records and rejects corrupted or cross-instance payloads', async () => {
    await publishInsightsToArchive(makeCatalog(), { cityId: 'zaragoza' });
    const key = insightsArchiveKey('zaragoza', MONTH, 'weekend-pattern-2026-03');
    const original = fake.store.get(key) ?? '{}';
    const stored = JSON.parse(original) as { schemaVersion: number };

    fake.store.set(key, '{no-es-json');
    await expect(
      getArchivedInsight({ cityId: 'zaragoza', monthKey: MONTH, slug: 'weekend-pattern-2026-03' })
    ).resolves.toMatchObject({ status: 'invalid', reason: 'invalid_json' });

    // Simula un registro manipulado que apunta a otra instancia.
    const tampered = {
      ...stored,
      cityId: 'madrid',
    };
    fake.store.set(key, JSON.stringify(tampered));
    await expect(
      getArchivedInsight({ cityId: 'zaragoza', monthKey: MONTH, slug: 'weekend-pattern-2026-03' })
    ).resolves.toMatchObject({ status: 'invalid', reason: 'identity_mismatch' });

    const wrongSchema = { ...stored, schemaVersion: 99 };
    fake.store.set(key, JSON.stringify(wrongSchema));
    await expect(
      getArchivedInsight({ cityId: 'zaragoza', monthKey: MONTH, slug: 'weekend-pattern-2026-03' })
    ).resolves.toMatchObject({ status: 'invalid', reason: 'invalid_record' });
  });

  it('retires findings explicitly, idempotently and prevents republication', async () => {
    await publishInsightsToArchive(makeCatalog(), { cityId: 'zaragoza', nowIso: NOW });

    const retired = await retireArchivedInsight({
      cityId: 'zaragoza',
      monthKey: MONTH,
      slug: 'weekend-pattern-2026-03',
      reason: 'Corrección editorial',
      nowIso: '2026-04-06T10:00:00.000Z',
    });
    expect(retired.status).toBe('retired');
    expect(retired.changed).toBe(true);
    expect(retired.record?.status).toBe('retired');
    expect(retired.record?.retirementReason).toBe('Corrección editorial');

    await expect(
      getArchivedInsight({ cityId: 'zaragoza', monthKey: MONTH, slug: 'weekend-pattern-2026-03' })
    ).resolves.toMatchObject({
      status: 'retired',
      reason: 'Corrección editorial',
    });

    const setsAfterRetire = fake.setCalls.length;
    const again = await retireArchivedInsight({
      cityId: 'zaragoza',
      monthKey: MONTH,
      slug: 'weekend-pattern-2026-03',
    });
    expect(again.status).toBe('already_retired');
    expect(again.changed).toBe(false);
    expect(fake.setCalls).toHaveLength(setsAfterRetire);

    const republished = await publishInsightsToArchive(
      makeCatalog([makeInsight({ value: 999 })]),
      { cityId: 'zaragoza', nowIso: '2026-04-07T10:00:00.000Z' }
    );
    expect(republished.retiredSlugs).toEqual(['weekend-pattern-2026-03']);
    expect(republished.written).toBe(0);
    await expect(
      getArchivedInsight({ cityId: 'zaragoza', monthKey: MONTH, slug: 'weekend-pattern-2026-03' })
    ).resolves.toMatchObject({ status: 'retired' });

    const tombstone = await retireArchivedInsight({
      cityId: 'zaragoza',
      monthKey: MONTH,
      slug: 'hallazgo-futuro',
    });
    expect(tombstone.status).toBe('retired');
    const blocked = await publishInsightsToArchive(
      makeCatalog([makeInsight({ id: 'futuro', slug: 'hallazgo-futuro' })]),
      { cityId: 'zaragoza' }
    );
    expect(blocked.retiredSlugs).toEqual(['hallazgo-futuro']);
    await expect(
      getArchivedInsight({ cityId: 'zaragoza', monthKey: MONTH, slug: 'hallazgo-futuro' })
    ).resolves.toMatchObject({ status: 'retired' });
  });

  it('hides archived findings of disabled types without deleting or rewriting them', async () => {
    await publishInsightsToArchive(makeCatalog(), { cityId: 'zaragoza' });

    await expect(
      getArchivedInsight({
        cityId: 'zaragoza',
        monthKey: MONTH,
        slug: 'weekend-pattern-2026-03',
        config: withInsightsConfig({ disabledTypes: ['weekend_pattern'] }),
      })
    ).resolves.toEqual({ status: 'disabled', type: 'weekend_pattern' });

    const skipped = await publishInsightsToArchive(
      makeCatalog([makeInsight({ slug: 'nuevo-patron', value: 500 })]),
      {
        cityId: 'zaragoza',
        config: withInsightsConfig({ disabledTypes: ['weekend_pattern'] }),
      }
    );
    expect(skipped.skippedDisabled).toBe(1);
    expect(skipped.written).toBe(0);
    expect(fake.store.has(insightsArchiveKey('zaragoza', MONTH, 'nuevo-patron'))).toBe(false);

    const enabledAgain = await getArchivedInsight({
      cityId: 'zaragoza',
      monthKey: MONTH,
      slug: 'weekend-pattern-2026-03',
      config: withInsightsConfig(),
    });
    expect(enabledAgain.status).toBe('found');
  });

  it('returns unavailable instead of missing when the archive read fails', async () => {
    await publishInsightsToArchive(makeCatalog(), { cityId: 'zaragoza' });
    fake.state.failGet = (key) => key.includes(':insights:archive:v1:');
    await expect(
      getArchivedInsight({
        cityId: 'zaragoza',
        monthKey: MONTH,
        slug: 'weekend-pattern-2026-03',
      })
    ).resolves.toMatchObject({ status: 'unavailable', reason: 'redis_read_failed' });
  });

  it('preserves publishedAt from the first archived version of the same month', async () => {
    await publishInsightsToArchive(makeCatalog(), { cityId: 'zaragoza', nowIso: NOW });
    const later = '2026-04-10T12:00:00.000Z';
    await publishInsightsToArchive(
      makeCatalog([
        makeInsight({
          value: 999,
          publishedAt: later,
          updatedAt: later,
        }),
      ]),
      { cityId: 'zaragoza', nowIso: later }
    );

    const found = await getArchivedInsight({
      cityId: 'zaragoza',
      monthKey: MONTH,
      slug: 'weekend-pattern-2026-03',
    });
    expect(found.status).toBe('found');
    if (found.status === 'found') {
      expect(found.insight.publishedAt).toBe(NOW);
      expect(found.record.versions[0]?.insight.publishedAt).toBe(NOW);
      expect(found.record.latestVersion).toBe(2);
      expect(found.insight.value).toBe(999);
    }
  });

  it('retries compare-and-set conflicts without losing publication or retirement', async () => {
    fake.state.forceConflictOnce = true;
    const first = await publishInsightsToArchive(makeCatalog(), {
      cityId: 'zaragoza',
      nowIso: NOW,
    });
    expect(first.status).toBe('published');
    expect(first.written).toBe(1);

    fake.state.forceConflictOnce = true;
    const later = '2026-04-06T12:00:00.000Z';
    const [retired, republished] = await Promise.all([
      retireArchivedInsight({
        cityId: 'zaragoza',
        monthKey: MONTH,
        slug: 'weekend-pattern-2026-03',
        reason: 'Retirada concurrente',
        nowIso: later,
      }),
      publishInsightsToArchive(
        makeCatalog([
          makeInsight({
            value: 777,
            updatedAt: later,
            publishedAt: later,
          }),
        ]),
        { cityId: 'zaragoza', nowIso: later }
      ),
    ]);
    expect(['retired', 'already_retired']).toContain(retired.status);
    expect(republished.written + republished.retiredSlugs.length).toBeGreaterThan(0);

    await expect(
      getArchivedInsight({
        cityId: 'zaragoza',
        monthKey: MONTH,
        slug: 'weekend-pattern-2026-03',
      })
    ).resolves.toMatchObject({ status: 'retired' });
    const listed = await listArchivedInsights({
      cityId: 'zaragoza',
      monthKey: MONTH,
      config: withInsightsConfig(),
    });
    expect(listed.status).toBe('ok');
    if (listed.status === 'ok') {
      expect(listed.insights).toEqual([]);
    }
  });

  it('repairs the archive index when retirement could not update it in time', async () => {
    await publishInsightsToArchive(makeCatalog(), { cityId: 'zaragoza', nowIso: NOW });
    const indexPath = insightsArchiveIndexKey('zaragoza', MONTH);
    fake.state.failSet = (key) => key === indexPath;

    const first = await retireArchivedInsight({
      cityId: 'zaragoza',
      monthKey: MONTH,
      slug: 'weekend-pattern-2026-03',
      nowIso: '2026-04-06T10:00:00.000Z',
    });
    expect(first.status).toBe('unavailable');

    await expect(
      getArchivedInsight({
        cityId: 'zaragoza',
        monthKey: MONTH,
        slug: 'weekend-pattern-2026-03',
      })
    ).resolves.toMatchObject({ status: 'retired' });

    fake.state.failSet = null;
    const retried = await retireArchivedInsight({
      cityId: 'zaragoza',
      monthKey: MONTH,
      slug: 'weekend-pattern-2026-03',
      nowIso: '2026-04-06T11:00:00.000Z',
    });
    expect(retried.status).toBe('already_retired');
    const storedIndex = JSON.parse(fake.store.get(indexPath) ?? '{}') as {
      entries?: Array<{ status?: string }>;
    };
    expect(storedIndex.entries?.[0]?.status).toBe('retired');
    const listed = await listArchivedInsights({
      cityId: 'zaragoza',
      monthKey: MONTH,
      config: withInsightsConfig(),
    });
    expect(listed.status).toBe('ok');
    if (listed.status === 'ok') {
      expect(listed.insights).toEqual([]);
    }
  });
});
