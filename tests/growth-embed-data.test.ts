import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getStationSeoRowById: vi.fn(),
  getDistrictSeoRowBySlug: vi.fn(),
  buildMonthlyReport: vi.fn(),
  getCachedPublicInsights: vi.fn(),
  getInsightBySlug: vi.fn(),
  getArchivedInsight: vi.fn(),
}));

vi.mock('@/lib/seo-stations', () => ({
  getStationSeoRowById: mocks.getStationSeoRowById,
}));

vi.mock('@/lib/seo-districts', () => ({
  getDistrictSeoRowBySlug: mocks.getDistrictSeoRowBySlug,
}));

vi.mock('@/lib/monthly-report', () => ({
  buildMonthlyReport: mocks.buildMonthlyReport,
}));

vi.mock('@/lib/insights/catalog', () => ({
  getCachedPublicInsights: mocks.getCachedPublicInsights,
  getInsightBySlug: mocks.getInsightBySlug,
}));

vi.mock('@/lib/insights/archive', () => ({
  getArchivedInsight: mocks.getArchivedInsight,
}));

import {
  loadEmbedDistrict,
  loadEmbedInsight,
  loadEmbedReport,
  loadEmbedStation,
} from '@/lib/embed-data';

function insight(overrides: Record<string, unknown> = {}) {
  return {
    id: 'zaragoza:2026-03:weekend-pattern-2026-03',
    cityId: 'zaragoza',
    slug: 'weekend-pattern-2026-03',
    type: 'weekend_pattern',
    title: 'Patrón de fin de semana',
    summary: 'Resumen del descubrimiento',
    interpretation: 'Lectura prudente',
    methodology: 'Metodología',
    entityType: 'network',
    entityId: 'zaragoza',
    entityName: 'Red de Zaragoza',
    districtSlug: null,
    metric: 'weekend_gap',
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

function catalog(insights: unknown[], overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    cityId: 'zaragoza',
    targetMonthKey: '2026-03',
    generatedAt: '2026-04-05T12:00:00.000Z',
    dataVersion: 'abc',
    methodologyVersion: 'insights-v1',
    insights,
    stats: { total: insights.length, indexable: insights.length, byType: {} },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  mocks.getArchivedInsight.mockResolvedValue({ status: 'not_found' });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('embed public data loaders', () => {
  it('projects only public station fields and builds the public link', async () => {
    mocks.getStationSeoRowById.mockResolvedValue({
      station: {
        id: '101',
        name: 'Plaza <España>',
        bikesAvailable: 8,
        anchorsFree: 12,
        capacity: 20,
        recordedAt: '2026-12-30T10:15:00.000Z',
        ownerEmail: 'private@example.com',
        apiKey: 'secret-key',
      },
      districtName: 'Centro',
      turnover: { turnoverScore: 999 },
    });

    const model = await loadEmbedStation('101');

    expect(model).toMatchObject({
      kind: 'station',
      title: 'Plaza <España>',
      subtitle: 'Barrio: Centro',
      canonicalPath: '/estadisticas/estaciones/101',
      updatedAt: '2026-12-30T10:15:00.000Z',
    });
    expect(model?.stats?.map((stat) => [stat.label, stat.value])).toEqual([
      ['Bicis disponibles', '8'],
      ['Huecos libres', '12'],
      ['Capacidad', '20'],
      ['Ocupación', '40%'],
    ]);
    expect(JSON.stringify(model)).not.toContain('private@example.com');
    expect(JSON.stringify(model)).not.toContain('secret-key');
    expect(await loadEmbedStation('')).toBeNull();
    expect(await loadEmbedStation('../secret')).toBeNull();
  });

  it('returns null for unknown stations and districts', async () => {
    mocks.getStationSeoRowById.mockResolvedValue(null);
    mocks.getDistrictSeoRowBySlug.mockResolvedValue(null);
    await expect(loadEmbedStation('missing')).resolves.toBeNull();
    await expect(loadEmbedDistrict('missing')).resolves.toBeNull();
  });

  it('projects public district aggregates', async () => {
    mocks.getDistrictSeoRowBySlug.mockResolvedValue({
      slug: 'centro',
      name: 'Centro',
      stationCount: 4,
      bikesAvailable: 22,
      anchorsFree: 31,
      capacity: 80,
      avgTurnover: 12.34,
      avgAvailabilityRisk: 2.1,
      topStations: [{ stationName: 'Privada', secret: 'x' }],
      privateToken: 'keep-out',
    });

    const model = await loadEmbedDistrict('centro');

    expect(model).toMatchObject({
      kind: 'district',
      title: 'Centro',
      canonicalPath: '/estadisticas/barrios/centro',
    });
    expect(model?.stats?.map((stat) => [stat.label, stat.value])).toEqual([
      ['Estaciones', '4'],
      ['Bicis disponibles', '22'],
      ['Huecos libres', '31'],
      ['Índice de actividad medio', '12,3'],
      ['Riesgo de disponibilidad', '2,1'],
    ]);
    expect(JSON.stringify(model)).not.toContain('keep-out');
    expect(JSON.stringify(model)).not.toContain('Privada');
  });

  it('loads monthly reports with public headline data and rejects invalid months', async () => {
    mocks.buildMonthlyReport.mockResolvedValue({
      monthKey: '2026-03',
      hasReport: true,
      generatedAt: '2026-04-02T02:10:00.000Z',
      coverage: { coveredDays: 31, expectedDays: 31, label: 'periodo completo' },
      headline: {
        demandScore: 1234.5,
        avgOccupancy: 0.512,
        activeStations: 120.2,
      },
      balance: { headline: 'Marzo estable', detail: 'Detalle interno' },
      summary: 'Resumen público del mes.',
      internalNotes: 'do-not-leak',
    });

    const model = await loadEmbedReport('2026-03');

    expect(model).toMatchObject({
      kind: 'report',
      title: 'Informe marzo de 2026',
      canonicalPath: '/informes/2026-03',
      updatedAt: '2026-04-02T02:10:00.000Z',
      summary: 'Marzo estable. Resumen público del mes.',
    });
    expect(model?.stats?.map((stat) => [stat.label, stat.value])).toEqual([
      ['Índice de actividad', '1235'],
      ['Ocupación media', '51%'],
      ['Estaciones activas', '120'],
      ['Cobertura', '31/31'],
    ]);
    expect(JSON.stringify(model)).not.toContain('do-not-leak');
    expect(await loadEmbedReport('2026-13')).toBeNull();
    expect(mocks.buildMonthlyReport).toHaveBeenCalledTimes(1);
  });

  it('shows an explicit empty report state without inventing figures', async () => {
    mocks.buildMonthlyReport.mockResolvedValue({
      monthKey: '2025-01',
      hasReport: false,
      generatedAt: '2026-04-02T02:10:00.000Z',
      coverage: { coveredDays: 0, expectedDays: 31, label: 'sin datos' },
      headline: {
        demandScore: 0,
        avgOccupancy: 0,
        activeStations: 0,
      },
      balance: { headline: '', detail: '' },
      summary: '',
    });

    const model = await loadEmbedReport('2025-01');
    expect(model?.stats).toEqual([]);
    expect(model?.badge).toBe('Sin datos suficientes');
    expect(model?.summary).toContain('Todavía no hay datos suficientes');
  });

  it('serves only cached public published indexable insights', async () => {
    const publicInsight = insight();
    mocks.getCachedPublicInsights.mockResolvedValue(catalog([publicInsight]));

    const model = await loadEmbedInsight('weekend-pattern-2026-03');

    expect(model).toMatchObject({
      kind: 'insight',
      title: 'Patrón de fin de semana',
      subtitle: 'Red de Zaragoza',
      badge: 'Patrón de fin de semana',
      canonicalPath: '/descubre/2026/03/weekend-pattern-2026-03',
      updatedAt: '2026-04-05T12:00:00.000Z',
    });
    expect(model?.stats?.[0]).toMatchObject({ label: 'Valor', value: '100' });
    expect(model?.stats?.[1]?.value).toBe('-50%');
    expect(JSON.stringify(model)).not.toContain('methodologyVersion');
    expect(mocks.getInsightBySlug).not.toHaveBeenCalled();

    mocks.getCachedPublicInsights.mockResolvedValue(
      catalog([insight({ slug: 'draft-insight', status: 'draft', indexable: false })]),
    );
    await expect(loadEmbedInsight('draft-insight')).resolves.toBeNull();

    mocks.getCachedPublicInsights.mockResolvedValue(catalog([insight()], { degraded: true }));
    await expect(loadEmbedInsight('weekend-pattern-2026-03')).resolves.toBeNull();
  });

  it('allows an explicit report month lookup for an older insight slug', async () => {
    mocks.getInsightBySlug.mockResolvedValue({
      catalog: catalog([insight()]),
      insight: insight(),
    });

    const model = await loadEmbedInsight('weekend-pattern-2026-03', { monthKey: '2026-03' });

    expect(mocks.getInsightBySlug).toHaveBeenCalledWith({
      slug: 'weekend-pattern-2026-03',
      monthKey: '2026-03',
    });
    expect(model?.canonicalPath).toBe('/descubre/2026/03/weekend-pattern-2026-03');

    mocks.getInsightBySlug.mockResolvedValue({
      catalog: catalog([insight({ indexable: false })]),
      insight: insight({ indexable: false }),
    });
    await expect(
      loadEmbedInsight('weekend-pattern-2026-03', { monthKey: '2026-03' }),
    ).resolves.toBeNull();
    await expect(loadEmbedInsight('')).resolves.toBeNull();
  });

  it('hides retired or disabled insights even when they remain in the cached catalog', async () => {
    const publicInsight = insight();
    mocks.getCachedPublicInsights.mockResolvedValue(catalog([publicInsight]));
    mocks.getArchivedInsight.mockResolvedValue({
      status: 'retired',
      retiredAt: '2026-04-06T12:00:00.000Z',
      reason: 'Solicitud de retirada',
    });
    await expect(loadEmbedInsight('weekend-pattern-2026-03')).resolves.toBeNull();

    mocks.getInsightBySlug.mockResolvedValue({
      catalog: catalog([publicInsight]),
      insight: publicInsight,
    });
    await expect(
      loadEmbedInsight('weekend-pattern-2026-03', { monthKey: '2026-03' }),
    ).resolves.toBeNull();

    mocks.getArchivedInsight.mockResolvedValue({ status: 'not_found' });
    vi.stubEnv('INSIGHTS_DISABLED_TYPES', 'weekend_pattern');
    await expect(loadEmbedInsight('weekend-pattern-2026-03')).resolves.toBeNull();
    await expect(
      loadEmbedInsight('weekend-pattern-2026-03', { monthKey: '2026-03' }),
    ).resolves.toBeNull();
  });
});
