import { appRoutes } from '@/lib/routes';
import { getInstanceConfig } from '@/lib/instance-config';

export type NavigationPageRole = 'ENTRY_SEO' | 'HUB' | 'DETAIL' | 'DASHBOARD';

export type NavigationPrimaryCta = {
  href: string;
  label: string;
  destination: string;
};

export const SEO_PAGE_SLUGS = [
  'estaciones-mas-usadas-zaragoza',
  'barrios-bizi-zaragoza',
  'uso-bizi-por-hora',
  'ranking-estaciones-bizi',
  'viajes-por-dia-zaragoza',
  'viajes-por-mes-zaragoza',
  'uso-bizi-por-estacion',
  'estaciones-con-mas-bicis',
  'informes-mensuales-bizi-zaragoza',
  'redistribucion',
  'cuantas-estaciones-tiene',
  'donde-hay-bici',
  'como-funciona',
  'que-app-usar-bici-publica',
] as const;

export type SeoPageSlug = (typeof SEO_PAGE_SLUGS)[number];

export type SeoPageConfig = {
  slug: SeoPageSlug;
  title: string;
  metadataTitle: string;
  description: string;
  keywords: string[];
  cadenceLabel: string;
  heroKicker: string;
  pageRole: NavigationPageRole;
  primaryCta: NavigationPrimaryCta;
  canonicalPath?: string;
  isLegacyAlias?: boolean;
};

export const EXPLORE_PAGE_NAV_CONFIG = {
  pageRole: 'HUB' as const,
  primaryCta: {
    href: appRoutes.dashboardView('research'),
    label: 'Abrir análisis del sistema',
    destination: 'dashboard_research',
  },
};

export const UTILITY_LANDING_NAV_CONFIG = {
  pageRole: 'ENTRY_SEO' as const,
  primaryCta: {
    href: appRoutes.dashboardView('overview'),
    label: 'Abrir el resumen de la red',
    destination: 'dashboard_overview',
  },
};

export const PRIMARY_SEO_PAGE_SLUGS = [
  'estaciones-mas-usadas-zaragoza',
  'barrios-bizi-zaragoza',
  'uso-bizi-por-hora',
  'ranking-estaciones-bizi',
  'viajes-por-dia-zaragoza',
  'viajes-por-mes-zaragoza',
  'uso-bizi-por-estacion',
  'estaciones-con-mas-bicis',
  'redistribucion',
] as const satisfies readonly SeoPageSlug[];

