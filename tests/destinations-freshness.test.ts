import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StationSnapshot } from '@/lib/api-types';
import {
  DESTINATION_DATA_STALE_AFTER_MS,
  buildDestinationFaq,
  compareDestinationStations,
  findDestinationBySlug,
  hasAvailabilityData,
  isDestinationRecordedAtFresh,
  resolveDestinationDataState,
  summarizeAvailability,
  type Destination,
  type NearbyStation,
} from '@/lib/destinations';

const fetchStationsMock = vi.hoisted(() => vi.fn());

it('does not let a fresh station mask an old or future sample in a total', () => {
  const nowMs = Date.parse('2026-03-01T10:00:00Z');
  const recordedAt = new Date(nowMs).toISOString();
  for (const other of ['2026-03-01T09:30:00Z', '2026-03-02T10:00:00Z', '']) {
    expect(resolveDestinationDataState({
      responseState: 'ok', nowMs, recordedAt,
      nearbyStations: [{ recordedAt }, { recordedAt: other }],
    })).toBe('stale');
  }
});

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
  fetchCachedStationHourlyProfiles: vi.fn().mockResolvedValue([]),
  fetchCachedStationDailyDemand: vi.fn().mockResolvedValue([]),
}));

const NOW = new Date('2026-12-30T12:00:00.000Z');
const FRESH_RECORDED_AT = '2026-12-30T11:58:00.000Z';
const STALE_RECORDED_AT = new Date(
  NOW.getTime() - DESTINATION_DATA_STALE_AFTER_MS - 60_000,
).toISOString();

function station(overrides: Partial<StationSnapshot> & Pick<StationSnapshot, 'id' | 'lat' | 'lon'>): StationSnapshot {
  return {
    name: overrides.id,
    capacity: 20,
    bikesAvailable: 5,
    anchorsFree: 10,
    recordedAt: FRESH_RECORDED_AT,
    ...overrides,
  };
}

const pilar = findDestinationBySlug('plaza-del-pilar')!;

function stationNearDestination(overrides: Partial<StationSnapshot> = {}): StationSnapshot {
  return station({
    id: 'cercana',
    name: 'Plaza Cercana',
    lat: pilar.lat,
    lon: pilar.lon,
    ...overrides,
  });
}

function nearby(stationOverrides: Partial<StationSnapshot> = {}): NearbyStation {
  return {
    ...stationNearDestination(stationOverrides),
    distanceMeters: 25,
  };
}

