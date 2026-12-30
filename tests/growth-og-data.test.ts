import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DistrictCollection } from '@/lib/districts';
import type { Insight, InsightsCatalog } from '@/lib/insights/types';

const {
  fetchDistrictCollectionMock,
  fetchStationsMock,
  getCachedJsonMock,
  setCachedJsonMock,
  deleteCachedJsonMock,
  withCacheMock,
  withStaleCacheMock,
  cachedJsonKeysMock,
  getArchivedInsightMock,
} = vi.hoisted(() => ({
  fetchDistrictCollectionMock: vi.fn(),
  fetchStationsMock: vi.fn(),
  getCachedJsonMock: vi.fn(),
  setCachedJsonMock: vi.fn(),
  deleteCachedJsonMock: vi.fn(),
  withCacheMock: vi.fn(),
  withStaleCacheMock: vi.fn(),
  cachedJsonKeysMock: vi.fn(),
  getArchivedInsightMock: vi.fn(),
}));

vi.mock('@/lib/districts.server', () => ({
  fetchDistrictCollection: fetchDistrictCollectionMock,
}));

vi.mock('@/lib/analytics-series', () => ({
  fetchCachedStationsWithLatestStatus: fetchStationsMock,
}));

vi.mock('@/lib/cache/cache', () => ({
  getCachedJson: getCachedJsonMock,
  setCachedJson: setCachedJsonMock,
  deleteCachedJson: deleteCachedJsonMock,
  withCache: withCacheMock,
  withStaleCache: withStaleCacheMock,
  cachedJsonKeys: cachedJsonKeysMock,
}));

vi.mock('@/lib/insights/archive', () => ({
  getArchivedInsight: getArchivedInsightMock,
}));

import { insightsCatalogCacheKey } from '@/lib/insights/catalog';
import {
  DEFAULT_INSIGHTS_CONFIG,
  INSIGHTS_SCHEMA_VERSION,
  parseInsightsConfig,
} from '@/lib/insights/config';
import { resetInstanceConfig } from '@/lib/instance-config';
import { resolveGrowthOgSvg } from '@/lib/growth-og.server';
import { REPORT_MONTHS_WINDOW } from '@/lib/months';

const COLLECTION: DistrictCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-1, 41],
            [-0.5, 41],
            [-0.5, 41.5],
            [-1, 41.5],
            [-1, 41],
          ],
        ],
      },
      properties: { distrito: 'Centro' },
    },
  ],
};

function station(overrides: Record<string, unknown> = {}) {
  return {
    id: 'inside',
    name: 'Estación Interior',
    lat: 41.25,
    lon: -0.75,
    capacity: 30,
    bikesAvailable: 11,
    anchorsFree: 19,
    recordedAt: '2026-12-30T10:00:00.000Z',
    ...overrides,
  };
}

function insightFixture(overrides: Partial<Insight> = {}): Insight {
  return {
    id: 'zaragoza:2026-03:weekend-pattern-2026-03',
    cityId: 'zaragoza',
    slug: 'weekend-pattern-2026-03',
    type: 'weekend_pattern',
    title: 'Patrón de prueba',
    summary: 'Resumen',
    interpretation: 'Interpretación',
    methodology: 'Metodología',
    entityType: 'network',
    entityId: 'zaragoza',
    entityName: 'Red de prueba',
    districtSlug: null,
    metric: 'weekend_weekday_activity_gap',
    value: 42,
    baselineValue: 30,
    variation: 0.4,
    variationKind: 'ratio',
    unit: 'index',
    periodStart: '2026-03-01T00:00:00.000Z',
    periodEnd: '2026-03-31T23:59:59.999Z',
    comparisonStart: null,
    comparisonEnd: null,
    coverage: {
      coveredDays: 31,
      expectedDays: 31,
      sampleCount: 100,
      isComplete: true,
      label: 'periodo completo',
    },
    relevanceScore: 70,
    noveltyScore: 60,
    magnitudeScore: 42,
    methodologyVersion: 'insights-v1',
    dataVersion: 'abc',
    status: 'published',
    generatedAt: '2026-04-05T12:00:00.000Z',
    publishedAt: '2026-04-05T12:00:00.000Z',
    updatedAt: '2026-04-05T12:00:00.000Z',
    indexable: true,
    chart: null,
    related: [],
    windowLabel: null,
    ...overrides,
  };
}

