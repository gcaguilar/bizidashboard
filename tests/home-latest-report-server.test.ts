import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildMonthlyReportFixture } from '@tests/helpers/monthly-report-fixture';

const {
  withCacheMock,
  cachedJsonKeysMock,
  getCachedJsonMock,
  readSnapshotMock,
  pdfMock,
  findManyMock,
  getInstanceConfigMock,
} = vi.hoisted(() => ({
  withCacheMock: vi.fn(),
  cachedJsonKeysMock: vi.fn(),
  getCachedJsonMock: vi.fn(),
  readSnapshotMock: vi.fn(),
  pdfMock: vi.fn(),
  findManyMock: vi.fn(),
  getInstanceConfigMock: vi.fn(),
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

vi.mock('@/lib/db', () => ({
  prisma: {
    monthlyReportSnapshot: {
      findMany: findManyMock,
    },
  },
}));

vi.mock('@/lib/monthly-report-snapshot', () => ({
  readMonthlyReportSnapshot: readSnapshotMock,
}));

vi.mock('@/lib/monthly-report-pdf-store', () => ({
  hasStoredMonthlyReportPdf: pdfMock,
}));

vi.mock('@/lib/instance-config', () => ({
  getInstanceConfig: getInstanceConfigMock,
  getInstanceTimezone: () => 'Europe/Madrid',
}));

import {
  loadHomeLatestMonthlyReport,
  recentClosedReportMonths,
} from '@/server-functions/home-latest-report.server';

const NOW = '2026-04-15T10:00:00.000Z';

function sealedKey(monthKey: string): string {
  return `reports:monthly:v2:sealed:${monthKey}`;
}

function reportFor(
  monthKey: string,
  generatedAt: string,
  overrides: Parameters<typeof buildMonthlyReportFixture>[0] = {},
) {
  return buildMonthlyReportFixture({
    monthKey,
    generatedAt,
    coverage: {
      ...buildMonthlyReportFixture().coverage,
      monthKey,
      startAt: `${monthKey}-01T00:00:00.000Z`,
      endAt: `${monthKey}-28T00:00:00.000Z`,
    },
    monthlyConclusions: [
      'La franja de 08:00–09:00 es la de mayor ocupación media de la red (80% de ocupación media).',
      'El barrio con más horas con estaciones vacías o llenas es Delicias: 24% de las horas hubo estaciones vacías (sin bicis) y 20% llenas (sin huecos).',
      'Una tercera conclusión real.',
      'Una cuarta que no se muestra.',
    ],
    ...overrides,
  });
}

let redisValues: Map<string, unknown>;
let cityId: string;

beforeEach(() => {
  vi.clearAllMocks();
  redisValues = new Map();
  cityId = 'zaragoza';

  withCacheMock.mockImplementation(
    async (_key: string, _ttl: number, fetcher: () => Promise<unknown>) => fetcher(),
  );
  cachedJsonKeysMock.mockImplementation(
    async (keys: string[], valid: (value: unknown, key: string) => boolean) => {
      const hits = new Set<string>();
      for (const key of keys) {
        const value = redisValues.get(key);
        if (value !== undefined && valid(value, key)) hits.add(key);
      }
      return hits;
    },
  );
  getCachedJsonMock.mockImplementation(async (key: string) => redisValues.get(key) ?? null);
  readSnapshotMock.mockResolvedValue(null);
  pdfMock.mockResolvedValue(false);
  findManyMock.mockResolvedValue([]);
  getInstanceConfigMock.mockImplementation(() => ({ id: cityId }));
});

describe('home latest monthly report service', () => {
  it('lists recent closed months without including the current one', () => {
    expect(recentClosedReportMonths(NOW, 3)).toEqual(['2026-03', '2026-02', '2026-01']);
  });

  it('reads the latest valid sealed report from Redis without querying snapshots', async () => {
    const march = reportFor('2026-03', '2026-04-01T05:00:00.000Z');
    const february = reportFor('2026-02', '2026-03-01T05:00:00.000Z');
    redisValues.set(sealedKey('2026-03'), march);
    redisValues.set(sealedKey('2026-02'), february);
    pdfMock.mockResolvedValue(true);

    const data = await loadHomeLatestMonthlyReport('es', NOW);

    expect(data).not.toBeNull();
    expect(data?.monthKey).toBe('2026-03');
    expect(data?.conclusions).toHaveLength(3);
    expect(data?.coverage.label).toBe('periodo incompleto');
    expect(data?.reportHref).toBe('/informes/2026-03');
    expect(data?.currentMonth).toBe('2026-04');
    expect(data?.pdfHref).toBe('/api/reports?month=2026-03&format=pdf');
    expect(data?.previousReports.map((item) => item.monthKey)).toEqual(['2026-02']);
    expect(findManyMock).not.toHaveBeenCalled();
    expect(readSnapshotMock).not.toHaveBeenCalled();
    expect(cachedJsonKeysMock).toHaveBeenCalledTimes(1);
    expect(withCacheMock).toHaveBeenCalledWith(
      'home:latest-monthly-report:v1:zaragoza:es:2026-04',
      300,
      expect.any(Function),
    );
  });

  it('skips a sealed month with insufficient coverage and picks the previous valid one', async () => {
    const marchInsufficient = reportFor('2026-03', '2026-04-01T05:00:00.000Z', {
      coverage: {
        ...reportFor('2026-03', '2026-04-01T05:00:00.000Z').coverage,
        coveredDays: 3,
      },
      headline: {
        ...reportFor('2026-03', '2026-04-01T05:00:00.000Z').headline,
        coveredDays: 3,
        sampleCount: 12,
      },
    });
    const february = reportFor('2026-02', '2026-03-01T05:00:00.000Z');
    redisValues.set(sealedKey('2026-03'), marchInsufficient);
    redisValues.set(sealedKey('2026-02'), february);

    const data = await loadHomeLatestMonthlyReport('es', NOW);

    expect(data?.monthKey).toBe('2026-02');
    expect(findManyMock).not.toHaveBeenCalled();
  });

  it('falls back to the Postgres snapshot and keeps the report when the PDF check fails', async () => {
    const march = reportFor('2026-03', '2026-04-01T05:00:00.000Z');
    findManyMock.mockResolvedValue([{ monthKey: '2026-03' }]);
    readSnapshotMock.mockResolvedValue(march);
    pdfMock.mockRejectedValue(new Error('pdf store offline'));

    const data = await loadHomeLatestMonthlyReport('es', NOW);

    expect(data?.monthKey).toBe('2026-03');
    expect(data?.pdfHref).toBeNull();
    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          monthKey: { in: expect.arrayContaining(['2026-03', '2026-02']) },
          schemaVersion: 2,
        }),
        select: { monthKey: true },
      }),
    );
    expect(readSnapshotMock).toHaveBeenCalledWith('2026-03');
  });

  it('localizes English data and appends the locale to the PDF link', async () => {
    const march = reportFor('2026-03', '2026-04-01T05:00:00.000Z');
    redisValues.set(sealedKey('2026-03'), march);
    pdfMock.mockResolvedValue(true);

    const data = await loadHomeLatestMonthlyReport('en', NOW);

    expect(data?.monthLabel).toBe('March 2026');
    expect(data?.currentMonthLabel).toBe('April 2026');
    expect(data?.coverage.label).toBe('incomplete period');
    expect(data?.conclusions[0]).toContain('the network is fullest');
    expect(data?.conclusions[1]).toContain('The district with the most hours');
    expect(data?.pdfHref).toBe('/api/reports?month=2026-03&format=pdf&locale=en');
  });

  it('isolates Redis, snapshot and cache failures returning null', async () => {
    cachedJsonKeysMock.mockRejectedValue(new Error('redis down'));
    findManyMock.mockRejectedValue(new Error('postgres down'));

    await expect(loadHomeLatestMonthlyReport('es', NOW)).resolves.toBeNull();

    withCacheMock.mockRejectedValueOnce(new Error('cache backend down'));
    await expect(loadHomeLatestMonthlyReport('es', NOW)).resolves.toBeNull();
  });

  it('returns null when there is no valid closed report', async () => {
    const data = await loadHomeLatestMonthlyReport('es', NOW);
    expect(data).toBeNull();
    expect(pdfMock).not.toHaveBeenCalled();
  });

  it('keeps city-specific cache keys and accepts the server function default locale', async () => {
    redisValues.set(
      sealedKey('2026-03'),
      reportFor('2026-03', '2026-04-01T05:00:00.000Z'),
    );

    cityId = 'madrid';
    await loadHomeLatestMonthlyReport('es', NOW);
    cityId = 'zaragoza';
    await loadHomeLatestMonthlyReport('es', NOW);

    expect(withCacheMock.mock.calls.map((call) => call[0])).toEqual([
      'home:latest-monthly-report:v1:madrid:es:2026-04',
      'home:latest-monthly-report:v1:zaragoza:es:2026-04',
    ]);

    const { getHomeLatestMonthlyReport } = await import('@/server-functions/home-latest-report');
    const result = await getHomeLatestMonthlyReport({ data: {} });
    expect(result?.monthKey).toBe('2026-03');
  });
});
