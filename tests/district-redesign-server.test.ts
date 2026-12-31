import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DistrictSeoRow } from '@/lib/seo-districts';
import type { DistrictProfileModel } from '@/lib/district-reliability';

const { getDistrictSeoSnapshotMock, loadDistrictProfileAnalyticsMock } = vi.hoisted(() => ({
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
      handler: (fn: (context: { data: unknown }) => unknown) => async (options?: { data?: unknown }) =>
        fn({ data: validator(options?.data) }),
    };
    return builder;
  };
  return { createServerFn };
});

vi.mock('@/lib/seo-districts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/seo-districts')>();
  return { ...actual, getDistrictSeoSnapshot: getDistrictSeoSnapshotMock };
});
vi.mock('@/lib/district-reliability-server', () => ({
  loadDistrictProfileAnalytics: loadDistrictProfileAnalyticsMock,
}));

const station = {
  stationId: 's1',
  stationName: 'Plaza Mayor',
  bikesAvailable: 4,
  anchorsFree: 6,
  capacity: 10,
  turnoverScore: 50,
  availabilityRisk: 2,
  lat: 41.65,
  lon: -0.88,
  recordedAt: '2026-12-30T11:58:00.000Z',
  turnoverAvailable: true,
  availabilityAvailable: true,
};

const rows: DistrictSeoRow[] = [
  {
    slug: 'centro',
    name: 'Centro',
    stationCount: 1,
    bikesAvailable: 4,
    anchorsFree: 6,
    capacity: 10,
    avgTurnover: 50,
    avgAvailabilityRisk: 2,
    topStations: [station],
    stations: [station],
  },
];

const snapshot = {
  rows,
  generatedAt: '2026-12-30T10:00:00.000Z',
  recordedAt: '2026-12-30T11:58:00.000Z',
  dataState: 'ok' as const,
  districtCollectionAvailable: true,
  rankingPeriod: {
    start: '2026-12-01T00:00:00.000Z',
    end: '2026-12-14T00:00:00.000Z',
  },
  totalStationCount: 1,
  assignedStationCount: 1,
};

beforeEach(() => {
  vi.clearAllMocks();
  getDistrictSeoSnapshotMock.mockResolvedValue(snapshot);
  loadDistrictProfileAnalyticsMock.mockResolvedValue({ slug: 'centro' } as DistrictProfileModel);
});

describe('district redesign server payload', () => {
  it('returns full districts, period, coverage and real station coordinates for the hub', async () => {
    const { getPublicDistrictHubPageData } = await import('@/server-functions/seo-details');
    const data = (await getPublicDistrictHubPageData({ data: { locale: 'es' } })) as {
      districts: DistrictSeoRow[];
      mapStations: Array<{ station: { id: string; lat: number }; districtSlug: string }>;
      meta: {
        dataState: string;
        recordedAt: string | null;
        rankingPeriod: { start: string | null; end: string | null } | null;
        totalStationCount: number;
        assignedStationCount: number;
      };
      content: { generatedAt: string };
    };
    expect(data.districts).toHaveLength(1);
    // El directorio compacta las filas y separa las estaciones del mapa.
    expect(data.districts[0]?.stations).toBeUndefined();
    expect(data.districts[0]?.topStations).toEqual([]);
    expect(data.mapStations).toHaveLength(1);
    expect(data.mapStations[0]?.station.id).toBe('s1');
    expect(data.mapStations[0]?.station.lat).toBe(41.65);
    expect(JSON.stringify(data.districts)).not.toContain('Plaza Mayor');
    expect(data.meta).toMatchObject({
      dataState: 'ok',
      recordedAt: '2026-12-30T11:58:00.000Z',
      totalStationCount: 1,
      assignedStationCount: 1,
      rankingPeriod: snapshot.rankingPeriod,
    });
    expect(data.content.generatedAt).toBe('2026-12-30T10:00:00.000Z');
  });

  it('returns the district station census and analytics for the sheet', async () => {
    const { getPublicDistrictPageData } = await import('@/server-functions/seo-details');
    const data = (await getPublicDistrictPageData({
      data: { slug: 'centro', locale: 'en' },
    })) as {
      district: DistrictSeoRow;
      districts: DistrictSeoRow[];
      analytics: DistrictProfileModel;
      locale: string;
    };
    expect(data.district.stations).toHaveLength(1);
    expect(data.districts[0]?.stations).toBeUndefined();
    expect(data.analytics).toEqual({ slug: 'centro' });
    expect(data.locale).toBe('en');
  });
});
