import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StationSnapshot } from '@/lib/api-types';

const fetchStationsMock = vi.hoisted(() => vi.fn());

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

function station(): StationSnapshot {
  return {
    id: 'pilar',
    name: 'Plaza del Pilar',
    capacity: 20,
    bikesAvailable: 5,
    anchorsFree: 10,
    recordedAt: FRESH_RECORDED_AT,
    lat: 41.6562964,
    lon: -0.878942,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  fetchStationsMock.mockReset();
  fetchStationsMock.mockResolvedValue({
    stations: [station()],
    generatedAt: NOW.toISOString(),
    dataState: 'ok',
  });
});

describe('destinations server loaders i18n', () => {
  it('defaults the index and detail to Spanish and keeps the legacy string detail input', async () => {
    const { getDestinationsIndexData, getDestinationDetailData } = await import(
      '@/server-functions/destinations'
    );

    const index = await getDestinationsIndexData({ data: {} });
    expect(index.items[0]!.destination.name).toBe('Estación Zaragoza-Delicias');
    expect(index.items[0]!.destination.categoryLabel).toBe('Transporte');

    const defaultIndex = await getDestinationsIndexData();
    expect(defaultIndex.items[0]!.destination.name).toBe('Estación Zaragoza-Delicias');

    const detail = await getDestinationDetailData({ data: 'plaza-del-pilar' });
    expect(detail.destination.name).toBe('Plaza del Pilar');
    expect(detail.destination.categoryLabel).toBe('Turismo y casco urbano');
  });

  it('rejects non-canonical and malformed slugs with a real notFound', async () => {
    const { getDestinationDetailData } = await import('@/server-functions/destinations');

    for (const slug of [
      'Plaza del Pilar',
      'PLAZA-DEL-PILAR',
      'plaza--del--pilar',
      'estación-delicias',
      ' plaza-del-pilar ',
      '../plaza-del-pilar',
      'plaza-del-pilar/extra',
      'no-existe',
      '',
    ]) {
      const error = await getDestinationDetailData({ data: { slug, locale: 'es' } }).then(
        () => null,
        (reason: unknown) => reason,
      );
      expect(error, slug).toMatchObject({ isNotFound: true });
    }

    const objectError = await getDestinationDetailData({ data: { locale: 'en' } }).then(
      () => null,
      (reason: unknown) => reason,
    );
    expect(objectError).toMatchObject({ isNotFound: true });
  });

  it('returns English editorial data for index and detail when locale is en', async () => {
    const { getDestinationsIndexData, getDestinationDetailData } = await import(
      '@/server-functions/destinations'
    );

    const index = await getDestinationsIndexData({ data: { locale: 'en' } });
    expect(index.items.map((item) => item.destination.name)).toEqual([
      'Zaragoza-Delicias Station',
      'San Francisco Campus (University of Zaragoza)',
      'Miguel Servet University Hospital',
      'Plaza del Pilar',
      'Parque Grande José Antonio Labordeta',
    ]);
    expect(index.items[0]!.destination.categoryLabel).toBe('Transport');
    expect(index.items[0]!.destination.description).toContain('railway and bus interchange');
    expect(index.items[0]!.destination.sourceNote).toContain('verified against OpenStreetMap');

    const detail = await getDestinationDetailData({
      data: { slug: 'plaza-del-pilar', locale: 'en' },
    });
    expect(detail.destination.name).toBe('Plaza del Pilar');
    expect(detail.destination.categoryLabel).toBe('Tourism and old town');
    expect(detail.destination.description).toContain('Central square of the Casco Histórico');
    expect(detail.destination.sourceNote).toContain('verified against OpenStreetMap');
    expect(detail.destination.slug).toBe('plaza-del-pilar');
    expect(detail.destination.lat).toBe(41.6562964);
  });
});
