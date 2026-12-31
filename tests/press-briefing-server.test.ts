import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildMonthlyReportFixture } from '@tests/helpers/monthly-report-fixture';
import type { Insight } from '@/lib/insights/types';

const {
  withCacheMock,
  cachedJsonKeysMock,
  getCachedJsonMock,
  getCachedPublicInsightsMock,
  findManyMock,
  getInstanceConfigMock,
  buildMonthlyReportMock,
} = vi.hoisted(() => ({
  withCacheMock: vi.fn(),
  cachedJsonKeysMock: vi.fn(),
  getCachedJsonMock: vi.fn(),
  getCachedPublicInsightsMock: vi.fn(),
  findManyMock: vi.fn(),
  getInstanceConfigMock: vi.fn(),
  buildMonthlyReportMock: vi.fn(),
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

vi.mock('@/lib/cache/cache', () => ({
  withCache: withCacheMock,
  cachedJsonKeys: cachedJsonKeysMock,
  getCachedJson: getCachedJsonMock,
}));

vi.mock('@/lib/insights/catalog', () => ({
  getCachedPublicInsights: getCachedPublicInsightsMock,
}));

vi.mock('@/lib/db', () => ({
  prisma: {
    monthlyReportSnapshot: {
      findMany: findManyMock,
    },
  },
}));

vi.mock('@/lib/instance-config', () => ({
  getInstanceConfig: getInstanceConfigMock,
  getInstanceTimezone: () => 'Europe/Madrid',
}));

vi.mock('@/lib/monthly-report', () => ({
  buildMonthlyReport: buildMonthlyReportMock,
}));

import {
  loadPressBriefing,
  recentClosedReportMonths,
} from '@/lib/press-briefing.server';

const NOW = '2026-04-15T10:00:00.000Z';

function sealedKey(monthKey: string): string {
  return `reports:monthly:v2:sealed:${monthKey}`;
}

function reportFor(monthKey: string, generatedAt: string) {
  return buildMonthlyReportFixture({
    monthKey,
    generatedAt,
    coverage: {
      ...buildMonthlyReportFixture().coverage,
      isComplete: true, coveredDays: 31, expectedDays: 31,
      monthKey,
      startAt: `${monthKey}-01T00:00:00.000Z`,
      endAt: `${monthKey}-28T00:00:00.000Z`,
    },
  });
}

function insight(slug: string, overrides: Partial<Insight> = {}): Insight {
  return {
    id: `id-${slug}`,
    cityId: 'zaragoza',
    slug,
    type: 'station_improvement',
    title: `Hallazgo ${slug}`,
    summary: 'Resumen',
    interpretation: 'Interpretación',
    methodology: 'Metodología',
    entityType: 'station',
    entityId: '101',
    entityName: 'Plaza España',
    districtSlug: 'centro',
    metric: 'activity',
    value: 120,
    baselineValue: 100,
    variation: 0.2,
    variationKind: 'ratio',
    unit: 'index',
    periodStart: '2026-03-01T00:00:00.000Z',
    periodEnd: '2026-03-31T00:00:00.000Z',
    comparisonStart: '2026-02-01T00:00:00.000Z',
    comparisonEnd: '2026-02-28T00:00:00.000Z',
    coverage: {
      coveredDays: 31,
      expectedDays: 31,
      sampleCount: 1200,
      isComplete: true,
      label: 'mes completo',
    },
    relevanceScore: 80,
    noveltyScore: 80,
    magnitudeScore: 80,
    methodologyVersion: 'v1',
    dataVersion: 'd1',
    status: 'published',
    generatedAt: '2026-04-02T00:00:00.000Z',
    publishedAt: '2026-04-02T00:00:00.000Z',
    updatedAt: '2026-04-02T00:00:00.000Z',
    indexable: true,
    chart: null,
    related: [],
    windowLabel: null,
    ...overrides,
  };
}

let redisValues: Map<string, unknown>;

beforeEach(() => {
  vi.clearAllMocks();
  redisValues = new Map();
  withCacheMock.mockImplementation(
    async (_key: string, _ttl: number, fetcher: () => Promise<unknown>) => fetcher()
  );
  cachedJsonKeysMock.mockImplementation(
    async (keys: string[], valid: (value: unknown, key: string) => boolean) => {
      const hits = new Set<string>();
      for (const key of keys) {
        const value = redisValues.get(key);
        if (value !== undefined && valid(value, key)) hits.add(key);
      }
      return hits;
    }
  );
  getCachedJsonMock.mockImplementation(async (key: string) => redisValues.get(key) ?? null);
  getCachedPublicInsightsMock.mockResolvedValue(null);
  findManyMock.mockResolvedValue([]);
  getInstanceConfigMock.mockReturnValue({ id: 'zaragoza' });
  buildMonthlyReportMock.mockResolvedValue({ hasReport: false });
});

describe('press briefing server loader', () => {
  it('lists recent closed months without the current one', () => {
    expect(recentClosedReportMonths(NOW, 3)).toEqual(['2026-03', '2026-02', '2026-01']);
  });

  it('reuses cached insights and a sealed Redis report without querying snapshots or aggregates', async () => {
    redisValues.set(sealedKey('2026-03'), reportFor('2026-03', '2026-04-01T05:00:00.000Z'));
    getCachedPublicInsightsMock.mockResolvedValue({
      targetMonthKey: '2026-03',
      generatedAt: '2026-04-02T00:00:00.000Z',
      degraded: false,
      insights: [
        insight('uno'),
        insight('oculto', { indexable: false }),
        insight('dos'),
      ],
    });

    const briefing = await loadPressBriefing(NOW);

    expect(briefing.closedReportState).toBe('available');
    expect(briefing.closedReport).toMatchObject({ month: '2026-03' });
    expect(briefing.insights.status).toBe('ok');
    expect(briefing.insights.items.map((item) => item.slug)).toEqual(['dos']);
    expect(findManyMock).not.toHaveBeenCalled();
    expect(withCacheMock).toHaveBeenCalledWith(
      'press:briefing:v2:zaragoza:2026-04',
      300,
      expect.any(Function)
    );
  });

  it('falls back to the Postgres sealed snapshot and returns only compact summary fields', async () => {
    const report = reportFor('2026-03', '2026-04-01T05:00:00.000Z');
    findManyMock.mockResolvedValue([{ monthKey: '2026-03', payload: report }]);

    const briefing = await loadPressBriefing(NOW);

    expect(findManyMock).toHaveBeenCalledWith({
      where: {
        monthKey: { in: expect.arrayContaining(['2026-03', '2026-02']) },
        schemaVersion: 2,
      },
      orderBy: { monthKey: 'desc' },
      take: 3,
      select: { monthKey: true, payload: true },
    });
    expect(briefing.closedReportState).toBe('available');
    expect(briefing.closedReport).toMatchObject({
      month: '2026-03',
      href: '/informes/2026-03',
      exports: {
        pdf: '/api/reports?month=2026-03&format=pdf',
        csv: '/api/reports?month=2026-03&format=csv',
        json: '/api/reports?month=2026-03',
      },
    });
    // No se expone el informe completo en el briefing.
    expect(briefing.closedReport).not.toHaveProperty('trends');
    expect(briefing.closedReport).not.toHaveProperty('daily');
    expect(briefing.closedReport).not.toHaveProperty('heatmap');
  });

  it('shows empty states without touching generation when no cached data exists', async () => {
    const briefing = await loadPressBriefing(NOW);

    expect(briefing.insights).toMatchObject({
      status: 'empty',
      monthKey: '2026-03',
      items: [],
    });
    expect(briefing.closedReportState).toBe('empty');
    expect(briefing.closedReport).toBeNull();
    expect(findManyMock).toHaveBeenCalledTimes(1);
  });

  it('falls back to a single server-side assembly when no sealed cache exists', async () => {
    buildMonthlyReportMock.mockResolvedValue(reportFor('2026-03', '2026-04-01T05:00:00.000Z'));

    const briefing = await loadPressBriefing(NOW);

    expect(buildMonthlyReportMock).toHaveBeenCalledWith('2026-03', NOW);
    expect(briefing.closedReportState).toBe('available');
    expect(briefing.closedReport).toMatchObject({ month: '2026-03' });
    expect(briefing.closedReport).not.toHaveProperty('trends');
  });

  it('ignores invalid cached reports and reports snapshot errors honestly', async () => {
    redisValues.set(sealedKey('2026-03'), { broken: true });
    findManyMock.mockRejectedValue(new Error('postgres down'));

    const briefing = await loadPressBriefing(NOW);

    expect(briefing.closedReportState).toBe('error');
    expect(briefing.closedReport).toBeNull();
  });

  it('isolates cache backend failures and exposes the server function', async () => {
    withCacheMock.mockRejectedValue(new Error('cache down'));
    const failed = await loadPressBriefing(NOW);
    expect(failed).toMatchObject({
      closedReportState: 'error',
      insights: { status: 'unavailable' },
    });

    redisValues.set(sealedKey('2026-03'), reportFor('2026-03', '2026-04-01T05:00:00.000Z'));
    withCacheMock.mockImplementation(
      async (_key: string, _ttl: number, fetcher: () => Promise<unknown>) => fetcher()
    );
    const { getPressBriefing } = await import('@/server-functions/press-briefing');
    const result = await getPressBriefing();
    expect(result.closedReportState).toBe('available');
  });
});
