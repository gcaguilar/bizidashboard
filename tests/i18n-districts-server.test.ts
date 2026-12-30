import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DistrictProfileModel } from '@/lib/district-reliability';

const { getDistrictSeoSnapshotMock, loadDistrictProfileAnalyticsMock } =
  vi.hoisted(() => ({
    getDistrictSeoSnapshotMock: vi.fn(),
    loadDistrictProfileAnalyticsMock: vi.fn(),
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

vi.mock('@/lib/seo-districts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/seo-districts')>();
  return {
    ...actual,
    getDistrictSeoSnapshot: getDistrictSeoSnapshotMock,
  };
});

vi.mock('@/lib/district-reliability-server', () => ({
  loadDistrictProfileAnalytics: loadDistrictProfileAnalyticsMock,
}));

const rows = [
  {
    slug: 'centro',
    name: 'Centro',
    stationCount: 2,
    bikesAvailable: 10,
    anchorsFree: 20,
    capacity: 40,
    avgTurnover: 100,
    avgAvailabilityRisk: 4,
    topStations: [],
  },
  {
    slug: 'delicias',
    name: 'Delicias',
    stationCount: 1,
    bikesAvailable: 5,
    anchorsFree: 5,
    capacity: 20,
    avgTurnover: 60,
    avgAvailabilityRisk: 6,
    topStations: [],
  },
  {
    slug: 'aljaferia',
    name: 'Aljafería',
    stationCount: 1,
    bikesAvailable: 4,
    anchorsFree: 6,
    capacity: 10,
    avgTurnover: 30,
    avgAvailabilityRisk: 2,
    topStations: [],
  },
];

const snapshot = {
  rows,
  generatedAt: '2026-12-30T10:00:00.000Z',
  recordedAt: '2026-12-30T10:00:00.000Z',
  dataState: 'ok' as const,
  districtCollectionAvailable: true,
};

const analytics = {
  slug: 'centro',
  name: 'Centro',
  dataState: 'ok',
  generatedAt: '2026-12-30T10:00:00.000Z',
  recordedAt: '2026-12-30T10:00:00.000Z',
} as DistrictProfileModel;

beforeEach(() => {
  vi.clearAllMocks();
  getDistrictSeoSnapshotMock.mockResolvedValue(snapshot);
  loadDistrictProfileAnalyticsMock.mockResolvedValue(analytics);
});

describe('district server loaders i18n', () => {
  it('keeps legacy string detail calls in Spanish and accepts locale objects', async () => {
    const { getPublicDistrictPageData } = await import('@/server-functions/seo-details');

    const legacy = (await getPublicDistrictPageData({ data: 'centro' })) as {
      district: { slug: string } | null;
      locale: string;
    };
    expect(legacy.district?.slug).toBe('centro');
    expect(legacy.locale).toBe('es');
    expect(loadDistrictProfileAnalyticsMock).toHaveBeenCalledWith({
      rows,
      districtSlug: 'centro',
    });

    loadDistrictProfileAnalyticsMock.mockClear();
    const english = (await getPublicDistrictPageData({
      data: { slug: 'centro', locale: 'en' },
    })) as { district: { slug: string } | null; locale: string };
    expect(english.district?.slug).toBe('centro');
    expect(english.locale).toBe('en');
    expect(loadDistrictProfileAnalyticsMock).toHaveBeenCalledWith({
      rows,
      districtSlug: 'centro',
      locale: 'en',
    });
  });

  it('localizes district data-source errors when the request is English', async () => {
    getDistrictSeoSnapshotMock.mockResolvedValue({
      ...snapshot,
      rows: [],
      dataState: 'error',
    });
    const { getPublicDistrictPageData } = await import('@/server-functions/seo-details');

    await expect(
      getPublicDistrictPageData({ data: { slug: 'centro', locale: 'en' } }),
    ).rejects.toThrow('Could not load district data');
    await expect(
      getPublicDistrictPageData({ data: 'centro' }),
    ).rejects.toThrow('No se pudieron cargar los datos de barrios');
  });

  it('serves an English hub payload from district rows without Spanish copy', async () => {
    const { getPublicDistrictHubPageData } = await import('@/server-functions/seo-details');

    const english = (await getPublicDistrictHubPageData({
      data: { locale: 'en' },
    })) as {
      config: { title: string; description: string; heroKicker: string; cadenceLabel: string };
      content: {
        summary: string;
        stats: Array<{ label: string; detail: string }>;
        sectionTitle: string;
        sectionItems: Array<{ title: string; detail: string }>;
      };
      indexability: { indexable: boolean };
    };

    expect(english.config.title).toContain('Districts in Zaragoza');
    expect(english.config.heroKicker).toBe('District comparison');
    expect(english.config.cadenceLabel).toBe('Daily update');
    expect(english.content.stats[0]?.label).toBe('Districts with data');
    expect(english.content.sectionTitle).toBe('Featured districts');
    expect(english.content.sectionItems).toHaveLength(3);
    expect(english.content.sectionItems[0]?.title).toBe('1. Centro');
    expect(english.content.sectionItems[0]?.detail).toContain('stations');
    expect(english.content.sectionItems[0]?.detail).toContain('on average');
    expect(english.indexability.indexable).toBe(true);

    const payload = JSON.stringify(english);
    for (const fragment of [
      'Barrios con datos',
      'Barrios destacados',
      'Estaciones en total',
      'Bicis agregadas',
      'Comparativa por barrios',
      'Actualización diaria',
      'estaciones',
      'bicis disponibles',
    ]) {
      expect(payload, fragment).not.toContain(fragment);
    }
  });

  it('keeps Spanish hub copy by default and requires enough rows for indexing', async () => {
    const { getPublicDistrictHubPageData } = await import('@/server-functions/seo-details');

    const spanish = (await getPublicDistrictHubPageData({ data: {} })) as {
      content: { stats: Array<{ label: string }>; sectionTitle: string };
      indexability: { indexable: boolean };
    };
    expect(spanish.content.stats[0]?.label).toBe('Barrios con datos');
    expect(spanish.content.sectionTitle).toBe('Barrios destacados');
    expect(spanish.indexability.indexable).toBe(true);

    getDistrictSeoSnapshotMock.mockResolvedValue({
      ...snapshot,
      rows: rows.slice(0, 2),
    });
    const thin = (await getPublicDistrictHubPageData({
      data: { locale: 'en' },
    })) as { indexability: { indexable: boolean } };
    expect(thin.indexability.indexable).toBe(false);
  });
});
