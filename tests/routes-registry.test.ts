import { serverHandlers } from '@tests/helpers/route-handlers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SITE_URL = 'https://datosbizi.com';
vi.mock('@/lib/insights/catalog', () => ({ getCachedPublicInsights: async () => null }));
const {
  fetchAvailableDataMonthsMock,
  fetchHistoryMetadataMock,
  fetchSharedDatasetSnapshotMock,
  fetchStationsMock,
  fetchStatusMock,
  getDailyMobilityConclusionsMock,
  getDistrictSeoRowsMock,
  getDistrictSlugsFromGeoJsonMock,
  getInsightsLandingDataMock,
  getSeoLandingPageDataMock,
  getStationSeoRowsMock,
  getUtilityLandingDataMock,
} = vi.hoisted(() => ({
  fetchAvailableDataMonthsMock: vi.fn(),
  fetchHistoryMetadataMock: vi.fn(),
  fetchSharedDatasetSnapshotMock: vi.fn(),
  fetchStationsMock: vi.fn(),
  fetchStatusMock: vi.fn(),
  getDailyMobilityConclusionsMock: vi.fn(),
  getDistrictSeoRowsMock: vi.fn(),
  getDistrictSlugsFromGeoJsonMock: vi.fn(),
  getInsightsLandingDataMock: vi.fn(),
  getSeoLandingPageDataMock: vi.fn(),
  getStationSeoRowsMock: vi.fn(),
  getUtilityLandingDataMock: vi.fn(),
}));

vi.mock('@/lib/api', () => ({
  fetchAvailableDataMonths: fetchAvailableDataMonthsMock,
  fetchHistoryMetadata: fetchHistoryMetadataMock,
  fetchSharedDatasetSnapshot: fetchSharedDatasetSnapshotMock,
  fetchStations: fetchStationsMock,
  fetchStatus: fetchStatusMock,
}));

vi.mock('@/lib/seo-districts', () => ({
  getDistrictSeoRows: getDistrictSeoRowsMock,
  getDistrictSlugsFromGeoJson: getDistrictSlugsFromGeoJsonMock,
}));

vi.mock('@/app/_seo/SeoLandingPage', () => ({
  getSeoLandingPageData: getSeoLandingPageDataMock,
}));

vi.mock('@/lib/acquisition-landings', () => ({
  getInsightsLandingData: getInsightsLandingDataMock,
  getUtilityLandingData: getUtilityLandingDataMock,
}));

vi.mock('@/lib/seo-stations', () => ({
  getStationSeoRows: getStationSeoRowsMock,
}));

vi.mock('@/lib/analytics-series', () => ({
  fetchCachedMonthlyDemandCurve: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/mobility-conclusions', () => ({
  getDailyMobilityConclusions: getDailyMobilityConclusionsMock,
}));

