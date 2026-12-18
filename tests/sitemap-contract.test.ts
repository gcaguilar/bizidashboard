import { serverHandlers } from '@tests/helpers/route-handlers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SITE_URL = 'https://datosbizi.com';
const {
  fetchStationsMock,
  fetchAvailableDataMonthsMock,
  fetchSharedDatasetSnapshotMock,
  fetchStatusMock,
  fetchHistoryMetadataMock,
  getDistrictSeoRowsMock,
  getDistrictSlugsFromGeoJsonMock,
  getStationSeoRowsMock,
  getUtilityLandingDataMock,
  getInsightsLandingDataMock,
  getDailyMobilityConclusionsMock,
  getSeoLandingPageDataMock,
} = vi.hoisted(() => ({
  fetchStationsMock: vi.fn(),
  fetchAvailableDataMonthsMock: vi.fn(),
  fetchSharedDatasetSnapshotMock: vi.fn(),
  fetchStatusMock: vi.fn(),
  fetchHistoryMetadataMock: vi.fn(),
  getDistrictSeoRowsMock: vi.fn(),
  getDistrictSlugsFromGeoJsonMock: vi.fn(),
  getStationSeoRowsMock: vi.fn(),
  getUtilityLandingDataMock: vi.fn(),
  getInsightsLandingDataMock: vi.fn(),
  getDailyMobilityConclusionsMock: vi.fn(),
  getSeoLandingPageDataMock: vi.fn(),
}));

vi.mock('@/lib/api', () => ({
  fetchStations: fetchStationsMock,
  fetchAvailableDataMonths: fetchAvailableDataMonthsMock,
  fetchSharedDatasetSnapshot: fetchSharedDatasetSnapshotMock,
  fetchStatus: fetchStatusMock,
  fetchHistoryMetadata: fetchHistoryMetadataMock,
}));

vi.mock('@/lib/seo-districts', () => ({
  getDistrictSeoRows: getDistrictSeoRowsMock,
  getDistrictSlugsFromGeoJson: getDistrictSlugsFromGeoJsonMock,
}));

vi.mock('@/lib/seo-stations', () => ({
  getStationSeoRows: getStationSeoRowsMock,
}));

vi.mock('@/lib/analytics-series', () => ({
  fetchCachedMonthlyDemandCurve: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/acquisition-landings', () => ({
  getUtilityLandingData: getUtilityLandingDataMock,
  getInsightsLandingData: getInsightsLandingDataMock,
}));

vi.mock('@/lib/mobility-conclusions', () => ({
  getDailyMobilityConclusions: getDailyMobilityConclusionsMock,
}));

vi.mock('@/app/_seo/SeoLandingPage', () => ({
  getSeoLandingPageData: getSeoLandingPageDataMock,
}));

