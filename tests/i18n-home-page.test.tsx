import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Insight } from '@/lib/insights/types';
import type { StationSnapshot } from '@/lib/api-types';
import type { HomeDiagnosisSummary } from '@/lib/home-diagnosis';
import type { Locale } from '@/lib/i18n/locales';
import { buildNetworkBriefing } from '@/lib/network-briefing';
import { createLocaleRewrite } from '@/lib/i18n/locale-rewrite';
import { getLocaleFromPathname } from '@/lib/i18n/locales';
import { getHomeFaqItems } from '@/lib/home-faq';

const { getHomePageDataMock } = vi.hoisted(() => ({
  getHomePageDataMock: vi.fn(),
}));

vi.mock('@/server-functions/home', () => ({
  getHomePageData: getHomePageDataMock,
}));

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

import { Route as HomeRoute } from '@/app/index';

const LAST_UPDATED_AT = '2026-04-01T11:59:00.000Z';

const stations: StationSnapshot[] = [
  {
    id: '101',
    name: 'Plaza Aragón',
    lat: 41.65,
    lon: -0.88,
    capacity: 20,
    bikesAvailable: 0,
    anchorsFree: 20,
    recordedAt: LAST_UPDATED_AT,
  },
  {
    id: '102',
    name: 'Delicias Renfe',
    lat: 41.65,
    lon: -0.88,
    capacity: 20,
    bikesAvailable: 8,
    anchorsFree: 12,
    recordedAt: LAST_UPDATED_AT,
  },
];

const summary: HomeDiagnosisSummary = {
  station: stations[0],
  districtName: 'Centro',
  currentOccupancy: 0.12,
  turnover: { turnoverScore: 120 },
  availability: { emptyHours: 60, fullHours: 10, totalHours: 100 },
};

const insight: Insight = {
  id: 'zaragoza:2026-03:weekend-pattern-2026-03',
  cityId: 'zaragoza',
  slug: 'weekend-pattern-2026-03',
  type: 'weekend_pattern',
  title: 'Patrón de prueba',
  summary: 'Resumen de prueba',
  interpretation: 'Interpretación',
  methodology: 'Metodología',
  entityType: 'network',
  entityId: 'zaragoza',
  entityName: 'zaragoza',
  districtSlug: null,
  metric: 'weekend_weekday_activity_gap',
  value: 100,
  baselineValue: 200,
  variation: -0.5,
  variationKind: 'ratio',
  unit: 'index',
  periodStart: '2026-03-01T00:00:00.000Z',
  periodEnd: '2026-03-31T23:59:59.999Z',
  comparisonStart: null,
  comparisonEnd: null,
  coverage: {
    coveredDays: 31,
    expectedDays: 31,
    sampleCount: 6200,
    isComplete: true,
    label: 'periodo completo',
    labelEn: 'full period',
  },
  copyEn: {
    title: 'Weekend test pattern',
    summary: 'Test summary',
    interpretation: 'Interpretation',
    methodology: 'Methodology',
  },
  relevanceScore: 70,
  noveltyScore: 60,
  magnitudeScore: 42,
  methodologyVersion: 'insights-v1',
  dataVersion: 'abc',
  status: 'published',
  generatedAt: '2026-04-05T12:00:00.000Z',
  publishedAt: '2026-04-05T12:00:00.000Z',
  updatedAt: '2026-04-05T12:00:00.000Z',
  indexable: true,
  chart: null,
  related: [],
  windowLabel: null,
};

let currentInsight: Insight = insight;

function homeData(locale: Locale) {
  const briefing = buildNetworkBriefing(
    {
      stations,
      activeAlertsCount: 2,
      coverageDays: 30,
      lastUpdatedAt: LAST_UPDATED_AT,
      pipelineHealthy: true,
    },
    locale,
  );

  return {
    mostUsedStations: [summary],
    problemStations: [summary],
    bikesAvailable: 8,
    activeStationsCount: 2,
    generatedAt: LAST_UPDATED_AT,
    briefing,
    anchorsFreeTotal: 32,
    criticalStationsCount: 1,
    health: briefing.health,
    topCriticalDistricts: [{ name: 'Centro', slug: 'centro', criticalCount: 1 }],
    districts: [{ name: 'Centro', slug: 'centro' }],
    distribution: { balanced: 1, low: 0, empty: 1, full: 0, invalid: 0, total: 2 },
    lastSampleAt: LAST_UPDATED_AT,
    featuredInsight: currentInsight,
    featuredInsightMonthKey: '2026-03',
  };
}