vi.mock('server-only', () => ({}));

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('APP_URL', SITE_URL);
  vi.stubEnv('ROBOTS_BASE_URL', SITE_URL);

  fetchAvailableDataMonthsMock.mockReset();
  fetchHistoryMetadataMock.mockReset();
  fetchSharedDatasetSnapshotMock.mockReset();
  fetchStationsMock.mockReset();
  fetchStatusMock.mockReset();
  getDailyMobilityConclusionsMock.mockReset();
  getDistrictSeoRowsMock.mockReset();
  getDistrictSlugsFromGeoJsonMock.mockReset();
  getInsightsLandingDataMock.mockReset();
  getSeoLandingPageDataMock.mockReset();
  getStationSeoRowsMock.mockReset();
  getUtilityLandingDataMock.mockReset();

  fetchSharedDatasetSnapshotMock.mockResolvedValue({
    coverage: {
      totalDays: 90,
      generatedAt: '2026-03-25T10:00:00.000Z',
    },
    lastUpdated: {
      lastSampleAt: '2026-03-25T10:00:00.000Z',
    },
    stats: {
      totalSamples: 1200,
    },
    dataState: 'fresh',
  });
  fetchStatusMock.mockResolvedValue({
    quality: {
      freshness: {
        isFresh: true,
        lastUpdated: '2026-03-25T10:00:00.000Z',
      },
      volume: {
        recentStationCount: 10,
        expectedRange: {
          min: 5,
          max: 300,
        },
      },
    },
    pipeline: {
      totalRowsCollected: 1200,
      healthStatus: 'healthy',
    },
    dataState: 'fresh',
  });
  fetchHistoryMetadataMock.mockResolvedValue({
    coverage: {
      totalDays: 90,
    },
  });
  getUtilityLandingDataMock.mockResolvedValue({
    indexability: { includeInSitemap: true },
  });
  getInsightsLandingDataMock.mockResolvedValue({
    indexability: { includeInSitemap: true },
  });
  getDailyMobilityConclusionsMock.mockResolvedValue({
    payload: {
      generatedAt: '2026-03-31T10:00:00.000Z',
      sourceFirstDay: '2026-03-01',
      sourceLastDay: '2026-03-31',
      totalHistoricalDays: 31,
      activeStations: 10,
      topStationsByDemand: [{}],
      topDistrictsByDemand: [{}],
      highlights: [{}],
    },
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('route registry', () => {
  it('keeps static routes and redirect sources unique and canonical', async () => {
    const {
      CITY_SEGMENTS,
      TOOL_PUBLIC_ROUTE_REGISTRY,
      appRoutes,
      getExactRedirectEntries,
      getIndexablePublicRouteRegistry,
      getStaticPublicRouteRegistry,
      resolveRedirectTarget,
    } = await import('@/lib/routes');

    const staticHrefs = getStaticPublicRouteRegistry().map((entry) => entry.href);
    const indexableHrefs = getIndexablePublicRouteRegistry().map((entry) => entry.href);
    const toolHrefs = TOOL_PUBLIC_ROUTE_REGISTRY.map((entry) => entry.href);
    const redirectEntries = getExactRedirectEntries();
    const redirectSources = redirectEntries.map((entry) => entry.source);

    expect(new Set(staticHrefs).size).toBe(staticHrefs.length);
    expect(new Set(redirectSources).size).toBe(redirectSources.length);

    for (const href of indexableHrefs) {
      expect(resolveRedirectTarget(href)).toBeNull();
    }

    expect(toolHrefs).toContain(appRoutes.beta());
    expect(resolveRedirectTarget(appRoutes.beta())).toBe(appRoutes.biciradar());
    expect(resolveRedirectTarget('/barrios')).toBe(appRoutes.statsBarrios());

    for (const entry of redirectEntries) {
      expect(resolveRedirectTarget(entry.source)).toBe(entry.destination);
      expect(resolveRedirectTarget(entry.destination)).toBeNull();
    }

    for (const city of CITY_SEGMENTS) {
      expect(resolveRedirectTarget(appRoutes.cityRootAlias(city))).toBe(appRoutes.dashboard());
      expect(resolveRedirectTarget(appRoutes.cityDashboardAlias(city))).toBe(
        appRoutes.dashboard()
      );
      expect(resolveRedirectTarget(appRoutes.cityExploreAlias(city))).toBe(
        appRoutes.statsHub()
      );
      expect(resolveRedirectTarget(appRoutes.cityReportsAlias(city))).toBe(
        appRoutes.reports()
      );
      expect(resolveRedirectTarget(appRoutes.cityStatusAlias(city))).toBe(appRoutes.status());
      expect(resolveRedirectTarget(appRoutes.cityHelpAlias(city))).toBe(
        appRoutes.methodology()
      );
      expect(resolveRedirectTarget(appRoutes.cityFlowAlias(city))).toBe(
        appRoutes.dashboardFlow()
      );
    }
  });

  it('points generic landings at their canonical URLs and legacy city URLs straight to them', async () => {
    const { appRoutes, resolveRedirectTarget } = await import('@/lib/routes');

    expect(appRoutes.cuantasEstaciones()).toBe('/cuantas-estaciones-tiene');
    expect(appRoutes.dondeHayBici()).toBe('/donde-hay-bici');
    expect(appRoutes.comoFuncionaBizi()).toBe('/como-funciona');

    expect(resolveRedirectTarget('/cuantas-estaciones-tiene-bizi-zaragoza')).toBe(
      '/cuantas-estaciones-tiene'
    );
    expect(resolveRedirectTarget('/donde-hay-bici-zaragoza')).toBe('/donde-hay-bici');
    expect(resolveRedirectTarget('/como-funciona-bizi-zaragoza')).toBe('/como-funciona');

    for (const canonical of ['/cuantas-estaciones-tiene', '/donde-hay-bici', '/como-funciona']) {
      expect(resolveRedirectTarget(canonical)).toBeNull();
    }
  });

  it('redirects the legacy map URL straight to the dashboard in one hop', async () => {
    const { appRoutes, resolveRedirectTarget } = await import('@/lib/routes');

    expect(resolveRedirectTarget('/mapa-estaciones-bizi-zaragoza')).toBe(appRoutes.dashboard());
    expect(resolveRedirectTarget(appRoutes.dashboard())).toBeNull();
    expect(resolveRedirectTarget('/estadisticas/mapa')).toBeNull();
  });

  it('builds the sitemap from canonical routes only', async () => {
    fetchStationsMock.mockResolvedValue({
      stations: [
        {
          id: '101',
          recordedAt: '2026-03-25T10:00:00.000Z',
        },
      ],
    });
    fetchAvailableDataMonthsMock.mockResolvedValue({
      months: ['2026-03', '2026-02', 'bad-month'],
    });
    getDistrictSeoRowsMock.mockResolvedValue([
      {
        slug: 'centro',
        stationCount: 2,
        topStations: [{ id: '101' }, { id: '102' }],
      },
    ]);
    getStationSeoRowsMock.mockResolvedValue([
      {
        indexability: {
          includeInSitemap: true,
          canonicalPath: '/estaciones/101',
        },
        station: {
          id: '101',
          recordedAt: '2026-03-25T10:00:00.000Z',
        },
      },
    ]);

    const { appRoutes, getIndexablePublicRouteRegistry } = await import('@/lib/routes');

    getSeoLandingPageDataMock.mockImplementation(async (requestedSlug: string) => ({
      config: {
        slug: requestedSlug,
      },
      content: {
        generatedAt: '2026-03-25T10:00:00.000Z',
      },
      indexability: {
        includeInSitemap: true,
        canonicalPath: appRoutes.seoPage(requestedSlug),
      },
    }));

    const { Route } = await import('@/app/sitemap[.]xml');
    const handler = serverHandlers(Route).GET!;

    const response = await handler({ request: new Request('http://localhost/sitemap.xml') });
    const xml = await response.text();
    
    const urlMatches = xml.matchAll(/<loc>([^<]+)<\/loc>/g);
    const urls = new Set<string>();
    for (const match of urlMatches) {
      urls.add(match[1]);
    }

    for (const entry of getIndexablePublicRouteRegistry()) {
      expect(urls.has(`${SITE_URL}${entry.href}`)).toBe(entry.href !== appRoutes.insights());
    }

    expect(urls.has(`${SITE_URL}${appRoutes.reportMonth('2026-03')}`)).toBe(true);
    expect(urls.has(`${SITE_URL}${appRoutes.districtDetail('centro')}`)).toBe(true);
    expect(urls.has(`${SITE_URL}${appRoutes.stationDetail('101')}`)).toBe(true);

    expect(urls.has(`${SITE_URL}${appRoutes.homeAlias()}`)).toBe(false);
    expect(urls.has(`${SITE_URL}${appRoutes.cityDashboardAlias('zaragoza')}`)).toBe(
      false
    );
    expect(urls.has(`${SITE_URL}${appRoutes.helpAlias()}`)).toBe(false);
    expect(urls.has(`${SITE_URL}${appRoutes.dashboardView('operations')}`)).toBe(false);
    expect(urls.has(`${SITE_URL}${appRoutes.dashboardStation('101')}`)).toBe(false);
    expect(urls.has(`${SITE_URL}${appRoutes.compare()}`)).toBe(false);
    expect(urls.has(`${SITE_URL}${appRoutes.explore()}`)).toBe(false);
    expect(urls.has(`${SITE_URL}${appRoutes.beta()}`)).toBe(false);
    expect(urls.has(`${SITE_URL}/cuantas-estaciones-tiene`)).toBe(true);
    expect(urls.has(`${SITE_URL}/donde-hay-bici`)).toBe(true);
    expect(urls.has(`${SITE_URL}/como-funciona`)).toBe(true);
    expect(urls.has(`${SITE_URL}/cuantas-estaciones-tiene-bizi-zaragoza`)).toBe(false);
    expect(urls.has(`${SITE_URL}/donde-hay-bici-zaragoza`)).toBe(false);
    expect(urls.has(`${SITE_URL}/como-funciona-bizi-zaragoza`)).toBe(false);
  });
});