vi.mock('server-only', () => ({}));

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('APP_URL', SITE_URL);
  vi.stubEnv('ROBOTS_BASE_URL', SITE_URL);

  fetchStationsMock.mockReset();
  fetchAvailableDataMonthsMock.mockReset();
  fetchSharedDatasetSnapshotMock.mockReset();
  fetchStatusMock.mockReset();
  fetchHistoryMetadataMock.mockReset();
  getDistrictSeoRowsMock.mockReset();
  getDistrictSlugsFromGeoJsonMock.mockReset();
  getStationSeoRowsMock.mockReset();
  getUtilityLandingDataMock.mockReset();
  getInsightsLandingDataMock.mockReset();
  getDailyMobilityConclusionsMock.mockReset();
  getSeoLandingPageDataMock.mockReset();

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
      volume: {
        recentStationCount: 10,
      },
    },
    pipeline: {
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
  getSeoLandingPageDataMock.mockImplementation(async (slug: string) => ({
    config: { slug },
    content: {
      generatedAt: '2026-03-25T10:00:00.000Z',
    },
    indexability: {
      includeInSitemap: true,
      canonicalPath: `/${slug}`,
    },
  }));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('sitemap contract', () => {
  it('keeps sitemap entries unique, canonical and aligned with route helpers', async () => {
    fetchStationsMock.mockResolvedValue({
      stations: [
        { id: '101', recordedAt: '2026-03-25T10:00:00.000Z' },
        { id: '102', recordedAt: '2026-03-25T10:05:00.000Z' },
      ],
    });
    fetchAvailableDataMonthsMock.mockResolvedValue({
      months: ['2026-03', '2026-02'],
    });
    getDistrictSeoRowsMock.mockResolvedValue([
      {
        slug: 'centro',
        stationCount: 3,
        topStations: [{ id: '101' }, { id: '102' }],
      },
      {
        slug: 'delicias',
        stationCount: 2,
        topStations: [{ id: '201' }, { id: '202' }],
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
      {
        indexability: {
          includeInSitemap: true,
          canonicalPath: '/estaciones/102',
        },
        station: {
          id: '102',
          recordedAt: '2026-03-25T10:05:00.000Z',
        },
      },
    ]);

    const { Route } = await import('@/app/sitemap[.]xml');
    const handler = serverHandlers(Route).GET!;
    const { getIndexablePublicRouteRegistry, resolveRedirectTarget } = await import('@/lib/routes');

    const response = await handler({ request: new Request('http://localhost/sitemap.xml') });
    const xml = await response.text();
    const urlMatches = xml.matchAll(/<loc>([^<]+)<\/loc>/g);
    const urls: string[] = [];
    for (const match of urlMatches) {
      urls.push(match[1]);
    }
    const pathnames = urls.map((url) => new URL(url).pathname);

    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.every((url) => url.startsWith(SITE_URL))).toBe(true);

    for (const pathname of pathnames) {
      expect(resolveRedirectTarget(pathname)).toBeNull();
    }

    for (const entry of getIndexablePublicRouteRegistry()) {
      expect(pathnames).toContain(entry.href);
    }

    expect(pathnames).toContain('/estadisticas/estaciones/101');
    expect(pathnames).toContain('/estadisticas/estaciones/102');
    expect(pathnames).toContain('/informes/2026-03');
    expect(pathnames).toContain('/informes/2026-02');
    expect(pathnames).toContain('/estadisticas/barrios/centro');
    expect(pathnames).toContain('/estadisticas/barrios/delicias');
    // English twins exist only for translated routes; Spanish entries stay as they were.
    expect(pathnames).toContain('/en');
    expect(pathnames).toContain('/en/metodologia');
    expect(pathnames).toContain('/en/estadisticas/estaciones/101');
    expect(pathnames).toContain('/');
    expect(pathnames).toContain('/metodologia');
    expect(pathnames.filter((pathname) => pathname.startsWith('/en')).sort()).toEqual([
      '/en',
      '/en/estadisticas/estaciones/101',
      '/en/estadisticas/estaciones/102',
      '/en/metodologia',
    ]);
    // hreflang annotations: declared namespace, reciprocal sets, absolute URLs, none on Spanish-only routes.
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    const blocks = xml.split('<url>').slice(1);
    const alternatesByLoc = new Map<string, Array<{ hreflang: string; href: string }>>();
    for (const block of blocks) {
      const loc = /<loc>([^<]+)<\/loc>/.exec(block)![1];
      const links = [...block.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)].map(
        (match) => ({ hreflang: match[1], href: match[2] }),
      );
      alternatesByLoc.set(loc, links);
    }
    const sets = [...alternatesByLoc.entries()].filter(([, links]) => links.length > 0);
    expect(sets.map(([loc]) => new URL(loc).pathname).sort()).toEqual(
      pathnames.filter((pathname) => pathname === '/' || pathname === '/metodologia' || pathname.startsWith('/en') || pathname.startsWith('/estadisticas/estaciones/')).sort(),
    );
    for (const [loc, links] of sets) {
      expect(links.map((link) => link.hreflang)).toEqual(['es', 'en', 'x-default']);
      expect(links.every((link) => link.href.startsWith(`${SITE_URL}/`) || link.href === SITE_URL)).toBe(true);
      // every URL of the set lists the whole set, itself included
      expect(links.map((link) => link.href)).toContain(loc === `${SITE_URL}/` ? `${SITE_URL}/` : loc);
      const spanish = links.find((link) => link.hreflang === 'es')!.href;
      const english = links.find((link) => link.hreflang === 'en')!.href;
      expect(links.find((link) => link.hreflang === 'x-default')!.href).toBe(spanish);
      expect([spanish, english]).toContain(loc);
    }
    expect(alternatesByLoc.get(`${SITE_URL}/comparar`) ?? []).toEqual([]);

    expect(pathnames).not.toContain('/inicio');
    expect(pathnames).not.toContain('/zaragoza/dashboard');
    expect(pathnames).not.toContain('/api/docs');
    expect(pathnames).not.toContain('/dashboard/estaciones/101');
    expect(pathnames).not.toContain('/comparar');
    expect(pathnames).not.toContain('/explorar');
  });

  it('excludes disabled feature routes from the sitemap', async () => {
    fetchStationsMock.mockResolvedValue({ stations: [] });
    fetchAvailableDataMonthsMock.mockResolvedValue({ months: [] });
    getDistrictSeoRowsMock.mockResolvedValue([]);
    getStationSeoRowsMock.mockResolvedValue([]);

    const { Route } = await import('@/app/sitemap[.]xml');
    const handler = serverHandlers(Route).GET!;
    const response = await handler({ request: new Request('http://localhost/sitemap.xml') });
    const xml = await response.text();

    expect(xml).not.toContain('<loc>https://datosbizi.com/wrapped</loc>');
    expect(xml).not.toContain('<loc>https://datosbizi.com/mcp</loc>');
    expect(xml).not.toContain('<loc>https://datosbizi.com/biciradar</loc>');
  });

  it('includes feature routes in the sitemap when their flags are enabled', async () => {
    vi.stubEnv('FEATURE_WRAPPED', 'true');
    vi.stubEnv('FEATURE_MCP', 'true');
    vi.stubEnv('FEATURE_BICIRADAR_PROMO', 'true');
    vi.resetModules();
    fetchStationsMock.mockResolvedValue({ stations: [] });
    fetchAvailableDataMonthsMock.mockResolvedValue({ months: [] });
    getDistrictSeoRowsMock.mockResolvedValue([]);
    getStationSeoRowsMock.mockResolvedValue([]);

    const { Route } = await import('@/app/sitemap[.]xml');
    const handler = serverHandlers(Route).GET!;
    const response = await handler({ request: new Request('http://localhost/sitemap.xml') });
    const xml = await response.text();

    expect(xml).toContain('<loc>https://datosbizi.com/wrapped</loc>');
    expect(xml).toContain('<loc>https://datosbizi.com/mcp</loc>');
    expect(xml).toContain('<loc>https://datosbizi.com/biciradar</loc>');
  });

  it('derives the wrapped label from instance config', async () => {
    vi.stubEnv('FEATURE_WRAPPED', 'true');
    vi.stubEnv('BRAND_NAME', 'Mi Observatorio');
    vi.stubEnv('WRAPPED_YEAR', '2031');
    vi.resetModules();

    const { getIndexablePublicRouteRegistry } = await import('@/lib/routes');
    const wrapped = getIndexablePublicRouteRegistry().find((entry) => entry.id === 'wrapped');

    expect(wrapped?.label).toBe('Mi Observatorio Wrapped 2031');
  });
});
