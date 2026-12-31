import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  fetchStations: vi.fn(),
  fetchAvailableDataMonths: vi.fn(),
  getDistrictSeoRows: vi.fn(),
  getCachedPublicInsights: vi.fn(),
}));

vi.mock('@/lib/api', () => ({
  fetchStations: mocks.fetchStations,
  fetchAvailableDataMonths: mocks.fetchAvailableDataMonths,
}));
vi.mock('@/lib/seo-districts', () => ({
  getDistrictSeoRows: mocks.getDistrictSeoRows,
  getDistrictSlugsFromGeoJson: vi.fn().mockResolvedValue([]),
}));
vi.mock('@/lib/insights/catalog', () => ({
  getCachedPublicInsights: mocks.getCachedPublicInsights,
}));

async function searchPages(
  env: Record<string, string | undefined>,
  query = 'a'
): Promise<{ ids: string[]; hrefs: string[] }> {
  vi.unstubAllEnvs();
  vi.stubEnv('CITY', env.CITY ?? 'zaragoza');
  for (const [key, value] of Object.entries(env)) {
    if (key === 'CITY') continue;
    vi.stubEnv(key, value ?? '');
  }
  vi.resetModules();
  const { resetInstanceConfig } = await import('@/lib/instance-config');
  resetInstanceConfig();
  const { searchGlobalContent } = await import('@/lib/global-search');
  const response = await searchGlobalContent(query, 100, 'es');
  const pages = response.groups.find((group) => group.id === 'pages');
  return {
    ids: pages?.results.map((result) => result.id) ?? [],
    hrefs: pages?.results.map((result) => result.href) ?? [],
  };
}

beforeEach(() => {
  mocks.fetchStations.mockResolvedValue({
    stations: [],
    generatedAt: '2026-12-31T10:00:00.000Z',
    dataState: 'no_coverage',
  });
  mocks.fetchAvailableDataMonths.mockResolvedValue({
    months: [],
    generatedAt: '2026-12-31T10:00:00.000Z',
  });
  mocks.getDistrictSeoRows.mockResolvedValue([]);
  mocks.getCachedPublicInsights.mockResolvedValue(null);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('global search page visibility', () => {
  it('shows MCP, BiciRadar, barrios, destinos and eventos on Zaragoza with flags enabled, without duplicate hrefs', async () => {
    const { ids, hrefs } = await searchPages({
      CITY: 'zaragoza',
      FEATURE_MCP: 'true',
      FEATURE_BICIRADAR_PROMO: 'true',
    });

    for (const id of [
      'page:mcp',
      'page:biciradar',
      'page:barrios',
      'page:destinations',
      'page:events',
      'page:stats',
      'page:explore',
      'page:map',
    ]) {
      expect(ids, id).toContain(id);
    }
    expect(hrefs.filter((href) => href === '/biciradar')).toHaveLength(1);
    expect(hrefs.filter((href) => href === '/estadisticas')).toHaveLength(1);
    expect(hrefs.filter((href) => href === '/destinos')).toHaveLength(1);
    expect(hrefs.filter((href) => href === '/eventos')).toHaveLength(1);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('hides MCP, BiciRadar, barrios, destinos and eventos on another city without flags', async () => {
    const { ids, hrefs } = await searchPages({
      CITY: 'madrid',
      FEATURE_MCP: 'false',
      FEATURE_BICIRADAR_PROMO: 'false',
    });

    for (const id of [
      'page:mcp',
      'page:biciradar',
      'page:barrios',
      'page:destinations',
      'page:events',
    ]) {
      expect(ids, id).not.toContain(id);
    }
    for (const href of ['/mcp', '/biciradar', '/estadisticas/barrios', '/destinos', '/eventos']) {
      expect(hrefs, href).not.toContain(href);
    }
    expect(ids).toContain('page:stats');
    expect(ids).toContain('page:explore');
  });

  it('keeps destinos and eventos on Zaragoza while hiding barrios and flag-only pages when their instance disables them', async () => {
    const { ids, hrefs } = await searchPages({
      CITY: 'zaragoza',
      FEATURE_MCP: 'false',
      FEATURE_BICIRADAR_PROMO: 'false',
      DISTRICTS_GEOJSON_URL: '',
    });

    expect(ids).toContain('page:destinations');
    expect(ids).toContain('page:events');
    expect(ids).not.toContain('page:mcp');
    expect(ids).not.toContain('page:biciradar');
    expect(ids).not.toContain('page:barrios');
    expect(hrefs).not.toContain('/mcp');
    expect(hrefs).not.toContain('/biciradar');
    expect(hrefs).not.toContain('/estadisticas/barrios');
  });
});