export function buildSeoPageConfigs(): Record<SeoPageSlug, SeoPageConfig> {
  const { cityName: city, systemName: system, brandName: brand } = getInstanceConfig();
  const label = `${system} ${city}`;
  const keywords = (terms: string[]) =>
    terms.flatMap((term) => [term, `${term} ${city.toLowerCase()}`]);

  return {
    'estaciones-mas-usadas-zaragoza': {
      slug: 'estaciones-mas-usadas-zaragoza',
      title: `Estaciones de ${label} más usadas`,
      metadataTitle: `Estaciones de ${label} más usadas | Ranking y análisis`,
      description: `Consulta qué estaciones de ${label} concentran más actividad, cuáles lideran el ranking reciente y cómo cambia la actividad entre estaciones.`,
      keywords: keywords(['estaciones mas usadas', 'ranking estaciones', 'estaciones con mas uso', 'disponibilidad']),
      cadenceLabel: 'Actualización diaria',
      heroKicker: 'Estaciones con más actividad reciente',
      pageRole: 'ENTRY_SEO',
      primaryCta: {
        href: appRoutes.dashboardStations(),
        label: 'Ver directorio de estaciones',
        destination: 'dashboard_stations',
      },
    },
    'barrios-bizi-zaragoza': {
      slug: 'barrios-bizi-zaragoza',
      title: `Barrios de ${city} con más uso de ${system}`,
      metadataTitle: `Barrios de ${city} con más uso de ${system} | Estaciones y actividad`,
      description: `Explora qué barrios de ${city} concentran más uso de ${system}, cuántas estaciones activas tienen y qué zonas conviene seguir.`,
      keywords: keywords(['barrios', 'uso por barrios', 'distritos', 'estaciones por barrio']),
      cadenceLabel: 'Actualización diaria',
      heroKicker: 'Comparativa por barrios',
      pageRole: 'HUB',
      primaryCta: {
        href: appRoutes.dashboardFlow(),
        label: 'Ver flujo por barrios',
        destination: 'dashboard_flow',
      },
    },
    'uso-bizi-por-hora': {
      slug: 'uso-bizi-por-hora',
      title: `Uso de ${system} por hora en ${city}`,
      metadataTitle: `Horas punta de ${label} | Patrones de uso y análisis`,
      description: `Analiza las horas punta de ${label}, la ocupación media por franja y cuándo se concentra la actividad.`,
      keywords: keywords(['uso por hora', 'horas pico', 'hora punta', 'movilidad horaria']),
      cadenceLabel: 'Actualización diaria',
      heroKicker: 'Patrones horarios',
      pageRole: 'ENTRY_SEO',
      primaryCta: {
        href: appRoutes.dashboardView('research'),
        label: 'Ver análisis horario',
        destination: 'dashboard_research',
      },
    },
    'ranking-estaciones-bizi': {
      slug: 'ranking-estaciones-bizi',
      title: `Ranking de estaciones de ${label}`,
      metadataTitle: `Estaciones de ${label} más usadas | Uso y disponibilidad`,
      description: `Ranking de estaciones de ${label} por actividad, disponibilidad y horas con problemas.`,
      keywords: keywords(['ranking estaciones', 'clasificacion estaciones', 'disponibilidad estaciones', 'ranking']),
      cadenceLabel: 'Actualización semanal',
      heroKicker: 'Comparativa de estaciones',
      pageRole: 'ENTRY_SEO',
      primaryCta: {
        href: appRoutes.dashboardStations(),
        label: 'Ver ranking de estaciones',
        destination: 'dashboard_stations',
      },
    },
    'viajes-por-dia-zaragoza': {
      slug: 'viajes-por-dia-zaragoza',
      title: `Actividad diaria de ${label}`,
      metadataTitle: `Actividad diaria estimada de ${label} | Tendencia y análisis`,
      description: `Sigue la actividad diaria estimada de ${label} y detecta cambios en el uso de la red. No son viajes oficiales individuales.`,
      keywords: keywords(['actividad diaria', 'viajes por dia', 'demanda diaria', 'estadisticas']),
      cadenceLabel: 'Actualización diaria',
      heroKicker: 'Evolución diaria',
      pageRole: 'ENTRY_SEO',
      primaryCta: {
        href: appRoutes.dashboardConclusions(),
        label: 'Ver tendencia diaria',
        destination: 'dashboard_conclusions',
      },
    },
    'viajes-por-mes-zaragoza': {
      slug: 'viajes-por-mes-zaragoza',
      title: `Actividad mensual de ${label}`,
      metadataTitle: `Actividad mensual estimada de ${label} | Serie histórica`,
      description: `Consulta la evolución mensual estimada de ${label} y compara cada mes con el anterior. No son viajes oficiales individuales.`,
      keywords: keywords(['actividad mensual', 'viajes por mes', 'informe mensual', 'estadisticas mensuales']),
      cadenceLabel: 'Actualización mensual',
      heroKicker: 'Serie mensual',
      pageRole: 'ENTRY_SEO',
      primaryCta: {
        href: appRoutes.reports(),
        label: 'Ver informes mensuales',
        destination: 'report_archive',
      },
    },
    'uso-bizi-por-estacion': {
      slug: 'uso-bizi-por-estacion',
      title: `Uso de ${system} por estación en ${city}`,
      metadataTitle: `Uso de ${system} por estación en ${city} | Comparativa de estaciones`,
      description: `Compara estaciones de ${label} por actividad media y disponibilidad para encontrar las diferencias más importantes.`,
      keywords: keywords(['uso por estacion', 'comparativa estaciones', 'demanda', 'detalle estacion']),
      cadenceLabel: 'Actualización semanal',
      heroKicker: 'Comparativa entre estaciones',
      pageRole: 'HUB',
      primaryCta: {
        href: appRoutes.dashboardStations(),
        label: 'Explorar estaciones',
        destination: 'dashboard_stations',
      },
    },
    'estaciones-con-mas-bicis': {
      slug: 'estaciones-con-mas-bicis',
      title: `Estaciones de ${system} con más bicis disponibles`,
      metadataTitle: `Dónde hay más bicis de ${label} ahora | Disponibilidad actual`,
      description: `Encuentra las estaciones de ${label} con más bicicletas disponibles y consulta su estado actual.`,
      keywords: keywords(['estaciones con mas bicis', 'disponibilidad actual', 'donde hay bicis', 'bicis disponibles']),
      cadenceLabel: 'Actualización horaria',
      heroKicker: 'Disponibilidad actual',
      pageRole: 'ENTRY_SEO',
      primaryCta: {
        href: appRoutes.dashboardStations(),
        label: 'Ver disponibilidad actual',
        destination: 'dashboard_stations',
      },
    },
    'informes-mensuales-bizi-zaragoza': {
      slug: 'informes-mensuales-bizi-zaragoza',
      title: `Informes mensuales de ${label}`,
      metadataTitle: `Informes mensuales de ${label} | Archivo histórico`,
      description: `Archivo mensual de ${label} con histórico, informes indexables y navegación por mes.`,
      keywords: keywords(['informes mensuales', 'archivo', 'reporte mensual', 'estadisticas mensuales']),
      cadenceLabel: 'Actualización mensual',
      heroKicker: 'Archivo de informes',
      pageRole: 'HUB',
      primaryCta: {
        href: appRoutes.reports(),
        label: 'Ver archivo mensual',
        destination: 'report_archive',
      },
      canonicalPath: appRoutes.reports(),
      isLegacyAlias: true,
    },
    redistribucion: {
      slug: 'redistribucion',
      title: `Redistribución de bicis de ${label}`,
      metadataTitle: `Redistribución de bicis de ${label} | Equilibrio y método`,
      description: 'Entiende qué estaciones se desequilibran antes, dónde faltan bicis o huecos y qué señales conviene revisar.',
      keywords: keywords(['redistribucion', 'rebalanceo', 'como funciona redistribucion', 'estaciones vacias llenas', 'logistica']),
      cadenceLabel: 'Actualización diaria',
      heroKicker: 'Equilibrio de la red',
      pageRole: 'ENTRY_SEO',
      primaryCta: {
        href: appRoutes.dashboardRedistribucion(),
        label: 'Ver redistribución',
        destination: 'dashboard_redistribucion',
      },
    },
    'cuantas-estaciones-tiene': {
      slug: 'cuantas-estaciones-tiene',
      title: `¿Cuántas estaciones tiene ${label}?`,
      metadataTitle: `¿Cuántas estaciones tiene ${label}? | Dato actualizado`,
      description: `Consulta cuántas estaciones tiene ${label}, cuántas bicis y anclajes libres hay ahora y abre el directorio completo.`,
      keywords: keywords(['cuantas estaciones tiene', 'numero de estaciones', 'estaciones activas', 'bicis publicas']),
      cadenceLabel: 'Actualización diaria',
      heroKicker: 'Dato de red',
      pageRole: 'ENTRY_SEO',
      primaryCta: {
        href: appRoutes.statsEstaciones(),
        label: 'Ver directorio de estaciones',
        destination: 'seo_or_hub',
      },
    },
    'donde-hay-bici': {
      slug: 'donde-hay-bici',
      title: `Dónde hay bici ahora en ${city}`,
      metadataTitle: `Dónde hay bici en ${city} | Disponibilidad en tiempo real`,
      description: `Consulta dónde hay bicis y huecos libres en ${label}, encuentra una estación cercana y comprueba su estado antes de ir.`,
      keywords: keywords(['donde hay bici', 'bicis disponibles', 'estaciones cerca', 'huecos libres']),
      cadenceLabel: 'Actualización horaria',
      heroKicker: 'Disponibilidad actual',
      pageRole: 'ENTRY_SEO',
      primaryCta: {
        href: appRoutes.dashboard(),
        label: 'Abrir el mapa en vivo',
        destination: 'dashboard_overview',
      },
    },
    'como-funciona': {
      slug: 'como-funciona',
      title: `Cómo funciona ${label}`,
      metadataTitle: `Cómo funciona ${label} | Estaciones, bicis y datos`,
      description: `Cómo funciona ${label}: estaciones y anclajes, qué mide ${brand} y de dónde salen los datos GBFS.`,
      keywords: keywords(['como funciona', 'estaciones y anclajes', 'datos abiertos', 'observatorio']),
      cadenceLabel: 'Actualización semanal',
      heroKicker: 'Contexto',
      pageRole: 'ENTRY_SEO',
      primaryCta: {
        href: appRoutes.methodology(),
        label: 'Leer metodología',
        destination: 'seo_or_hub',
      },
    },
    'que-app-usar-bici-publica': {
      slug: 'que-app-usar-bici-publica',
      title: `Qué app usar para ${label}`,
      metadataTitle: `Qué app usar para bicis públicas en ${city} | Formas de consultar`,
      description: `Formas de consultar la disponibilidad de ${label}: mapa en vivo, directorio de estaciones, preguntas frecuentes y ${brand}.`,
      keywords: keywords(['que app usar', 'bicis publicas', 'consultar bicicletas', 'app bicicleta']),
      cadenceLabel: 'Actualización mensual',
      heroKicker: 'Formas de consultar',
      pageRole: 'HUB',
      primaryCta: {
        href: appRoutes.dashboard(),
        label: 'Abrir el mapa en vivo',
        destination: 'dashboard_overview',
      },
    },
  };
}

export const SEO_PAGE_CONFIGS: Record<SeoPageSlug, SeoPageConfig> = buildSeoPageConfigs();

export function isSeoPageSlug(value: string): value is SeoPageSlug {
  return SEO_PAGE_SLUGS.includes(value as SeoPageSlug);
}

export function getSeoPageConfig(slug: SeoPageSlug): SeoPageConfig {
  return buildSeoPageConfigs()[slug];
}
