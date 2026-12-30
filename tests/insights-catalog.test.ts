import { describe, expect, it } from 'vitest';
import {
  buildInsightsCatalog,
  insightsCatalogCacheKey,
  insightsCatalogTtlSeconds,
  MAX_INSIGHTS_PER_TYPE,
} from '@/lib/insights/catalog';
import { withInsightsConfig } from '@/lib/insights/config';
import { monthDayCount } from '@/lib/months';
import type {
  Insight,
  InsightDailyRow,
  InsightEpisodeSummary,
  InsightStation,
  InsightStationMetric,
  InsightsCatalog,
  InsightsDataset,
} from '@/lib/insights/types';

const NOW = '2026-04-05T12:00:00.000Z';
const TARGET = '2026-03';
const REFERENCE = '2026-02';

function daysOfMonth(monthKey: string): string[] {
  return Array.from(
    { length: monthDayCount(monthKey) },
    (_, index) => `${monthKey}-${String(index + 1).padStart(2, '0')}`
  );
}

function dailyMonth(
  monthKey: string,
  demand: number | ((day: string) => number) = 1000
): InsightDailyRow[] {
  return daysOfMonth(monthKey).map((day) => ({
    day,
    demandScore: typeof demand === 'function' ? demand(day) : demand,
    avgOccupancy: 0.5,
    sampleCount: 200,
  }));
}