async function renderHomeAt(path: '/' | '/en'): Promise<string> {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const rootRoute = createRootRoute({
    beforeLoad: ({ location }) => ({ locale: getLocaleFromPathname(location.publicHref) }),
    component: () => (
      <QueryClientProvider client={queryClient}>
        <Outlet />
      </QueryClientProvider>
    ),
  });
  const homeRoute = HomeRoute.update({
    id: '/',
    path: '/',
    getParentRoute: () => rootRoute,
  } as never);
  const routeTree = rootRoute.addChildren([homeRoute]);
  let routerRef: { latestLocation?: { publicHref?: string } } | undefined;
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    rewrite: createLocaleRewrite(() => routerRef?.latestLocation?.publicHref),
  });
  routerRef = router;
  await router.load();
  return renderToString(<RouterProvider router={router} />);
}

const KNOWN_SPANISH_HOME_STRINGS = [
  'Entiende cómo está',
  'Zaragoza en bicicleta.',
  'Encuentra una bicicleta',
  'Datos públicos de',
  'Ver estado de la red',
  'Ver informes mensuales',
  'Bicis disponibles',
  'Huecos libres',
  'Estaciones operativas',
  'La lectura de hoy',
  'Se concentra sobre todo en',
  'Repartidas por toda la ciudad',
  '¿Sabías que…?',
  'Descubrir más',
  'Periodo analizado',
  'En vivo, ahora mismo',
  'Busca y filtra la red',
  'Todas',
  'Con bicis libres',
  'Con huecos libres',
  'Mis estaciones cercanas',
  'El mapa se carga al llegar aquí',
  'Mis estaciones',
  'Buscando tu ubicación',
  'Bicis cerca de ti',
  '¿Dónde dejo la bici?',
  'Conviene revisar',
  'Más movimiento',
  'Sin bicis el',
  'Zona de mucho movimiento',
  'Diagnóstico de estaciones',
  'Ninguna estación encaja',
  'Explora la red a tu manera',
  'Informes y análisis',
  'Diagnóstico y rendimiento',
  'Descubre la ciudad',
  'Datos abiertos y desarrolladores',
  'Informes mensuales',
  'Por barrios',
  'Comparar',
  'Estado de la red',
  'Redistribución',
  'Estado de los datos',
  'Destinos y estaciones cercanas',
  'Acontecimientos',
  'Descubrimientos',
  'API y datos abiertos',
  'Conector MCP',
  'Metodología',
  'Preguntas frecuentes',
  '¿Cómo saber si hay bicis disponibles',
  '¿Qué estaciones tienen más bicis',
  '¿Cada cuánto se actualizan los datos?',
  'Cobertura:',
  'Periodo analizado:',
  'Guardadas solo en este navegador',
  'Marca una estación con la estrella',
  'Actualizando tus estaciones',
  'Buscador',
  'Sin bicis el 60%',
  'Acepto',
];

function extractHomeFaqPage(html: string): {
  inLanguage: string;
  mainEntity: Array<{ name: string }>;
} {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  expect(match?.[1]).toBeTruthy();
  const data = JSON.parse(match![1]!) as {
    '@graph': Array<{
      '@type': string;
      inLanguage?: string;
      mainEntity?: Array<{ name: string }>;
    }>;
  };
  const faq = data['@graph'].find((node) => node['@type'] === 'FAQPage');
  expect(faq).toBeTruthy();
  return {
    inLanguage: faq?.inLanguage ?? '',
    mainEntity: faq?.mainEntity ?? [],
  };
}

