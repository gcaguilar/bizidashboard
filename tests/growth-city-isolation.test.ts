import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serverHandlers } from '@tests/helpers/route-handlers';

const {
  buildMonthlyReportMock,
  loadPressCalendarMock,
  monthEventsMock,
  fetchStationsMock,
} = vi.hoisted(() => ({
  buildMonthlyReportMock: vi.fn(),
  loadPressCalendarMock: vi.fn(),
  monthEventsMock: vi.fn(),
  fetchStationsMock: vi.fn(),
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

vi.mock('@/lib/api', () => ({
  fetchStations: fetchStationsMock,
}));

vi.mock('@/lib/monthly-report', () => ({
  buildMonthlyReport: buildMonthlyReportMock,
}));

vi.mock('@/lib/press-calendar.server', () => ({
  loadPressCalendar: loadPressCalendarMock,
}));

vi.mock('@/lib/press', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/press')>();
  return {
    ...actual,
    monthEvents: monthEventsMock,
  };
});

async function importAsCity<T>(city: string, loader: () => Promise<T>): Promise<T> {
  vi.stubEnv('CITY', city);
  vi.resetModules();
  return loader();
}

async function expectNotFound(result: Promise<unknown>): Promise<void> {
  const error = await result.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toMatchObject({ isNotFound: true });
}

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv('CITY', 'zaragoza');
  vi.clearAllMocks();
  fetchStationsMock.mockResolvedValue({
    stations: [],
    generatedAt: '2026-12-30T12:00:00.000Z',
    dataState: 'no_coverage',
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('growth city helper', () => {
  it('is true only for Zaragoza', async () => {
    const zaragoza = await importAsCity('zaragoza', () => import('@/lib/growth-city'));
    expect(zaragoza.isGrowthCity()).toBe(true);
    expect(zaragoza.isGrowthCity({ id: 'zaragoza' })).toBe(true);
    expect(zaragoza.isGrowthCity({ id: 'madrid' })).toBe(false);

    const madrid = await importAsCity('madrid', () => import('@/lib/growth-city'));
    expect(madrid.isGrowthCity()).toBe(false);
  });
});

describe('destination isolation', () => {
  it('exposes the catalog and sheet links only on Zaragoza', async () => {
    const zaragoza = await importAsCity('zaragoza', () => import('@/lib/destinations'));
    expect(zaragoza.listDestinations()).toHaveLength(5);
    expect(zaragoza.findDestinationBySlug('plaza-del-pilar')).not.toBeNull();
    expect(
      zaragoza.findDestinationsForStation({ lat: 41.6587586, lon: -0.9113239 }).length,
    ).toBeGreaterThan(0);
    expect(zaragoza.findDestinationsForDistrict('universidad')).toHaveLength(3);

    const madrid = await importAsCity('madrid', () => import('@/lib/destinations'));
    expect(madrid.listDestinations()).toEqual([]);
    expect(madrid.findDestinationBySlug('plaza-del-pilar')).toBeNull();
    expect(madrid.findDestinationByAlias('Plaza del Pilar')).toBeNull();
    expect(
      madrid.findDestinationsForStation({ lat: 41.6587586, lon: -0.9113239 }),
    ).toEqual([]);
    expect(madrid.findDestinationsForDistrict('universidad')).toEqual([]);
  });

  it('blocks index and direct-detail loaders outside Zaragoza', async () => {
    const madrid = await importAsCity(
      'madrid',
      () => import('@/server-functions/destinations'),
    );
    await expectNotFound(madrid.getDestinationsIndexData());
    await expectNotFound(madrid.getDestinationDetailData({ data: 'plaza-del-pilar' }));
  });

  it('serves the index and a direct detail URL on Zaragoza', async () => {
    const zaragoza = await importAsCity(
      'zaragoza',
      () => import('@/server-functions/destinations'),
    );
    const index = await zaragoza.getDestinationsIndexData();
    expect(index.items.map((item) => item.destination.slug)).toHaveLength(5);

    const detail = await zaragoza.getDestinationDetailData({ data: 'plaza-del-pilar' });
    expect(detail.destination.slug).toBe('plaza-del-pilar');
  });
});

describe('city event isolation', () => {
  it('blocks event loaders and direct event URLs outside Zaragoza without querying data', async () => {
    const madrid = await importAsCity('madrid', () => import('@/server-functions/events'));
    await expectNotFound(madrid.getCityEventsIndexData());
    await expectNotFound(madrid.getCityEventYearData({ data: 2026 }));
    await expectNotFound(
      madrid.getCityEventDetailData({ data: { year: 2026, slug: 'fiestas-del-pilar' } }),
    );
  });

  it('serves event index, year and future detail on Zaragoza', async () => {
    const zaragoza = await importAsCity('zaragoza', () => import('@/server-functions/events'));
    const index = await zaragoza.getCityEventsIndexData();
    expect(index.hasCalendar).toBe(true);
    expect(index.years.length).toBeGreaterThan(0);

    const year = await zaragoza.getCityEventYearData({ data: 2026 });
    expect(year.hasCalendar).toBe(true);
    expect(year.events.length).toBeGreaterThan(0);

    const { CITY_EVENT_CALENDAR } = await import('@/lib/city-events');
    const futureEvent = CITY_EVENT_CALENDAR.find((event) => event.year === 2027);
    expect(futureEvent).toBeDefined();
    const detail = await zaragoza.getCityEventDetailData({
      data: { year: futureEvent!.year, slug: futureEvent!.slug },
    });
    expect(detail.event.slug).toBe(futureEvent!.slug);
  });
});

describe('monthly report event links', () => {
  const event = {
    from: '2026-10-10',
    to: '2026-10-18',
    label: 'Fiestas del Pilar',
    category: 'Fiestas',
    occupancy: null,
    days: 9,
  };

  beforeEach(() => {
    buildMonthlyReportMock.mockResolvedValue({
      monthKey: '2026-10',
      generatedAt: '2026-11-01T00:00:00.000Z',
      hasReport: true,
      coverage: { coveredDays: 31, totalDays: 31 },
      trends: {
        monthly: [
          {
            monthKey: '2026-10',
            demandScore: 1,
            avgOccupancy: 0.5,
            activeStations: 10,
            sampleCount: 100,
          },
        ],
        daily: [],
        hourly: [],
      },
    });
    loadPressCalendarMock.mockResolvedValue({ events: [], unavailable: [] });
    monthEventsMock.mockReturnValue([event]);
  });

  it('links city events only on Zaragoza', async () => {
    const zaragoza = await importAsCity(
      'zaragoza',
      () => import('@/server-functions/informes-month'),
    );
    const data = await zaragoza.getReportMonthPageData({ data: '2026-10' });
    expect(data.events[0]?.cityEventPath).toBe('/eventos/2026/fiestas-del-pilar');

    const madrid = await importAsCity(
      'madrid',
      () => import('@/server-functions/informes-month'),
    );
    const other = await madrid.getReportMonthPageData({ data: '2026-10' });
    expect(other.events[0]?.cityEventPath).toBeNull();
  });
});

describe('growth routes and navigation isolation', () => {
  it('registers growth routes only on Zaragoza', async () => {
    const zaragoza = await importAsCity('zaragoza', () => import('@/lib/routes'));
    const zIds = zaragoza.getIndexablePublicRouteRegistry().map((entry) => entry.id);
    expect(zIds).toContain('destinations');
    expect(zIds).toContain('events');

    const madrid = await importAsCity('madrid', () => import('@/lib/routes'));
    const mIds = madrid.getIndexablePublicRouteRegistry().map((entry) => entry.id);
    expect(mIds).not.toContain('destinations');
    expect(mIds).not.toContain('events');
    expect(mIds).toContain('insights');
    expect(
      madrid.getStaticPublicRouteRegistry().some((entry) => entry.id === 'destinations'),
    ).toBe(false);
  });

  it('removes destinations and events from navigation and searchable pages outside Zaragoza', async () => {
    const zaragoza = await importAsCity('zaragoza', () => import('@/lib/public-navigation'));
    const zIds = zaragoza.PUBLIC_STATS_NAV_ITEMS.map((item) => item.id);
    expect(zIds).toContain('destinations');
    expect(zIds).toContain('events');

    const madrid = await importAsCity('madrid', () => import('@/lib/public-navigation'));
    const mIds = madrid.PUBLIC_STATS_NAV_ITEMS.map((item) => item.id);
    expect(mIds).not.toContain('destinations');
    expect(mIds).not.toContain('events');
    expect(mIds).toContain('insights');

    const searchableHrefs = madrid.PUBLIC_SEARCHABLE_PAGE_ITEMS.map((item) => item.href);
    expect(searchableHrefs).not.toContain('/destinos');
    expect(searchableHrefs).not.toContain('/eventos');
    expect(searchableHrefs).toContain('/descubre');

    const footerHrefs = madrid.FOOTER_NAV_GROUPS.flat().map((item) => item.href);
    expect(footerHrefs).not.toContain('/destinos');
    expect(footerHrefs).not.toContain('/eventos');
  });
});

describe('llms discovery files isolation', () => {
  it('lists destination and event pages only on Zaragoza', async () => {
    const siteUrl = 'https://datosbizi.com';
    vi.stubEnv('APP_URL', siteUrl);
    vi.stubEnv('ROBOTS_BASE_URL', siteUrl);

    const zaragozaTxt = await importAsCity('zaragoza', () => import('@/app/llms[.]txt'));
    const zTxt = zaragozaTxt.buildLlmsTxt();
    expect(zTxt).toContain(`${siteUrl}/destinos`);
    expect(zTxt).toContain(`${siteUrl}/eventos`);
    expect(zTxt).toContain(`${siteUrl}/descubre`);

    const { Route: ZaragozaFullRoute } = await import('@/app/llms-full[.]txt');
    const zFullResponse = await serverHandlers(ZaragozaFullRoute).GET!({
      request: new Request('http://localhost/llms-full.txt'),
    });
    const zFull = await zFullResponse.text();
    expect(zFull).toContain(`${siteUrl}/destinos`);
    expect(zFull).toContain(`${siteUrl}/eventos`);
    expect(zFull).toContain(`${siteUrl}/descubre`);

    const madridTxt = await importAsCity('madrid', () => import('@/app/llms[.]txt'));
    const mTxt = madridTxt.buildLlmsTxt();
    expect(mTxt).not.toContain(`${siteUrl}/destinos`);
    expect(mTxt).not.toContain(`${siteUrl}/eventos`);
    expect(mTxt).toContain(`${siteUrl}/descubre`);

    const { Route: MadridFullRoute } = await import('@/app/llms-full[.]txt');
    const mFullResponse = await serverHandlers(MadridFullRoute).GET!({
      request: new Request('http://localhost/llms-full.txt'),
    });
    const mFull = await mFullResponse.text();
    expect(mFull).not.toContain(`${siteUrl}/destinos`);
    expect(mFull).not.toContain(`${siteUrl}/eventos`);
    expect(mFull).toContain(`${siteUrl}/descubre`);
  });
});