function catalogFixture(overrides: Partial<InsightsCatalog> = {}): InsightsCatalog {
  const insight = insightFixture();
  return {
    schemaVersion: INSIGHTS_SCHEMA_VERSION,
    cityId: 'zaragoza',
    targetMonthKey: '2026-03',
    generatedAt: '2026-04-05T12:00:00.000Z',
    dataVersion: 'abc',
    methodologyVersion: 'insights-v1',
    insights: [insight],
    stats: { total: 1, indexable: 1, byType: { weekend_pattern: 1 } },
    ...overrides,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-30T12:00:00.000Z'));
  fetchDistrictCollectionMock.mockReset();
  fetchStationsMock.mockReset();
  getCachedJsonMock.mockReset();
  setCachedJsonMock.mockReset();
  deleteCachedJsonMock.mockReset();
  withCacheMock.mockReset();
  withStaleCacheMock.mockReset();
  cachedJsonKeysMock.mockReset();
  getArchivedInsightMock.mockReset();
  getArchivedInsightMock.mockResolvedValue({ status: 'not_found' });
  fetchDistrictCollectionMock.mockResolvedValue(null);
  fetchStationsMock.mockResolvedValue([]);
  getCachedJsonMock.mockResolvedValue(null);
  resetInstanceConfig();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  resetInstanceConfig();
});

describe('OG de barrio', () => {
  it('valida el slug contra el GeoJSON público y resume solo estaciones del barrio', async () => {
    fetchDistrictCollectionMock.mockResolvedValue(COLLECTION);
    fetchStationsMock.mockResolvedValue([
      station({ id: 'inside', bikesAvailable: 7, anchorsFree: 13 }),
      station({ id: 'outside', lat: 42, lon: -2, bikesAvailable: 99 }),
    ]);

    const svg = await resolveGrowthOgSvg({ kind: 'district', slug: 'centro' });

    expect(svg).toContain('Centro');
    expect(svg).toContain('7');
    expect(svg).toContain('13');
    expect(svg).not.toContain('99');
  });

  it('devuelve la tarjeta genérica si el barrio no existe o no tiene datos', async () => {
    fetchDistrictCollectionMock.mockResolvedValue(COLLECTION);
    fetchStationsMock.mockResolvedValue([station()]);

    const unknown = await resolveGrowthOgSvg({ kind: 'district', slug: 'inexistente' });
    expect(unknown).toContain('Sin datos ahora');

    fetchDistrictCollectionMock.mockResolvedValue(null);
    const noCollection = await resolveGrowthOgSvg({ kind: 'district', slug: 'centro' });
    expect(noCollection).toContain('Sin datos ahora');
  });
});