function metric(
  stationId: string,
  demandScore: number,
  activeDays: number
): InsightStationMetric {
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

function stationDataset(overrides: Partial<InsightsDataset> = {}): InsightsDataset {
  const stations: InsightStation[] = [
    { id: 's1', name: 'Estación Uno', isActive: true },
  ];
  return {
    cityId: 'zaragoza',
    nowIso: NOW,
    targetMonthKey: TARGET,
    stations,
    dailySystem: [...dailyMonth(REFERENCE, 1000), ...dailyMonth(TARGET, 1200)],
    stationMetricsCurrent: [metric('s1', 4000, 31)],
    stationMetricsReference: [metric('s1', 3000, 28)],
    ...overrides,
  };
}

function makeFakeInsight(overrides: Partial<Insight>): Insight {
  return {
    id: 'zaragoza:2026-02:weekend-pattern-2026-02',
    cityId: 'zaragoza',
    slug: 'weekend-pattern-2026-02',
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
    periodStart: '2026-02-01T00:00:00.000Z',
    periodEnd: '2026-02-28T23:59:59.999Z',
    comparisonStart: null,
    comparisonEnd: null,
    coverage: {
      coveredDays: 28,
      expectedDays: 28,
      sampleCount: 5600,
      isComplete: true,
      label: 'periodo completo',
    },
    relevanceScore: 70,
    noveltyScore: 60,
    magnitudeScore: 42,
    methodologyVersion: 'insights-v1',
    dataVersion: 'abc',
    status: 'published',
    generatedAt: '2026-03-05T12:00:00.000Z',
    publishedAt: '2026-03-05T12:00:00.000Z',
    updatedAt: '2026-03-05T12:00:00.000Z',
    indexable: true,
    chart: null,
    related: [],
    windowLabel: null,
    ...overrides,
  };
}

function previousCatalog(insight: Insight): InsightsCatalog {
  return {
    schemaVersion: 1,
    cityId: 'zaragoza',
    targetMonthKey: '2026-02',
    generatedAt: '2026-03-05T12:00:00.000Z',
    dataVersion: 'prev',
    methodologyVersion: 'insights-v1',
    insights: [insight],
    stats: { total: 1, indexable: 1, byType: { [insight.type]: 1 } },
  };
}

describe('insights catalog quality and scoring', () => {
  it('applies the quality gate before scoring and drops low-coverage datasets', () => {
    const lowCoverage = stationDataset({
      dailySystem: dailyMonth(TARGET, 1200).slice(0, 5),
    });
    const catalog = buildInsightsCatalog(lowCoverage, withInsightsConfig(), {
      nowIso: NOW,
    });
    expect(catalog.insights).toEqual([]);
    expect(catalog.stats.total).toBe(0);
  });

  it('marks an empty dataset as degraded and returns no invented insights', () => {
    const empty: InsightsDataset = {
      cityId: 'zaragoza',
      targetMonthKey: TARGET,
      stations: [],
      dailySystem: [],
      stationMetricsCurrent: [],
    };
    const catalog = buildInsightsCatalog(empty, withInsightsConfig(), { nowIso: NOW });
    expect(catalog.insights).toEqual([]);
    expect(catalog.degraded).toBe(true);
    expect(catalog.stats.total).toBe(0);
  });

  it('honors disabled insight types from config', () => {
    const dataset = stationDataset({
      stations: [
        { id: 's1', name: 'Sube', isActive: true },
        { id: 's2', name: 'Baja', isActive: true },
      ],
      stationMetricsCurrent: [metric('s1', 4000, 31), metric('s2', 2000, 31)],
      stationMetricsReference: [metric('s1', 3000, 28), metric('s2', 3000, 28)],
    });
    const all = buildInsightsCatalog(dataset, withInsightsConfig(), { nowIso: NOW });
    expect(all.stats.byType.station_improvement).toBe(1);
    expect(all.stats.byType.station_decline).toBe(1);

    const disabled = buildInsightsCatalog(
      dataset,
      withInsightsConfig({ disabledTypes: ['station_improvement'] }),
      { nowIso: NOW }
    );
    expect(disabled.insights.some((item) => item.type === 'station_improvement')).toBe(false);
    expect(disabled.insights.some((item) => item.type === 'station_decline')).toBe(true);
  });

  it('uses configurable relevance weights and keeps score in 0..100', () => {
    const dataset = stationDataset();
    const magnitudeOnly = buildInsightsCatalog(
      dataset,
      withInsightsConfig({
        weights: { magnitude: 100, relevance: 0, quality: 0, novelty: 0, recency: 0 },
      }),
      { nowIso: NOW }
    );
    const relevanceOnly = buildInsightsCatalog(
      dataset,
      withInsightsConfig({
        weights: { magnitude: 0, relevance: 100, quality: 0, novelty: 0, recency: 0 },
      }),
      { nowIso: NOW }
    );
    const magnitudeInsight = magnitudeOnly.insights.find(
      (item) => item.type === 'station_improvement'
    )!;
    const relevanceInsight = relevanceOnly.insights.find(
      (item) => item.type === 'station_improvement'
    )!;
    expect(magnitudeInsight.relevanceScore).toBe(Math.round(magnitudeInsight.magnitudeScore));
    expect(relevanceInsight.relevanceScore).toBe(75);
    expect(magnitudeInsight.relevanceScore).toBeGreaterThanOrEqual(0);
    expect(magnitudeInsight.relevanceScore).toBeLessThanOrEqual(100);
  });

  it('marks low-score published insights as non-indexable', () => {
    const catalog = buildInsightsCatalog(
      stationDataset({
        dailySystem: [...dailyMonth(REFERENCE, 1000), ...dailyMonth(TARGET, 1000)],
      }),
      withInsightsConfig({
        weights: { magnitude: 100, relevance: 0, quality: 0, novelty: 0, recency: 0 },
      }),
      { nowIso: NOW }
    );
    const insight = catalog.insights.find((item) => item.type === 'station_improvement')!;
    expect(insight.relevanceScore).toBeGreaterThanOrEqual(20);
    expect(insight.relevanceScore).toBeLessThan(45);
    expect(insight.indexable).toBe(false);
    expect(catalog.stats.indexable).toBe(0);
  });

  it('caps insights per type deterministically', () => {
    const stations: InsightStation[] = [];
    const current: InsightStationMetric[] = [];
    const reference: InsightStationMetric[] = [];
    for (let index = 0; index < MAX_INSIGHTS_PER_TYPE + 4; index += 1) {
      const id = `station-${String(index).padStart(2, '0')}`;
      stations.push({ id, name: `Estación ${index}`, isActive: true });
      current.push(metric(id, 4000 + index * 10, 31));
      reference.push(metric(id, 3000, 28));
    }
    const dataset = stationDataset({
      stations,
      stationMetricsCurrent: current,
      stationMetricsReference: reference,
    });
    const catalog = buildInsightsCatalog(dataset, withInsightsConfig(), { nowIso: NOW });
    const improvements = catalog.insights.filter((item) => item.type === 'station_improvement');
    expect(improvements).toHaveLength(MAX_INSIGHTS_PER_TYPE);
  });
});

describe('insights catalog dedupe, repeat suppression and idempotence', () => {
  it('deduplicates candidates with the same dedupeKey keeping the strongest', () => {
    const duplicateEpisodes: InsightEpisodeSummary[] = [
      {
        stationId: 's1',
        avgEmptyEpisodeMinutes: 60,
        avgFullEpisodeMinutes: 0,
        maxEmptyEpisodeMinutes: 100,
        maxFullEpisodeMinutes: 0,
        episodeCount: 2,
      },
      {
        stationId: 's1',
        avgEmptyEpisodeMinutes: 90,
        avgFullEpisodeMinutes: 0,
        maxEmptyEpisodeMinutes: 240,
        maxFullEpisodeMinutes: 0,
        episodeCount: 4,
      },
    ];
    const dataset = stationDataset({
      episodesCurrent: duplicateEpisodes,
    });
    const catalog = buildInsightsCatalog(dataset, withInsightsConfig(), { nowIso: NOW });
    const emptyInsights = catalog.insights.filter((item) => item.type === 'longest_empty');
    expect(emptyInsights).toHaveLength(1);
    expect(emptyInsights[0]?.value).toBe(240);
  });

  it('suppresses repeating a finding without a relevant change versus the previous month', () => {
    function weekendDataset(weekendDemand: number): InsightsDataset {
      const rows = dailyMonth(TARGET, (day) => {
        const weekday = new Date(`${day}T00:00:00.000Z`).getUTCDay();
        return weekday === 0 || weekday === 6 ? weekendDemand : 200;
      });
      return stationDataset({
        stations: [],
        stationMetricsCurrent: [],
        stationMetricsReference: null,
        dailySystem: rows,
      });
    }
    const previous = previousCatalog(
      makeFakeInsight({ value: 100, baselineValue: 200, variation: -0.5 })
    );
    const suppressed = buildInsightsCatalog(
      weekendDataset(102),
      withInsightsConfig(),
      { nowIso: NOW, previous }
    );
    expect(suppressed.insights.some((item) => item.type === 'weekend_pattern')).toBe(false);

    const kept = buildInsightsCatalog(
      weekendDataset(130),
      withInsightsConfig(),
      { nowIso: NOW, previous }
    );
    expect(kept.insights.some((item) => item.type === 'weekend_pattern')).toBe(true);
  });

  it('is idempotent for the same nowIso and preserves slugs and publishedAt on re-generation', () => {
    const dataset = stationDataset();
    const first = buildInsightsCatalog(dataset, withInsightsConfig(), { nowIso: NOW });
    const second = buildInsightsCatalog(dataset, withInsightsConfig(), { nowIso: NOW });
    expect(second).toEqual(first);

    const later = '2026-04-06T12:00:00.000Z';
    const regenerated = buildInsightsCatalog(dataset, withInsightsConfig(), {
      nowIso: later,
      previous: first,
    });
    expect(regenerated.insights.map((item) => item.slug)).toEqual(
      first.insights.map((item) => item.slug)
    );
    expect(regenerated.insights.map((item) => item.id)).toEqual(
      first.insights.map((item) => item.id)
    );
    expect(regenerated.insights[0]?.publishedAt).toBe(first.insights[0]?.publishedAt);
    expect(regenerated.insights[0]?.updatedAt).toBe(later);
    expect(regenerated.dataVersion).toBe(first.dataVersion);
  });

  it('builds unique slugs even when two findings share an entity and type', () => {
    const rows = dailyMonth(TARGET, (day) =>
      day === '2026-03-15' || day === '2026-03-22' ? 2500 : 1000
    );
    const dataset = stationDataset({
      stations: [],
      stationMetricsCurrent: [],
      stationMetricsReference: null,
      dailySystem: rows,
    });
    const catalog = buildInsightsCatalog(dataset, withInsightsConfig(), { nowIso: NOW });
    const anomalies = catalog.insights.filter((item) => item.type === 'unusual_day');
    expect(anomalies.length).toBeGreaterThanOrEqual(2);
    expect(new Set(anomalies.map((item) => item.slug)).size).toBe(anomalies.length);
    expect(new Set(catalog.insights.map((item) => item.id)).size).toBe(
      catalog.insights.length
    );
  });

  it('derives stable cache keys and TTLs for live and closed months', () => {
    const key = insightsCatalogCacheKey('zaragoza', '2026-03', withInsightsConfig());
    expect(key).toContain('insights:catalog:v1:1:insights-v1:zaragoza:2026-03');
    expect(insightsCatalogTtlSeconds('2026-03', NOW)).toBe(24 * 60 * 60);
    expect(insightsCatalogTtlSeconds('2026-04', NOW)).toBe(30 * 60);
  });

  it('includes a fingerprint of effective weights, thresholds and disabled types in the cache key', () => {
    const base = insightsCatalogCacheKey('zaragoza', '2026-03', withInsightsConfig());
    const same = insightsCatalogCacheKey('zaragoza', '2026-03', withInsightsConfig());
    expect(same).toBe(base);

    expect(
      insightsCatalogCacheKey(
        'zaragoza',
        '2026-03',
        withInsightsConfig({ weights: { magnitude: 80, relevance: 10 } })
      )
    ).not.toBe(base);
    expect(
      insightsCatalogCacheKey(
        'zaragoza',
        '2026-03',
        withInsightsConfig({ quality: { minPublishScore: 35 } })
      )
    ).not.toBe(base);
    expect(
      insightsCatalogCacheKey(
        'zaragoza',
        '2026-03',
        withInsightsConfig({ disabledTypes: ['weekend_pattern'] })
      )
    ).not.toBe(base);
  });

  it('marks a freshly closed month as degraded until the seal grace period passes', () => {
    const dataset = stationDataset();
    const tooEarly = buildInsightsCatalog(dataset, withInsightsConfig(), {
      nowIso: '2026-04-01T03:30:00.000Z',
    });
    expect(tooEarly.degraded).toBe(true);

    const sealable = buildInsightsCatalog(dataset, withInsightsConfig(), {
      nowIso: '2026-04-01T05:00:00.000Z',
    });
    expect(sealable.degraded).toBeUndefined();
  });

  it('preserves publishedAt from the previous same-month catalog snapshot', () => {
    const dataset = stationDataset();
    const first = buildInsightsCatalog(dataset, withInsightsConfig(), { nowIso: NOW });
    const previousSameMonth = {
      ...first,
      insights: first.insights.map((insight) => ({
        ...insight,
        publishedAt: '2026-04-02T08:00:00.000Z',
      })),
    };
    const later = '2026-04-06T12:00:00.000Z';
    const rebuilt = buildInsightsCatalog(dataset, withInsightsConfig(), {
      nowIso: later,
      previousSameMonth,
    });
    expect(rebuilt.insights[0]?.publishedAt).toBe('2026-04-02T08:00:00.000Z');
    expect(rebuilt.insights[0]?.updatedAt).toBe(later);
  });
});
