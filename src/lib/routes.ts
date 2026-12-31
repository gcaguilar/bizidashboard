import type { DashboardViewMode } from '@/lib/dashboard-modes';
import { isGrowthCity } from '@/lib/growth-city';
import { getInstanceConfig, type InstanceConfig } from '@/lib/instance-config';
import { getDefaultSocialImagePath, getSiteUrl } from '@/lib/site';

export const CITY_SEGMENTS = ['zaragoza', 'madrid', 'barcelona'] as const;

type QueryValue = string | number | boolean | null | undefined;
type SitemapChangeFrequency = 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';

export type StaticRouteFeature = 'wrapped' | 'mcp' | 'biciradarPromo';

type StaticRouteEntry = {
  id: string;
  href: string;
  label: string;
  sitemap: {
    changeFrequency: SitemapChangeFrequency;
    priority: number;
  };
  /** Feature flag required for the route to be indexed and linked. */
  feature?: StaticRouteFeature;
};

type RedirectEntry = {
  source: string;
  destination: string;
};

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

function buildQuery(pathname: string, query?: Record<string, QueryValue>): string {
  if (!query) {
    return pathname;
  }

  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === '') {
      continue;
    }

    params.set(key, String(value));
  }

  const queryString = params.toString();
  return queryString.length > 0 ? `${pathname}?${queryString}` : pathname;
}

