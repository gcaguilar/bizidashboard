import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StationSnapshot } from '@/lib/api-types';

const fetchStationsMock = vi.hoisted(() => vi.fn());
const hourlyProfilesMock = vi.hoisted(() => vi.fn());
const dailyDemandMock = vi.hoisted(() => vi.fn());
const districtSeoRowsMock = vi.hoisted(() => vi.fn());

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

vi.mock('@/lib/api', () => ({
  fetchStations: fetchStationsMock,
}));

vi.mock('@/lib/analytics-series', () => ({
  fetchCachedStationHourlyProfiles: hourlyProfilesMock,
  fetchCachedStationDailyDemand: dailyDemandMock,
}));

vi.mock('@/lib/seo-districts', () => ({
  getDistrictSeoRows: districtSeoRowsMock,
}));

const NOW = new Date('2026-12-30T12:00:00.000Z');
const FRESH_RECORDED_AT = '2026-12-30T11:58:00.000Z';

function station(): StationSnapshot {
  return {
    id: 'pilar',
    name: 'Plaza del Pilar',
    capacity: 20,
    bikesAvailable: 8,
    anchorsFree: 12,
    recordedAt: FRESH_RECORDED_AT,
    lat: 41.6562964,
    lon: -0.878942,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  fetchStationsMock.mockReset();
  hourlyProfilesMock.mockReset();
  dailyDemandMock.mockReset();
  districtSeoRowsMock.mockReset();
  districtSeoRowsMock.mockResolvedValue([{ slug: 'centro' }, { slug: 'universidad' }]);
  fetchStationsMock.mockResolvedValue({
    stations: [station()],
    generatedAt: NOW.toISOString(),
    dataState: 'ok',
  });
  dailyDemandMock.mockResolvedValue([]);
  hourlyProfilesMock.mockResolvedValue([
    {
      stationId: 'pilar',
      hour: 13,
      avgBikes: 4,
      avgAnchors: 9,
      avgOccupancy: 0.55,
      sampleCount: 12,
      emptyShare: 0.25,
      fullShare: 0.5,
    },
  ]);
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('destination detail risk wiring', () => {
  it('computes per-station risk at the local current hour without altering fresh payload fields', async () => {
    const { getDestinationDetailData } = await import('@/server-functions/destinations');

    const detail = await getDestinationDetailData({
      data: { slug: 'plaza-del-pilar', locale: 'es' },
    });

    expect(detail.dataState).toBe('ok');
    expect(detail.riskHour).toBe(13);
    expect(detail.stationRisks).toEqual([
      {
        stationId: 'pilar',
        hour: 13,
        emptyShare: 0.25,
        fullShare: 0.5,
        sampleCount: 12,
      },
    ]);
    expect(detail.bestTimes.bestForBikes.map((slot) => slot.hour)).toEqual([13]);
    expect(detail.bestTimes.bestForAnchors.map((slot) => slot.hour)).toEqual([13]);
    expect(detail.alternatives).toEqual([]);
  });

  it('returns empty risks when hourly profiles are unavailable', async () => {
    hourlyProfilesMock.mockResolvedValue([]);
    const { getDestinationDetailData } = await import('@/server-functions/destinations');

    const detail = await getDestinationDetailData({ data: 'plaza-del-pilar' });

    expect(detail.stationRisks).toEqual([]);
    expect(detail.riskHour).toBe(13);
    expect(detail.dataState).toBe('ok');
  });
});

describe('destination detail published district link', () => {
  it('omits the district link when the declared district is not in the published census but keeps the district name', async () => {
    const { getDestinationDetailData } = await import('@/server-functions/destinations');

    const detail = await getDestinationDetailData({
      data: { slug: 'plaza-del-pilar', locale: 'es' },
    });

    expect(detail.districtHref).toBeNull();
    expect(detail.destination.districtSlug).toBe('casco-historico');
    expect(detail.destination.districtName).toBe('Casco Histórico');
    expect(districtSeoRowsMock).toHaveBeenCalledTimes(1);
  });

  it('links the district when the published census contains the declared slug', async () => {
    districtSeoRowsMock.mockResolvedValue([
      { slug: 'centro' },
      { slug: 'universidad' },
      { slug: 'casco-historico' },
    ]);
    const { getDestinationDetailData } = await import('@/server-functions/destinations');

    const detail = await getDestinationDetailData({ data: 'plaza-del-pilar' });

    expect(detail.districtHref).toBe('/estadisticas/barrios/casco-historico');
    expect(detail.destination.districtName).toBe('Casco Histórico');
    expect(districtSeoRowsMock).toHaveBeenCalledTimes(1);
  });

  it('omits the link safely if the published census fails and still serves the destination', async () => {
    districtSeoRowsMock.mockRejectedValueOnce(new Error('census unavailable'));
    const { getDestinationDetailData } = await import('@/server-functions/destinations');

    const detail = await getDestinationDetailData({ data: 'estacion-delicias' });

    expect(detail.districtHref).toBeNull();
    expect(detail.destination.districtName).toBe('La Almozara');
    expect(districtSeoRowsMock).toHaveBeenCalledTimes(1);
  });
});
