import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DistrictSeoRow } from '@/lib/seo-districts';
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

vi.mock('@/lib/seo-districts', () => ({
  getDistrictSeoSnapshot: getDistrictSeoSnapshotMock,
}));

vi.mock('@/lib/district-reliability-server', () => ({
  loadDistrictProfileAnalytics: loadDistrictProfileAnalyticsMock,
}));

const row: DistrictSeoRow = {
  slug: 'centro',
  name: 'Centro',
  stationCount: 1,
  bikesAvailable: 5,
  anchorsFree: 5,
  capacity: 20,
  avgTurnover: 80,
  avgAvailabilityRisk: 3,
  topStations: [],
};

const analytics = {
  slug: 'centro',
  name: 'Centro',
  dataState: 'ok',
  generatedAt: '2026-12-30T10:00:00.000Z',
  recordedAt: '2026-12-30T10:00:00.000Z',
} as DistrictProfileModel;

const snapshot = {
  rows: [row],
  generatedAt: '2026-12-30T10:00:00.000Z',
  recordedAt: '2026-12-30T10:00:00.000Z',
  dataState: 'ok' as const,
  districtCollectionAvailable: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  getDistrictSeoSnapshotMock.mockResolvedValue(snapshot);
  loadDistrictProfileAnalyticsMock.mockResolvedValue(analytics);
});

describe('getPublicDistrictPageData', () => {
  it('adds the extended district analytics and propagates freshness metadata', async () => {
    const { getPublicDistrictPageData } = await import('@/server-functions/seo-details');
    const data = await getPublicDistrictPageData({ data: 'centro' }) as {
      district: DistrictSeoRow | null;
      districts: DistrictSeoRow[];
      analytics: DistrictProfileModel | null;
      dataState: string;
      generatedAt: string | null;
      recordedAt: string | null;
    };

    expect(data.district?.slug).toBe('centro');
    expect(data.districts).toHaveLength(1);
    expect(data.analytics).toBe(analytics);
    expect(data.dataState).toBe('ok');
    expect(data.generatedAt).toBe('2026-12-30T10:00:00.000Z');
    expect(data.recordedAt).toBe('2026-12-30T10:00:00.000Z');
    expect(loadDistrictProfileAnalyticsMock).toHaveBeenCalledWith({
      rows: [row],
      districtSlug: 'centro',
    });
  });

  it('returns a missing district for 404 without running the analytics loader', async () => {
    const { getPublicDistrictPageData } = await import('@/server-functions/seo-details');
    const data = await getPublicDistrictPageData({ data: 'inexistente' }) as {
      district: DistrictSeoRow | null;
      analytics: DistrictProfileModel | null;
    };

    expect(data.district).toBeNull();
    expect(data.analytics).toBeNull();
    expect(loadDistrictProfileAnalyticsMock).not.toHaveBeenCalled();
  });

  it('keeps the district sheet renderable and marks partial when analytics degrades', async () => {
    loadDistrictProfileAnalyticsMock.mockRejectedValue(new Error('aggregates unavailable'));
    const { getPublicDistrictPageData } = await import('@/server-functions/seo-details');
    const data = await getPublicDistrictPageData({ data: 'centro' }) as {
      district: DistrictSeoRow | null;
      analytics: DistrictProfileModel | null;
      dataState: string;
    };

    expect(data.district?.slug).toBe('centro');
    expect(data.analytics).toBeNull();
    expect(data.dataState).toBe('partial');
  });

  it('separates a data-source failure from an unknown district', async () => {
    getDistrictSeoSnapshotMock.mockResolvedValue({ ...snapshot, rows: [], dataState: 'error' });
    const { getPublicDistrictPageData } = await import('@/server-functions/seo-details');

    await expect(
      getPublicDistrictPageData({ data: 'centro' }),
    ).rejects.toThrow('No se pudieron cargar los datos de barrios');
  });

  it('separates an unavailable district collection from a missing district', async () => {
    getDistrictSeoSnapshotMock.mockResolvedValue({
      ...snapshot,
      rows: [],
      districtCollectionAvailable: false,
    });
    const { getPublicDistrictPageData } = await import('@/server-functions/seo-details');

    await expect(
      getPublicDistrictPageData({ data: 'centro' }),
    ).rejects.toThrow('No se pudieron cargar los datos de barrios');
  });

  it('propagates stale snapshot freshness through the loader', async () => {
    getDistrictSeoSnapshotMock.mockResolvedValue({
      ...snapshot,
      dataState: 'stale',
      recordedAt: '2026-12-30T09:00:00.000Z',
    });
    loadDistrictProfileAnalyticsMock.mockResolvedValue({
      ...analytics,
      dataState: 'stale',
      recordedAt: '2026-12-30T09:00:00.000Z',
    });
    const { getPublicDistrictPageData } = await import('@/server-functions/seo-details');
    const data = await getPublicDistrictPageData({ data: 'centro' }) as {
      dataState: string;
      recordedAt: string | null;
    };

    expect(data.dataState).toBe('stale');
    expect(data.recordedAt).toBe('2026-12-30T09:00:00.000Z');
  });
});