describe('home page in English', () => {
  beforeEach(() => {
    currentInsight = insight;
    getHomePageDataMock.mockReset();
    getHomePageDataMock.mockImplementation(({ data }: { data: { locale: Locale } }) =>
      Promise.resolve(homeData(data.locale)),
    );
  });

  it('renders every home section in English without known Spanish copy', async () => {
    const html = await renderHomeAt('/en');

    expect(getHomePageDataMock).toHaveBeenCalledWith({ data: { locale: 'en' } });

    for (const text of [
      'Public',
      'Zaragoza by bike.',
      'Find a bike, check your station and discover how Zaragoza moves.',
      'See network status',
      'See monthly reports',
      'Available bikes',
      'across the whole network',
      'Free docks',
      'docks to park at',
      'Working stations',
      'No bike or no dock',
      'worth checking',
      'Updated ',
      "Today&#x27;s reading",
      'Right now, 1 station has no bikes or no free docks.',
      'Mostly concentrated in Centro.',
      'Widespread disruption',
      'See alerts',
      'See comparison',
      'How to read it',
      'Did you know…?',
      'Weekend test pattern',
      'Test summary',
      'Analysed period: 2026-03-01 → 2026-03-31',
      'Coverage: full period',
      'Discover more',
      'Live network',
      'Quick availability actions',
      'Stations with bikes available',
      'Stations with free docks',
      'Search your station or district…',
      'Search station or district',
      '>Search<',
      'With bikes available',
      'With free docks',
      '2 stations',
      'My stations',
      'Mark a station with the star ☆',
      'The map loads when you scroll here…',
      'Balanced',
      'Low availability',
      'Depleted',
      'Worth checking',
      'Most movement',
      'Now: 0 bikes · 20 docks',
      'No bikes 60% of the time (last 14 days)',
      'High-movement area',
      'Station diagnosis',
      'The activity index helps compare stations; it is not the official number of trips.',
      'How stations are distributed in Zaragoza',
      'District ranking',
      'Loading district ranking…',
      'Daily network pace',
      'Estimated daily activity',
      'Loading daily activity…',
      'Open data',
      'Browse stations',
      'Find free docks',
      'See stations under strain',
      'How is estimated activity calculated?',
      'Explore the network your way',
      'Reports and analysis',
      'Diagnosis and performance',
      'Discover the city',
      'Open data and developers',
      'Monthly reports',
      'By district',
      'Compare',
      'Network status',
      'Redistribution',
      'Data status',
      'Destinations and nearby stations',
      'Events',
      'Discoveries',
      'API and open data',
      'MCP connector',
      'Methodology',
      'Frequently asked questions',
      'How can I tell if my nearest station has bikes?',
      'How many stations does bici pública Zaragoza have?',
      'Can I reuse the data in studies or research?',
      'Bikes near you',
      'Where do I leave the bike?',
      'Save to my stations',
    ]) {
      expect(html, text).toContain(text);
    }

    for (const spanish of KNOWN_SPANISH_HOME_STRINGS) {
      expect(html, spanish).not.toContain(spanish);
    }

    expect(html).toContain('"@type":"WebPage"');
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain('"inLanguage":"en"');
    expect(html).toContain('How can I tell if my nearest station has bikes?');
    expect(html).not.toContain('¿Cómo saber si hay bicis disponibles');
    expect(html).not.toContain('Consulta en tiempo real las estaciones');

    const faq = extractHomeFaqPage(html);
    expect(faq.mainEntity).toHaveLength(9);
    expect(faq.mainEntity.map((item) => item.name)).toEqual(
      getHomeFaqItems('en').map((item) => item.question),
    );
  });

  it('reconstructs English insight copy from structured fields when copyEn is missing', async () => {
    currentInsight = {
      ...insight,
      copyEn: undefined,
      coverage: { ...insight.coverage, labelEn: undefined },
    };

    const html = await renderHomeAt('/en');

    expect(html).toContain('Weekends have 50% less daily activity than weekdays');
    expect(html).toContain('The median daily activity at weekends is 100');
    expect(html).toContain('Coverage: complete period');
    expect(html).not.toContain('Patrón de prueba');
  });

  it('keeps the Spanish home copy and featured insight unchanged', async () => {
    const html = await renderHomeAt('/');

    expect(getHomePageDataMock).toHaveBeenCalledWith({ data: { locale: 'es' } });
    expect(html).toContain('Zaragoza en bicicleta.');
    expect(html).toContain('Encuentra una bicicleta, consulta tu estación y descubre cómo se mueve Zaragoza.');
    expect(html).toContain('¿Sabías que…?');
    expect(html).toContain('Ranking de barrios');
    expect(html).toContain('Cargando ranking de barrios…');
    expect(html).toContain('Ritmo diario de la red');
    expect(html).toContain('Datos abiertos');
    expect(html).toContain('Patrón de prueba');
    expect(html).toContain('Cobertura: periodo completo');
    expect(html).toContain('Preguntas frecuentes');
    expect(html).toContain('Explora la red a tu manera');
    expect(html).toContain('href="/descubre/2026/03/weekend-pattern-2026-03"');

    const faq = extractHomeFaqPage(html);
    expect(faq.inLanguage).toBe('es');
    expect(faq.mainEntity).toHaveLength(9);
    expect(faq.mainEntity.map((item) => item.name)).toEqual(
      getHomeFaqItems('es').map((item) => item.question),
    );
  });
});