describe('OG de informe mensual', () => {
  it('lee un informe en caché y no reconstruye el informe histórico', async () => {
    getCachedJsonMock.mockImplementation(async (key: string) => {
      if (key === 'reports:monthly:v2:live:2026-11') {
        return {
          storedAt: Date.now(),
          value: {
            monthKey: '2026-11',
            hasReport: true,
            headline: { demandScore: 987, avgOccupancy: 0.5, activeStations: 42 },
          },
        };
      }
      return null;
    });

    const svg = await resolveGrowthOgSvg({ kind: 'report', monthKey: '2026-11' });

    expect(svg).toContain('Informe Noviembre de 2026');
    expect(svg).toContain('987');
    expect(svg).toContain('50%');
    expect(svg).toContain('42');
  });

  it('reutiliza la serie mensual cacheada si el informe aún no está en caché', async () => {
    getCachedJsonMock.mockImplementation(async (key: string) => {
      if (key === `analytics:monthly-demand:limit=${REPORT_MONTHS_WINDOW}`) {
        return [
          {
            monthKey: '2026-10',
            demandScore: 654,
            avgOccupancy: 0.47,
            activeStations: 37,
            sampleCount: 500,
          },
        ];
      }
      return null;
    });

    const svg = await resolveGrowthOgSvg({ kind: 'report', monthKey: '2026-10' });
    expect(svg).toContain('Informe Octubre de 2026');
    expect(svg).toContain('654');
    expect(svg).toContain('37');
  });

  it('rechaza meses fuera de la ventana pública sin consultar la caché', async () => {
    const svg = await resolveGrowthOgSvg({ kind: 'report', monthKey: '2020-01' });
    expect(svg).toContain('Sin datos ahora');
    expect(getCachedJsonMock).not.toHaveBeenCalled();
  });

  it('cae a la tarjeta genérica si no hay datos cacheados del mes', async () => {
    const svg = await resolveGrowthOgSvg({ kind: 'report', monthKey: '2026-11' });
    expect(svg).toContain('Sin datos ahora');
    expect(getCachedJsonMock).toHaveBeenCalledWith('reports:monthly:v2:sealed:2026-11');
    expect(getCachedJsonMock).toHaveBeenCalledWith('reports:monthly:v2:live:2026-11');
  });
});

describe('OG de descubrimiento', () => {
  it('solo lee el catálogo cacheado de la ciudad y mes pedidos', async () => {
    const key = insightsCatalogCacheKey('zaragoza', '2026-03', DEFAULT_INSIGHTS_CONFIG);
    getCachedJsonMock.mockResolvedValue(catalogFixture());

    const svg = await resolveGrowthOgSvg({
      kind: 'insight',
      year: '2026',
      month: '03',
      monthKey: '2026-03',
      slug: 'weekend-pattern-2026-03',
    });

    expect(svg).toContain('Patrón de prueba');
    expect(svg).toContain('+40%');
    expect(getCachedJsonMock).toHaveBeenCalledTimes(1);
    expect(getCachedJsonMock).toHaveBeenCalledWith(key);
    expect(withCacheMock).not.toHaveBeenCalled();
    expect(setCachedJsonMock).not.toHaveBeenCalled();
  });

  it('rechaza catálogos degradados, de otra ciudad o sin el slug público', async () => {
    getCachedJsonMock.mockResolvedValue(catalogFixture({ degraded: true }));
    const degraded = await resolveGrowthOgSvg({
      kind: 'insight',
      year: '2026',
      month: '03',
      monthKey: '2026-03',
      slug: 'weekend-pattern-2026-03',
    });
    expect(degraded).toContain('Sin datos ahora');

    getCachedJsonMock.mockResolvedValue(catalogFixture({ cityId: 'madrid' }));
    const otherCity = await resolveGrowthOgSvg({
      kind: 'insight',
      year: '2026',
      month: '03',
      monthKey: '2026-03',
      slug: 'weekend-pattern-2026-03',
    });
    expect(otherCity).toContain('Sin datos ahora');

    getCachedJsonMock.mockResolvedValue(catalogFixture());
    const missing = await resolveGrowthOgSvg({
      kind: 'insight',
      year: '2026',
      month: '03',
      monthKey: '2026-03',
      slug: 'no-existe',
    });
    expect(missing).toContain('Sin datos ahora');
  });

  it('aísla por ciudad usando el catálogo de la instancia actual', async () => {
    vi.stubEnv('CITY', 'madrid');
    resetInstanceConfig();
    getCachedJsonMock.mockResolvedValue(catalogFixture({ cityId: 'zaragoza' }));

    const svg = await resolveGrowthOgSvg({
      kind: 'insight',
      year: '2026',
      month: '03',
      monthKey: '2026-03',
      slug: 'weekend-pattern-2026-03',
    });

    expect(svg).toContain('Sin datos ahora');
    expect(getCachedJsonMock).toHaveBeenCalledWith(
      insightsCatalogCacheKey('madrid', '2026-03', DEFAULT_INSIGHTS_CONFIG),
    );
  });

  it('oculta descubrimientos retirados aunque sigan en la caché pública', async () => {
    getCachedJsonMock.mockResolvedValue(catalogFixture());
    getArchivedInsightMock.mockResolvedValue({
      status: 'retired',
      retiredAt: '2026-04-06T12:00:00.000Z',
      reason: 'Solicitud de retirada',
    });

    const svg = await resolveGrowthOgSvg({
      kind: 'insight',
      year: '2026',
      month: '03',
      monthKey: '2026-03',
      slug: 'weekend-pattern-2026-03',
    });

    expect(svg).toContain('Sin datos ahora');
    expect(svg).not.toContain('Patrón de prueba');
  });

  it('oculta tipos desactivados por configuración', async () => {
    vi.stubEnv('INSIGHTS_DISABLED_TYPES', 'weekend_pattern');
    const config = parseInsightsConfig();
    const key = insightsCatalogCacheKey('zaragoza', '2026-03', config);
    getCachedJsonMock.mockResolvedValue(catalogFixture());

    const svg = await resolveGrowthOgSvg({
      kind: 'insight',
      year: '2026',
      month: '03',
      monthKey: '2026-03',
      slug: 'weekend-pattern-2026-03',
    });

    expect(svg).toContain('Sin datos ahora');
    expect(svg).not.toContain('Patrón de prueba');
    expect(getCachedJsonMock).toHaveBeenCalledWith(key);
  });
});

