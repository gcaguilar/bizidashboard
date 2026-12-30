import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  growthCityRef,
  fetchStationsMock,
  fetchAvailableDataMonthsMock,
  getDistrictSeoRowsMock,
  getCachedPublicInsightsMock,
} = vi.hoisted(() => ({
  growthCityRef: { value: true },
  fetchStationsMock: vi.fn(),
  fetchAvailableDataMonthsMock: vi.fn(),
  getDistrictSeoRowsMock: vi.fn(),
  getCachedPublicInsightsMock: vi.fn(),
}));

vi.mock('@/lib/growth-city', () => ({
  isGrowthCity: () => growthCityRef.value,
}));
vi.mock('@/lib/api', () => ({
  fetchStations: fetchStationsMock,
  fetchAvailableDataMonths: fetchAvailableDataMonthsMock,
}));
vi.mock('@/lib/seo-districts', () => ({
  getDistrictSeoRows: getDistrictSeoRowsMock,
  getDistrictSlugsFromGeoJson: vi.fn().mockResolvedValue([]),
}));
vi.mock('@/lib/insights/catalog', () => ({
  getCachedPublicInsights: getCachedPublicInsightsMock,
}));

import { searchGlobalContent } from '@/lib/global-search';

beforeEach(() => {
  growthCityRef.value = true;
  fetchStationsMock.mockReset();
  fetchAvailableDataMonthsMock.mockReset();
  getDistrictSeoRowsMock.mockReset();
  getCachedPublicInsightsMock.mockReset();

  fetchStationsMock.mockResolvedValue({
    stations: [
      {
        id: '101',
        name: 'Plaza España',
        capacity: 20,
        bikesAvailable: 7,
        anchorsFree: 13,
        recordedAt: '2026-12-30T11:58:00.000Z',
        lat: 41.65,
        lon: -0.88,
      },
    ],
    generatedAt: '2026-12-30T12:00:00.000Z',
    dataState: 'ok',
  });
  fetchAvailableDataMonthsMock.mockResolvedValue({
    months: ['2026-12'],
    generatedAt: '2026-12-30T12:00:00.000Z',
  });
  getDistrictSeoRowsMock.mockResolvedValue([
    {
      slug: 'plaza',
      name: 'Plaza',
      stationCount: 2,
      bikesAvailable: 5,
      avgTurnover: 2.5,
      capacity: 40,
      anchorsFree: 20,
      topStations: [],
    },
  ]);
  getCachedPublicInsightsMock.mockResolvedValue(null);
});

describe('global search i18n', () => {
  it('returns localized groups, badges and descriptions in English while keeping stations and districts', async () => {
    const response = await searchGlobalContent('plaza', 6, 'en');
    const group = (id: string) => response.groups.find((entry) => entry.id === id);

    expect(group('stations')?.title).toBe('Stations');
    expect(group('districts')?.title).toBe('Districts');
    expect(group('destinations')?.title).toBe('Destinations');
    expect(group('events')?.title).toBe('Events');
    expect(group('insights')?.title).toBe('Discoveries');
    expect(group('pages')?.title).toBe('Pages and tools');
    expect(group('api')?.title).toBe('API and developers');

    const station = group('stations')?.results.find((result) => result.id === 'station:101');
    expect(station).toMatchObject({ title: 'Plaza España', badge: 'Station' });
    expect(station?.description).toContain('Station 101');

    const district = group('districts')?.results.find(
      (result) => result.id === 'district:plaza',
    );
    expect(district).toMatchObject({ title: 'Plaza', badge: 'District' });
    expect(district?.description).toContain('stations');

    const destination = group('destinations')?.results.find(
      (result) => result.id === 'destination:plaza-del-pilar',
    );
    expect(destination).toMatchObject({
      title: 'Plaza del Pilar',
      badge: 'Destination',
      href: '/destinos/plaza-del-pilar',
    });
    expect(destination?.description).toContain('Central square of the Casco Histórico');
  });

  it('keeps the Spanish response as the default locale', async () => {
    const response = await searchGlobalContent('plaza');
    const group = (id: string) => response.groups.find((entry) => entry.id === id);

    expect(group('stations')?.title).toBe('Estaciones');
    expect(group('destinations')?.title).toBe('Destinos');
    const station = group('stations')?.results.find((result) => result.id === 'station:101');
    expect(station?.description).toContain('Estación 101');
    expect(station?.badge).toBe('Estación');
    const destination = group('destinations')?.results.find(
      (result) => result.id === 'destination:plaza-del-pilar',
    );
    expect(destination?.badge).toBe('Destino');
    expect(destination?.description).toContain('Plaza central del Casco Histórico');
  });

  it('localizes empty group labels in English', async () => {
    const response = await searchGlobalContent('   ', 6, 'en');
    const destinations = response.groups.find((entry) => entry.id === 'destinations');
    expect(destinations?.title).toBe('Destinations');
    expect(destinations?.emptyLabel).toBe('No destinations match this search.');
    expect(destinations?.results).toEqual([]);
  });

  it('hides growth destinations and events outside Zaragoza but keeps insights and local results', async () => {
    growthCityRef.value = false;
    const response = await searchGlobalContent('plaza', 6, 'en');
    const ids = response.groups.map((entry) => entry.id);

    expect(ids).not.toContain('destinations');
    expect(ids).not.toContain('events');
    expect(ids).toContain('insights');
    expect(ids).toContain('stations');
    expect(ids).toContain('districts');

    const station = response.groups
      .find((entry) => entry.id === 'stations')
      ?.results.find((result) => result.id === 'station:101');
    expect(station).toMatchObject({ title: 'Plaza España', badge: 'Station' });

    const pageIds = response.groups
      .find((entry) => entry.id === 'pages')
      ?.results.map((result) => result.id) ?? [];
    expect(pageIds).not.toContain('page:destinations');
    expect(pageIds).not.toContain('page:events');
  });
});