function buildHash(pathname: string, hash?: string | null): string {
  if (!hash) {
    return pathname;
  }

  const normalizedHash = hash.replace(/^#/, '');
  return normalizedHash.length > 0 ? `${pathname}#${normalizedHash}` : pathname;
}

export const appRoutes = {
  home: () => '/',
  manifest: () => '/manifest.json',
  favicon: () => '/favicon.svg',
  llms: () => '/llms.txt',
  llmsFull: () => '/llms-full.txt',
  homeAlias: () => '/inicio',
  citiesAlias: () => '/ciudades',
  cityRootAlias: (city: string) => `/${encodeSegment(city)}`,
  cityDashboardAlias: (city: string) => `/${encodeSegment(city)}/dashboard`,
  cityExploreAlias: (city: string) => `/${encodeSegment(city)}/explorar`,
  cityReportsAlias: (city: string) => `/${encodeSegment(city)}/informes`,
  cityStatusAlias: (city: string) => `/${encodeSegment(city)}/estado`,
  cityHelpAlias: (city: string) => `/${encodeSegment(city)}/ayuda`,
  cityFlowAlias: (city: string) => `/${encodeSegment(city)}/flujo`,
  cityConclusionsAlias: (city: string) => `/${encodeSegment(city)}/conclusiones`,
  cityAlertsAlias: (city: string) => `/${encodeSegment(city)}/alertas`,
  cityStationsAlias: (city: string) => `/${encodeSegment(city)}/estaciones`,
  beta: () => '/beta',
  about: () => '/about',
  archive: () => '/archivo',
  rankings: () => '/estadisticas/rankings',
  special: () => '/informes/especiales',
  prensa: () => '/prensa',
  pressKit: () => '/datosbizi-kit-prensa.zip',
  contacto: () => '/contacto',
  privacidad: () => '/privacidad',
  avisoLegal: () => '/aviso-legal',
  faq: () => '/preguntas-frecuentes',
  feed: () => '/feed.xml',
  cuantasEstaciones: () => '/cuantas-estaciones-tiene',
  dondeHayBici: () => '/donde-hay-bici',
  queAppBiciPublica: () => '/que-app-usar-bici-publica',
  comoFuncionaBizi: () => '/como-funciona',
  biciradar: () => '/biciradar',
  wrapped: () => '/wrapped',
  planner: () => '/planificar',
  utilityLanding: () => '/estadisticas/mapa',
  insightsLanding: () => '/estadisticas',
  compare: (params?: {
    dimension?: string | null;
    left?: string | null;
    right?: string | null;
    scope?: string | null;
  }) =>
    buildQuery('/comparar', {
      dimension: params?.dimension,
      left: params?.left,
      right: params?.right,
      scope: params?.scope,
    }),
  districtCompare: (left: string, right: string) =>
    `/comparar/barrios/${encodeSegment(left)}/${encodeSegment(right)}`,
  developers: () => '/developers',
  mcp: () => '/mcp',
  developersAlias: () => '/developers',
  helpAlias: () => '/ayuda',
  methodology: () => '/metodologia',
  explore: (params?: { q?: string | null }) =>
    buildQuery('/explorar', { q: params?.q }),
  exploreHub: () => '/explorar',
  reports: (params?: { subscription?: string | null }) =>
    buildQuery('/informes', { sub: params?.subscription }),
  reportMonth: (month: string) => `/informes/${encodeSegment(month)}`,
  status: () => '/estado',
  dashboard: () => '/dashboard',
  dashboardAlerts: () => '/dashboard/alertas',
  dashboardHelp: (hash?: string | null) => buildHash('/dashboard/ayuda', hash),
  dashboardConclusions: (params?: { month?: string | null }) =>
    buildQuery('/dashboard/conclusiones', { month: params?.month }),
  dashboardFlow: (params?: { month?: string | null; period?: string | null }) =>
    buildQuery('/dashboard/flujo', { month: params?.month, period: params?.period }),
  dashboardStations: () => '/dashboard/estaciones',
  dashboardStation: (stationId: string) =>
    `/dashboard/estaciones/${encodeSegment(stationId)}`,
  advancedMap: () => '/dashboard',
  stationDetail: (stationId: string) => `/estadisticas/estaciones/${encodeSegment(stationId)}`,
  statsHub: () => '/estadisticas',
  statsEstaciones: () => '/estadisticas/estaciones',
  statsEstacion: (stationId: string) => `/estadisticas/estaciones/${encodeSegment(stationId)}`,
  statsBarrios: () => '/estadisticas/barrios',
  statsBarrio: (districtSlug: string) => `/estadisticas/barrios/${encodeSegment(districtSlug)}`,
  statsMapa: () => '/dashboard',
  statsHorarios: () => '/estadisticas/horarios',
  statsViajes: () => '/estadisticas/viajes',
  statsRedistribucion: () => '/estadisticas/redistribucion',
  statsEvolucion: () => '/estadisticas/evolucion',
  destinations: () => '/destinos',
  destination: (slug: string) => `/destinos/${encodeSegment(slug)}`,
  insights: (params?: { type?: string | null }) => buildQuery('/descubre', { tipo: params?.type }),
  insight: (year: string | number, month: string, slug: string) =>
    `/descubre/${encodeSegment(String(year))}/${encodeSegment(month)}/${encodeSegment(slug)}`,
  events: () => '/eventos',
  eventYear: (year: string | number) => `/eventos/${encodeSegment(String(year))}`,
  event: (year: string | number, slug: string) =>
    `/eventos/${encodeSegment(String(year))}/${encodeSegment(slug)}`,
  dashboardStatus: () => '/dashboard/status',
  dashboardView: (mode: DashboardViewMode | string) =>
    `/dashboard/views/${encodeSegment(mode)}`,
  dashboardRedistribucion: () => '/dashboard/redistribucion',
  districtLanding: () => '/estadisticas/barrios',
  districtDetail: (districtSlug: string) => `/estadisticas/barrios/${encodeSegment(districtSlug)}`,
  seoPage: (slug: string) => `/${encodeSegment(slug)}`,
  api: {
    docs: () => '/api/docs',
    openApi: () => '/api/openapi.json',
    ogStation: (stationId: string) => buildQuery('/api/og/station', { stationId }),
    ogNetwork: () => '/api/og/network',
    stations: (params?: { format?: 'csv' | null }) =>
      buildQuery('/api/stations', { format: params?.format }),
    rankings: (params?: {
      type?: string | null;
      limit?: number | null;
      format?: 'csv' | null;
    }) =>
      buildQuery('/api/rankings', {
        type: params?.type,
        limit: params?.limit,
        format: params?.format,
      }),
    alerts: (params?: { limit?: number | null }) =>
      buildQuery('/api/alerts', { limit: params?.limit }),
    status: (params?: { format?: 'csv' | null }) =>
      buildQuery('/api/status', { format: params?.format }),
    mobility: (params?: {
      mobilityDays?: number | null;
      demandDays?: number | null;
      month?: string | null;
    }) =>
      buildQuery('/api/mobility', {
        mobilityDays: params?.mobilityDays,
        demandDays: params?.demandDays,
        month: params?.month,
      }),
    history: (params?: { format?: 'csv' | null }) =>
      buildQuery('/api/history', { format: params?.format }),
    historyCsv: () => buildQuery('/api/history', { format: 'csv' }),
    alertsHistory: (params?: {
      format?: 'csv' | null;
      state?: string | null;
      limit?: number | null;
    }) =>
      buildQuery('/api/alerts/history', {
        format: params?.format,
        state: params?.state,
        limit: params?.limit,
      }),
    predictions: (stationId = '101') => buildQuery('/api/predictions', { stationId }),
    rebalancingReport: (params?: {
      district?: string | null;
      days?: number | null;
      format?: 'csv' | null;
      view?: 'compact' | null;
    }) =>
      buildQuery('/api/rebalancing-report', {
        district: params?.district,
        days: params?.days,
        format: params?.format,
        view: params?.view,
      }),
    reports: (params: {
      month: string;
      format?: 'csv' | 'pdf' | null;
      section?: string | null;
    }) =>
      buildQuery('/api/reports', {
        month: params.month,
        format: params.format,
        section: params.section,
      }),
    authSession: () => '/api/auth/session',
    authAccessToken: () => '/api/auth/access-token',
    authLogin: (params?: { returnTo?: string | null }) =>
      buildQuery('/api/auth/login', { returnTo: params?.returnTo }),
    authLogout: () => '/api/auth/logout',
    developerRegister: () => '/api/developer/register',
    developerRevoke: () => '/api/developer/revoke',
    developerKeys: () => '/api/developer/keys',
  },
} as const;

export const DASHBOARD_ROUTE_CONFIG = {
  dashboard: {
    href: appRoutes.dashboard(),
    label: 'Resumen',
  },
  stations: {
    href: appRoutes.dashboardStations(),
    label: 'Estaciones',
  },
  flow: {
    href: appRoutes.dashboardFlow(),
    label: 'Flujo',
  },
  conclusions: {
    href: appRoutes.dashboardConclusions(),
    label: 'Conclusiones',
  },
  redistribucion: {
    href: appRoutes.dashboardRedistribucion(),
    label: 'Redistribución',
  },
  help: {
    href: appRoutes.dashboardHelp(),
    label: 'Ayuda',
  },
} as const;

export function getIndexablePublicRouteRegistry(
  config: InstanceConfig = getInstanceConfig()
): StaticRouteEntry[] {
  const entries: StaticRouteEntry[] = [
    {
      id: 'home',
      href: appRoutes.home(),
      label: 'Inicio',
      sitemap: {
        changeFrequency: 'hourly',
        priority: 1,
      },
    },
    {
      id: 'dashboard',
      href: appRoutes.dashboard(),
      label: 'Rendimiento de red',
      sitemap: {
        changeFrequency: 'hourly',
        priority: 0.9,
      },
    },
    {
      id: 'about',
      href: appRoutes.about(),
      label: `Sobre ${config.brandName}`,
      sitemap: {
        changeFrequency: 'monthly',
        priority: 0.5,
      },
    },
    {
      id: 'archive', href: appRoutes.archive(), label: 'Archivo histórico', sitemap: { changeFrequency: 'monthly', priority: 0.5 },
    },
    {
      id: 'rankings', href: appRoutes.rankings(), label: 'Rankings', sitemap: { changeFrequency: 'monthly', priority: 0.5 },
    },
    {
      id: 'special', href: appRoutes.special(), label: 'Informes especiales', sitemap: { changeFrequency: 'monthly', priority: 0.5 },
    },
    {
      id: 'prensa',
      href: appRoutes.prensa(),
      label: 'Prensa',
      sitemap: {
        changeFrequency: 'monthly',
        priority: 0.55,
      },
    },
    {
      id: 'contacto',
      href: appRoutes.contacto(),
      label: 'Contacto',
      sitemap: {
        changeFrequency: 'yearly',
        priority: 0.4,
      },
    },
    {
      id: 'faq',
      href: appRoutes.faq(),
      label: 'Preguntas frecuentes',
      sitemap: {
        changeFrequency: 'weekly',
        priority: 0.7,
      },
    },
    {
      id: 'cuantas-estaciones',
      href: appRoutes.cuantasEstaciones(),
      label: `Cuántas estaciones tiene ${config.systemName} ${config.cityName}`,
      sitemap: {
        changeFrequency: 'weekly',
        priority: 0.75,
      },
    },
    {
      id: 'donde-hay-bici',
      href: appRoutes.dondeHayBici(),
      label: `Dónde hay bici en ${config.cityName}`,
      sitemap: {
        changeFrequency: 'daily',
        priority: 0.8,
      },
    },
    {
      id: 'que-app-bici-publica',
      href: appRoutes.queAppBiciPublica(),
      label: 'Qué app usar para bicis públicas',
      sitemap: {
        changeFrequency: 'monthly',
        priority: 0.7,
      },
    },
    {
      id: 'como-funciona-bizi',
      href: appRoutes.comoFuncionaBizi(),
      label: `Cómo funciona ${config.systemName} ${config.cityName}`,
      sitemap: {
        changeFrequency: 'monthly',
        priority: 0.65,
      },
    },
    {
      id: 'biciradar',
      href: appRoutes.biciradar(),
      label: 'Bici Radar',
      feature: 'biciradarPromo',
      sitemap: {
        changeFrequency: 'weekly',
        priority: 0.76,
      },
    },
    {
      id: 'planner',
      href: appRoutes.planner(),
      label: 'Planificar trayecto',
      sitemap: {
        changeFrequency: 'weekly',
        priority: 0.7,
      },
    },
    {
      id: 'developers',
      href: appRoutes.developers(),
      label: 'API',
      sitemap: {
        changeFrequency: 'weekly',
        priority: 0.72,
      },
    },
    {
      id: 'mcp',
      href: appRoutes.mcp(),
      label: 'Conectar con IA',
      feature: 'mcp',
      sitemap: {
        changeFrequency: 'monthly',
        priority: 0.6,
      },
    },
    {
      id: 'stats-hub',
      href: '/estadisticas',
      label: 'Estadísticas',
      sitemap: { changeFrequency: 'daily', priority: 0.85 },
    },
    {
      id: 'stats-estaciones',
      href: '/estadisticas/estaciones',
      label: 'Estaciones',
      sitemap: { changeFrequency: 'daily', priority: 0.80 },
    },
    {
      id: 'stats-barrios',
      href: '/estadisticas/barrios',
      label: 'Barrios',
      sitemap: { changeFrequency: 'daily', priority: 0.78 },
    },
    {
      id: 'stats-horarios',
      href: '/estadisticas/horarios',
      label: 'Horarios',
      sitemap: { changeFrequency: 'daily', priority: 0.76 },
    },
    {
      id: 'stats-viajes',
      href: '/estadisticas/viajes',
      label: 'Viajes',
      sitemap: { changeFrequency: 'daily', priority: 0.76 },
    },
    {
      id: 'stats-redistribucion',
      href: '/estadisticas/redistribucion',
      label: 'Redistribución',
      sitemap: { changeFrequency: 'daily', priority: 0.74 },
    },
    {
      id: 'stats-evolucion',
      href: appRoutes.statsEvolucion(),
      label: 'Evolución de la red',
      sitemap: { changeFrequency: 'weekly', priority: 0.82 },
    },
    {
      id: 'destinations',
      href: appRoutes.destinations(),
      label: 'Destinos',
      sitemap: { changeFrequency: 'weekly', priority: 0.8 },
    },
    {
      id: 'insights',
      href: appRoutes.insights(),
      label: 'Descubrimientos',
      sitemap: { changeFrequency: 'daily', priority: 0.82 },
    },
    {
      id: 'events',
      href: appRoutes.events(),
      label: 'Acontecimientos',
      sitemap: { changeFrequency: 'weekly', priority: 0.76 },
    },
    {
      id: 'wrapped',
      href: appRoutes.wrapped(),
      label: `${config.brandName} Wrapped ${config.wrappedYear}`,
      feature: 'wrapped',
      sitemap: { changeFrequency: 'weekly', priority: 0.8 },
    },
    {
      id: 'methodology',
      href: appRoutes.methodology(),
      label: 'Metodología',
      sitemap: {
        changeFrequency: 'weekly',
        priority: 0.64,
      },
    },
    {
      id: 'reports',
      href: appRoutes.reports(),
      label: 'Informes',
      sitemap: {
        changeFrequency: 'daily',
        priority: 0.82,
      },
    },
    {
      id: 'status',
      href: appRoutes.status(),
      label: 'Estado',
      sitemap: {
        changeFrequency: 'hourly',
        priority: 0.68,
      },
    },
  ];

  return entries.filter((entry) => {
    if (entry.feature && !config.features[entry.feature]) {
      return false;
    }
    if (!isGrowthCity(config) && (entry.id === 'destinations' || entry.id === 'events')) {
      return false;
    }
    return true;
  });
}

export const TOOL_PUBLIC_ROUTE_REGISTRY: StaticRouteEntry[] = [
  {
    id: 'beta',
    href: appRoutes.beta(),
    label: 'Beta',
    sitemap: {
      changeFrequency: 'weekly',
      priority: 0.4,
    },
  },
  {
    id: 'compare',
    href: appRoutes.compare(),
    label: 'Comparar',
    sitemap: {
      changeFrequency: 'daily',
      priority: 0.78,
    },
  },
  {
    id: 'explore',
    href: appRoutes.explore(),
    label: 'Explorar',
    sitemap: {
      changeFrequency: 'daily',
      priority: 0.84,
    },
  },
  {
    id: 'dashboard-flow',
    href: appRoutes.dashboardFlow(),
    label: 'Flujo',
    sitemap: {
      changeFrequency: 'hourly',
      priority: 0.8,
    },
  },
  {
    id: 'dashboard-alerts',
    href: appRoutes.dashboardAlerts(),
    label: 'Alertas',
    sitemap: {
      changeFrequency: 'hourly',
      priority: 0.8,
    },
  },
  {
    id: 'dashboard-stations',
    href: appRoutes.dashboardStations(),
    label: 'Estaciones',
    sitemap: {
      changeFrequency: 'daily',
      priority: 0.7,
    },
  },
  {
    id: 'dashboard-help',
    href: appRoutes.dashboardHelp(),
    label: 'Ayuda',
    sitemap: {
      changeFrequency: 'weekly',
      priority: 0.5,
    },
  },
  {
    id: 'dashboard-conclusions',
    href: appRoutes.dashboardConclusions(),
    label: 'Conclusiones',
    sitemap: {
      changeFrequency: 'daily',
      priority: 0.75,
    },
  },
  {
    id: 'dashboard-redistribucion',
    href: appRoutes.dashboardRedistribucion(),
    label: 'Redistribución',
    sitemap: {
      changeFrequency: 'daily',
      priority: 0.75,
    },
  },
];

export function getStaticPublicRouteRegistry(
  config: InstanceConfig = getInstanceConfig()
): StaticRouteEntry[] {
  return [
    ...getIndexablePublicRouteRegistry(config),
    ...TOOL_PUBLIC_ROUTE_REGISTRY,
  ];
}

function buildExactRedirectEntries(): RedirectEntry[] {
  return [
  {
    source: appRoutes.beta(),
    destination: appRoutes.biciradar(),
  },
  {
    source: '/estaciones-mas-usadas',
    destination: appRoutes.statsEstaciones(),
  },
  {
    source: appRoutes.seoPage('informes-mensuales-bizi-zaragoza'),
    destination: appRoutes.reports(),
  },
  {
    source: appRoutes.dashboardStatus(),
    destination: appRoutes.status(),
  },
  {
    source: appRoutes.homeAlias(),
    destination: appRoutes.home(),
  },
  {
    source: appRoutes.citiesAlias(),
    destination: appRoutes.home(),
  },
  {
    source: appRoutes.helpAlias(),
    destination: appRoutes.methodology(),
  },
  { source: '/cuantas-estaciones-tiene-bizi-zaragoza', destination: appRoutes.cuantasEstaciones() },
  { source: '/donde-hay-bici-zaragoza', destination: appRoutes.dondeHayBici() },
  { source: '/como-funciona-bizi-zaragoza', destination: appRoutes.comoFuncionaBizi() },
  { source: '/estaciones-mas-usadas-zaragoza', destination: '/estadisticas/estaciones' },
  { source: '/ranking-estaciones-bizi', destination: '/estadisticas/estaciones' },
  { source: '/estaciones-con-mas-bicis', destination: '/estadisticas/estaciones' },
  { source: '/uso-bizi-por-estacion', destination: '/estadisticas/estaciones' },
  { source: '/barrios', destination: appRoutes.statsBarrios() },
  { source: '/barrios-bizi-zaragoza', destination: '/estadisticas/barrios' },
  { source: '/mapa-estaciones-bizi-zaragoza', destination: appRoutes.dashboard() },
  { source: '/uso-bizi-por-hora', destination: '/estadisticas/horarios' },
  { source: '/viajes-por-dia-zaragoza', destination: '/estadisticas/viajes' },
  { source: '/viajes-por-mes-zaragoza', destination: '/estadisticas/viajes' },
  { source: '/estadisticas-bizi-zaragoza', destination: '/estadisticas' },
  // Legacy URLs still present in Google's historical crawl data.
  { source: '/explorar-Explorar', destination: '/estadisticas' },
  { source: '/redistribucion-bizi-zaragoza', destination: '/estadisticas/redistribucion' },
  { source: '/opengraph-image', destination: getDefaultSocialImagePath() },
  { source: '/twitter-image', destination: getDefaultSocialImagePath() },
  { source: '/$', destination: '/' },
  { source: '/barrios/actur-arrabal', destination: '/estadisticas/barrios/actur-rey-fernando' },
  ...CITY_SEGMENTS.flatMap((city) => [
    {
      source: appRoutes.cityRootAlias(city),
      destination: appRoutes.dashboard(),
    },
    {
      source: appRoutes.cityDashboardAlias(city),
      destination: appRoutes.dashboard(),
    },
    {
      source: appRoutes.cityExploreAlias(city),
      destination: appRoutes.statsHub(),
    },
    {
      source: appRoutes.cityReportsAlias(city),
      destination: appRoutes.reports(),
    },
    {
      source: appRoutes.cityStatusAlias(city),
      destination: appRoutes.status(),
    },
    {
      source: appRoutes.cityHelpAlias(city),
      destination: appRoutes.methodology(),
    },
    {
      source: appRoutes.cityFlowAlias(city),
      destination: appRoutes.dashboardFlow(),
    },
    {
      source: appRoutes.cityConclusionsAlias(city),
      destination: appRoutes.dashboardConclusions(),
    },
    {
      source: appRoutes.cityAlertsAlias(city),
      destination: appRoutes.dashboardAlerts(),
    },
    {
      source: appRoutes.cityStationsAlias(city),
      destination: appRoutes.dashboardStations(),
    },
  ]),
  ];
}

export function getExactRedirectEntries(): RedirectEntry[] {
  return buildExactRedirectEntries();
}

export function resolveRedirectTarget(pathname: string): string | null {
  const entries = getExactRedirectEntries();
  const directTarget = entries.find((entry) => entry.source === pathname)?.destination;

  if (directTarget) {
    return directTarget;
  }

  const segments = pathname.split('/').filter(Boolean);
  const firstSegment = segments[0];

  if (!firstSegment || !CITY_SEGMENTS.includes(firstSegment as (typeof CITY_SEGMENTS)[number])) {
    return null;
  }

  const strippedPath = segments.length === 1 ? appRoutes.dashboard() : `/${segments.slice(1).join('/')}`;
  return entries.find((entry) => entry.source === strippedPath)?.destination ?? strippedPath;
}

export function toAbsoluteRouteUrl(pathname: string): string {
  return `${getSiteUrl()}${pathname}`;
}