describe('OG de destino y acontecimiento', () => {
  it('solo sirve destinos publicados en la ciudad growth', async () => {
    fetchStationsMock.mockResolvedValue([
      station({
        id: 'pilar',
        lat: 41.6562964,
        lon: -0.878942,
        capacity: 40,
        bikesAvailable: 12,
        anchorsFree: 28,
      }),
    ]);

    const ok = await resolveGrowthOgSvg({ kind: 'destination', slug: 'plaza-del-pilar' });
    expect(ok).toContain('Plaza del Pilar');
    expect(ok).toContain('12');
    expect(ok).toContain('28');

    const missing = await resolveGrowthOgSvg({ kind: 'destination', slug: 'no-existe' });
    expect(missing).toContain('Sin datos ahora');

    vi.stubEnv('CITY', 'madrid');
    resetInstanceConfig();
    const otherCity = await resolveGrowthOgSvg({ kind: 'destination', slug: 'plaza-del-pilar' });
    expect(otherCity).toContain('Sin datos ahora');
  });

  it('solo sirve acontecimientos del calendario público en la ciudad growth', async () => {
    const ok = await resolveGrowthOgSvg({
      kind: 'event',
      year: 2026,
      yearKey: '2026',
      slug: 'fiestas-del-pilar',
    });
    expect(ok).toContain('Fiestas del Pilar');
    expect(ok).toContain('Fiesta y festival');

    const missing = await resolveGrowthOgSvg({
      kind: 'event',
      year: 2026,
      yearKey: '2026',
      slug: 'evento-inexistente',
    });
    expect(missing).toContain('Sin datos ahora');

    vi.stubEnv('CITY', 'madrid');
    resetInstanceConfig();
    const otherCity = await resolveGrowthOgSvg({
      kind: 'event',
      year: 2026,
      yearKey: '2026',
      slug: 'fiestas-del-pilar',
    });
    expect(otherCity).toContain('Sin datos ahora');
  });
});

describe('coste y alcance de la resolución', () => {
  it('no llama a generadores de informes, análisis de eventos ni regeneración de descubrimientos', async () => {
    const source = readFileSync(
      new URL('../src/lib/growth-og.server.ts', import.meta.url),
      'utf8',
    );
    expect(source).not.toMatch(
      /buildMonthlyReport|buildCityEventAnalysis|getInsightsCatalog\s*\(|getInsightBySlug\s*\(|fetchCachedMonthlyDemandCurve\s*\(/,
    );
    expect(source).not.toContain('HourlyStationStat');
    expect(source).not.toContain('StationStatus');
  });
});