function faqInput(overrides: {
  stations?: NearbyStation[];
  recordedAt?: string | null;
  dataState?: 'ok' | 'partial' | 'stale' | 'empty' | 'no_coverage' | 'error';
  stationDataAvailable?: boolean;
} = {}) {
  const nearbyStations = overrides.stations ?? [
    nearby({ id: 'a', name: 'Alfa', bikesAvailable: 10, anchorsFree: 13 }),
  ];
  return {
    destination: pilar as Destination,
    nearbyStations,
    nearestStation: nearbyStations[0] ?? null,
    availability: summarizeAvailability(nearbyStations),
    bestTimes: { state: 'empty' as const, hours: [], bestForBikes: [], bestForAnchors: [] },
    stationDataAvailable: overrides.stationDataAvailable,
    dataState: overrides.dataState,
    recordedAt: overrides.recordedAt,
    nowMs: NOW.getTime(),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  fetchStationsMock.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('destination freshness thresholds', () => {
  it('reuses the existing 10 minute freshness threshold and rejects missing or invalid timestamps', () => {
    expect(DESTINATION_DATA_STALE_AFTER_MS).toBe(10 * 60_000);
    expect(
      isDestinationRecordedAtFresh(
        new Date(NOW.getTime() - DESTINATION_DATA_STALE_AFTER_MS).toISOString(),
        NOW.getTime(),
      ),
    ).toBe(true);
    expect(
      isDestinationRecordedAtFresh(
        new Date(NOW.getTime() - DESTINATION_DATA_STALE_AFTER_MS - 1).toISOString(),
        NOW.getTime(),
      ),
    ).toBe(false);
    expect(isDestinationRecordedAtFresh(null, NOW.getTime())).toBe(false);
    expect(isDestinationRecordedAtFresh('no-es-una-fecha', NOW.getTime())).toBe(false);
  });

  it('marks data stale when responseState is ok but recordedAt is old or absent', () => {
    expect(
      resolveDestinationDataState({
        responseState: 'ok',
        recordedAt: STALE_RECORDED_AT,
        hasStations: true,
        nowMs: NOW.getTime(),
      }),
    ).toBe('stale');
    expect(
      resolveDestinationDataState({
        responseState: 'ok',
        recordedAt: null,
        hasStations: true,
        nowMs: NOW.getTime(),
      }),
    ).toBe('stale');
    expect(
      resolveDestinationDataState({
        responseState: 'stale',
        recordedAt: FRESH_RECORDED_AT,
        hasStations: true,
        nowMs: NOW.getTime(),
      }),
    ).toBe('stale');
    expect(
      resolveDestinationDataState({
        responseState: 'error',
        recordedAt: FRESH_RECORDED_AT,
        hasStations: true,
        nowMs: NOW.getTime(),
      }),
    ).toBe('error');
    expect(
      resolveDestinationDataState({
        responseState: 'ok',
        recordedAt: FRESH_RECORDED_AT,
        hasStations: true,
        nowMs: NOW.getTime(),
      }),
    ).toBe('ok');
  });
});

describe('missing availability values are not turned into zeros', () => {
  const missing = nearby({
    bikesAvailable: undefined as unknown as number,
    anchorsFree: undefined as unknown as number,
    capacity: undefined as unknown as number,
  });

  it('does not count unknown values as empty or full stations', () => {
    expect(hasAvailabilityData([missing])).toBe(false);
    expect(summarizeAvailability([missing])).toMatchObject({
      stationCount: 1,
      bikesAvailable: 0,
      anchorsFree: 0,
      capacity: 0,
      emptyStations: 0,
      fullStations: 0,
      stationsWithBikes: 0,
      stationsWithAnchors: 0,
    });
  });

  it('keeps comparison fields empty instead of declaring zero bikes or anchors', () => {
    const comparison = compareDestinationStations([missing]);
    expect(comparison.mostBikesStationId).toBeNull();
    expect(comparison.mostAnchorsStationId).toBeNull();
    expect(comparison.averageBikes).toBeNull();
    expect(comparison.averageAnchors).toBeNull();
  });

  it('does not claim zero bikes or zero anchors in the FAQ', () => {
    const faq = buildDestinationFaq(faqInput({ stations: [missing] }));
    expect(faq[1]!.answer).toContain('No hay datos de disponibilidad');
    expect(faq[1]!.answer).not.toContain('0 bicis');
    expect(faq[1]!.answer).not.toContain('0 huecos');
  });
});

describe('destination FAQ freshness', () => {
  it('never presents stale availability as current', () => {
    const faq = buildDestinationFaq(
      faqInput({
        stations: [nearby({ id: 'a', name: 'Alfa', recordedAt: STALE_RECORDED_AT, bikesAvailable: 10 })],
        recordedAt: STALE_RECORDED_AT,
      }),
    );

    expect(faq[0]!.answer).toContain('no están actualizados');
    expect(faq[0]!.answer).not.toContain('Ahora mismo');
    expect(faq[1]!.answer).toContain('desactualizados');
    expect(faq[1]!.answer).not.toContain('10 bicis');
    expect(faq[3]!.answer).toContain('no están actualizados');
  });

  it('treats response dataState stale/error as non-current even with fresh timestamps', () => {
    const staleFaq = buildDestinationFaq(
      faqInput({ dataState: 'stale', recordedAt: FRESH_RECORDED_AT }),
    );
    expect(staleFaq[1]!.answer).toContain('desactualizados');
    expect(staleFaq[1]!.answer).not.toContain('10 bicis');

    const errorFaq = buildDestinationFaq(
      faqInput({ dataState: 'error', recordedAt: FRESH_RECORDED_AT }),
    );
    expect(errorFaq[1]!.answer).toContain('No hay datos de disponibilidad');
    expect(errorFaq[1]!.answer).not.toContain('10 bicis');
    expect(errorFaq[1]!.answer).not.toContain('0 bicis');
  });
});

describe('destination server loaders propagate dataState and recordedAt freshness', () => {
  it('propagates response.dataState stale and old recordedAt to index and detail', async () => {
    const freshStation = stationNearDestination({ recordedAt: STALE_RECORDED_AT });
    fetchStationsMock.mockResolvedValue({
      stations: [freshStation],
      generatedAt: NOW.toISOString(),
      dataState: 'stale',
    });

    const { getDestinationsIndexData, getDestinationDetailData } = await import(
      '@/server-functions/destinations'
    );
    const index = await getDestinationsIndexData();
    expect(index.dataState).toBe('stale');
    expect(index.recordedAt).toBe(STALE_RECORDED_AT);
    expect(index.items.every((item) => item.dataState === 'stale')).toBe(true);

    const detail = await getDestinationDetailData({ data: pilar.slug });
    expect(detail.dataState).toBe('stale');
    expect(detail.recordedAt).toBe(STALE_RECORDED_AT);
  });

  it('marks ok response stale when recordedAt is older than the threshold', async () => {
    fetchStationsMock.mockResolvedValue({
      stations: [stationNearDestination({ recordedAt: STALE_RECORDED_AT })],
      generatedAt: NOW.toISOString(),
      dataState: 'ok',
    });

    const { getDestinationDetailData } = await import('@/server-functions/destinations');
    const detail = await getDestinationDetailData({ data: pilar.slug });
    expect(detail.dataState).toBe('stale');
    expect(detail.recordedAt).toBe(STALE_RECORDED_AT);
  });

  it('reports error on fetch failure without inventing availability', async () => {
    fetchStationsMock.mockRejectedValue(new Error('network down'));

    const { getDestinationsIndexData, getDestinationDetailData } = await import(
      '@/server-functions/destinations'
    );
    const index = await getDestinationsIndexData();
    expect(index.dataState).toBe('error');
    expect(index.stationDataAvailable).toBe(false);
    expect(index.recordedAt).toBeNull();
    expect(index.items.every((item) => item.dataState === 'error')).toBe(true);

    const detail = await getDestinationDetailData({ data: pilar.slug });
    expect(detail.dataState).toBe('error');
    expect(detail.stationDataAvailable).toBe(false);
    expect(detail.recordedAt).toBeNull();
  });

  it('keeps ok state for fresh station data', async () => {
    const freshStation = stationNearDestination({ recordedAt: FRESH_RECORDED_AT });
    fetchStationsMock.mockResolvedValue({
      stations: [freshStation],
      generatedAt: NOW.toISOString(),
      dataState: 'ok',
    });

    const { getDestinationDetailData } = await import('@/server-functions/destinations');
    const detail = await getDestinationDetailData({ data: pilar.slug });
    expect(detail.dataState).toBe('ok');
    expect(detail.recordedAt).toBe(FRESH_RECORDED_AT);
    expect(detail.stationDataAvailable).toBe(true);
  });
});
