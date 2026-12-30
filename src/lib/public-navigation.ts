import { isGrowthCity } from '@/lib/growth-city';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { translate, type MessageKey } from '@/lib/i18n/messages';
import { appRoutes } from '@/lib/routes';

export type ExploreHubItem = {
  id:
    | 'stations'
    | 'flow'
    | 'rankings'
    | 'heatmap'
    | 'history'
    | 'compare'
    | 'alerts'
    | 'patterns'
    | 'mobility'
    | 'districts'
    | 'time-series'
    | 'maps'
    | 'system-kpis'
    | 'redistribucion';
  title: string;
  eyebrow: string;
  description: string;
  href: string;
  destinationLabel: string;
};

export type ExploreHubSection = {
  id: 'operations' | 'analysis' | 'archive';
  title: string;
  description: string;
  items: ExploreHubItem[];
};

export type PublicNavItem = {
  id: string;
  label: string;
  href: string;
  ctaId: string;
};

/** Cabecera: solo los tres destinos principales; lo demás va en "Más" y en el pie. */
export const PUBLIC_MAIN_NAV_ITEMS: PublicNavItem[] = [
  { id: 'network', label: 'Rendimiento de red', href: appRoutes.dashboard(), ctaId: 'network' },
  { id: 'analysis', label: 'Análisis e informes', href: appRoutes.reports(), ctaId: 'analysis_reports' },
  { id: 'biciradar', label: 'BiciRadar', href: appRoutes.biciradar(), ctaId: 'biciradar' },
];

export const PUBLIC_MORE_NAV_ITEMS: PublicNavItem[] = [
  { id: 'planner', label: 'Planificar trayecto', href: appRoutes.planner(), ctaId: 'planner' },
  { id: 'data', label: 'Datos y API', href: appRoutes.developers(), ctaId: 'data_api' },
  { id: 'methodology', label: 'Metodología', href: appRoutes.methodology(), ctaId: 'methodology' },
  { id: 'about', label: 'Sobre', href: appRoutes.about(), ctaId: 'about' },
  { id: 'mcp', label: 'Conector MCP', href: appRoutes.mcp(), ctaId: 'mcp' },
];

/** Destinos secundarios: no van en la cabecera, solo en el pie y en el buscador. */
export const PUBLIC_FOOTER_ONLY_NAV_ITEMS: PublicNavItem[] = [
  { id: 'summary', label: 'Resumen', href: appRoutes.home(), ctaId: 'summary' },
  { id: 'redistribucion', label: 'Redistribución', href: appRoutes.dashboardRedistribucion(), ctaId: 'redistribucion' },
  { id: 'compare', label: 'Comparar', href: appRoutes.compare(), ctaId: 'compare' },
];

/**
 * Landings de estadísticas pensadas para descubrimiento y SEO. Cada una acaba
 * llevando a una herramienta del dashboard, así que no van en la cabecera: solo
 * en el pie de página y en el buscador.
 */
export const PUBLIC_STATS_NAV_ITEMS: PublicNavItem[] = [
  { id: 'stats', label: 'Estadísticas', href: appRoutes.statsHub(), ctaId: 'stats' },
  { id: 'stats-estaciones', label: 'Estaciones', href: appRoutes.statsEstaciones(), ctaId: 'stats_estaciones' },
  { id: 'barrios', label: 'Barrios', href: appRoutes.statsBarrios(), ctaId: 'barrios' },
  { id: 'horarios', label: 'Horarios', href: appRoutes.statsHorarios(), ctaId: 'horarios' },
  { id: 'viajes', label: 'Viajes', href: appRoutes.statsViajes(), ctaId: 'viajes' },
  { id: 'redistribucion-landing', label: 'Redistribución', href: appRoutes.statsRedistribucion(), ctaId: 'redistribucion_landing' },
  { id: 'stats-evolucion', label: 'Evolución', href: appRoutes.statsEvolucion(), ctaId: 'stats_evolucion' },
  ...(isGrowthCity()
    ? [{ id: 'destinations', label: 'Destinos', href: appRoutes.destinations(), ctaId: 'destinations' }]
    : []),
  { id: 'insights', label: 'Descubrimientos', href: appRoutes.insights(), ctaId: 'insights' },
  ...(isGrowthCity()
    ? [{ id: 'events', label: 'Acontecimientos', href: appRoutes.events(), ctaId: 'events' }]
    : []),
];

export const FOOTER_LEGAL_ITEMS: PublicNavItem[] = [
  { id: 'faq', label: 'Preguntas frecuentes', href: appRoutes.faq(), ctaId: 'faq' },
  { id: 'prensa', label: 'Prensa', href: appRoutes.prensa(), ctaId: 'prensa' },
  { id: 'contacto', label: 'Contacto', href: appRoutes.contacto(), ctaId: 'contacto' },
  { id: 'privacidad', label: 'Privacidad', href: appRoutes.privacidad(), ctaId: 'privacidad' },
  { id: 'aviso-legal', label: 'Aviso legal', href: appRoutes.avisoLegal(), ctaId: 'aviso_legal' },
];

/** Etiquetas de migas que no coinciden con un destino de la cabecera ("Resumen", "Análisis e informes"). */
export const BREADCRUMB_HOME_LABEL = 'Inicio';
export const BREADCRUMB_REPORTS_LABEL = 'Informes';

/** Etiqueta y ruta de un destino de navegación pública, para reutilizarlas en migas. */
export function findPublicNavItem(id: string): PublicNavItem {
  const item = [...PUBLIC_STATS_NAV_ITEMS, ...PUBLIC_MAIN_NAV_ITEMS, ...PUBLIC_MORE_NAV_ITEMS, ...PUBLIC_FOOTER_ONLY_NAV_ITEMS].find(
    (candidate) => candidate.id === id
  );
  if (!item) {
    throw new Error(`Unknown public navigation item: ${id}`);
  }
  return item;
}

function pickNavItems(items: PublicNavItem[], ids: string[]): PublicNavItem[] {
  return ids.map((id) => {
    const item = items.find((candidate) => candidate.id === id);
    if (!item) {
      throw new Error(`Unknown public navigation item: ${id}`);
    }
    return item;
  });
}

const ALL_HEADER_NAV_ITEMS = [...PUBLIC_MAIN_NAV_ITEMS, ...PUBLIC_MORE_NAV_ITEMS];
const ALL_NAV_ITEMS = [...ALL_HEADER_NAV_ITEMS, ...PUBLIC_FOOTER_ONLY_NAV_ITEMS];

export const FOOTER_NAV_GROUPS: PublicNavItem[][] = [
  pickNavItems(ALL_NAV_ITEMS, ['network', 'analysis', 'redistribucion', 'compare', 'biciradar', 'planner']),
  PUBLIC_STATS_NAV_ITEMS,
  pickNavItems(ALL_NAV_ITEMS, ['data', 'methodology', 'about', 'mcp']),
];

/** Navegación de la cabecera (escritorio y móvil). */
export const PUBLIC_NAV_ITEMS: PublicNavItem[] = ALL_HEADER_NAV_ITEMS;

/** Páginas que el buscador debe poder devolver aunque no estén en la cabecera. */
export const PUBLIC_SEARCHABLE_PAGE_ITEMS: PublicNavItem[] = [
  ...PUBLIC_NAV_ITEMS,
  ...PUBLIC_FOOTER_ONLY_NAV_ITEMS,
  ...PUBLIC_STATS_NAV_ITEMS,
  { id: 'explore', label: 'Explorar análisis', href: appRoutes.exploreHub(), ctaId: 'explore' },
];

export function getExploreHubSections(options?: {
  latestMonth?: string | null;
  /** Idioma de los textos; por defecto español. */
  locale?: Locale;
}): ExploreHubSection[] {
  const locale = options?.locale ?? DEFAULT_LOCALE;
  const sections = buildSpanishExploreHubSections(options?.latestMonth);
  return locale === DEFAULT_LOCALE ? sections : localizeExploreHubSections(sections, locale);
}

const EXPLORE_HUB_DESTINATION_KEYS: Record<string, string> = {
  'Mapa avanzado > Operaciones': 'advancedOperations',
  'Mapa avanzado > Alertas': 'advancedAlerts',
  'Mapa avanzado': 'advanced',
  'Página pública': 'public',
  'Mapa avanzado > Flujo': 'advancedFlow',
  'Mapa avanzado > Análisis': 'advancedAnalysis',
  'Página dedicada': 'dedicated',
  'Mapa avanzado > Datos': 'advancedData',
  'Archivo mensual': 'archive',
};

function localizeExploreHubSections(
  sections: ExploreHubSection[],
  locale: Locale,
): ExploreHubSection[] {
  const text = (key: string, params?: Record<string, string>) =>
    translate(locale, key as MessageKey, params);

  return sections.map((section) => ({
    ...section,
    title: text(`explore.hub.section.${section.id}.title`),
    description: text(`explore.hub.section.${section.id}.description`),
    items: section.items.map((item) => {
      const reportMonth = /^Informe (.+)$/.exec(item.destinationLabel)?.[1];
      const destinationKey = EXPLORE_HUB_DESTINATION_KEYS[item.destinationLabel];
      return {
        ...item,
        title: text(`explore.hub.item.${item.id}.title`),
        eyebrow: text(`explore.hub.item.${item.id}.eyebrow`),
        description: text(`explore.hub.item.${item.id}.description`),
        destinationLabel: reportMonth
          ? text('explore.hub.dest.report', { month: reportMonth })
          : destinationKey
            ? text(`explore.hub.dest.${destinationKey}`)
            : item.destinationLabel,
      };
    }),
  }));
}

function buildSpanishExploreHubSections(latestMonthOption?: string | null): ExploreHubSection[] {
  const latestMonthHref = latestMonthOption
    ? appRoutes.reportMonth(latestMonthOption)
    : appRoutes.reports();

  return [
    {
      id: 'operations',
      title: 'Operación y lectura rápida',
      description:
        'Herramientas para abrir el sistema en vivo, detectar fricción y moverse entre mapas y alertas sin perder contexto.',
      items: [
        {
          id: 'stations',
          title: 'Estaciones',
          eyebrow: 'Directorio vivo',
          description:
            'Busca estaciones, entra al detalle operativo y abre predicciones, mapas y comparativas.',
          href: appRoutes.dashboardStations(),
          destinationLabel: 'Mapa avanzado > Operaciones',
        },
        {
          id: 'alerts',
          title: 'Alertas',
          eyebrow: 'Incidencias y fricción',
          description:
            'Consulta alertas activas, severidad y el historial operativo para priorizar intervenciones.',
          href: appRoutes.dashboardAlerts(),
          destinationLabel: 'Mapa avanzado > Alertas',
        },
        {
          id: 'maps',
          title: 'Mapas',
          eyebrow: 'Vista cartográfica',
          description:
            'Abre el mapa principal con filtros, geolocalización, densidad y contexto de disponibilidad.',
          href: appRoutes.dashboard(),
          destinationLabel: 'Mapa avanzado',
        },
        {
          id: 'system-kpis',
          title: 'KPIs sistema',
          eyebrow: 'Salud y cobertura',
          description:
            'Mide cobertura, lag, volumen y estado general del sistema desde una página pública.',
          href: appRoutes.status(),
          destinationLabel: 'Página pública',
        },
        {
          id: 'redistribucion',
          title: 'Redistribución',
          eyebrow: 'Logística y equilibrio',
          description:
            'Diagnóstico de redistribución con clasificación de estaciones, predicciones y transferencias origen-destino sugeridas.',
          href: appRoutes.statsRedistribucion(),
          destinationLabel: 'Página pública',
        },
      ],
    },
    {
      id: 'analysis',
      title: 'Análisis y descubrimiento',
      description:
        'Bloques para leer patrones temporales, comparar zonas y entender movilidad, demanda y comportamiento.',
      items: [
        {
          id: 'flow',
          title: 'Flujo',
          eyebrow: 'Corredores urbanos',
          description:
            'Analiza movilidad agregada, corredores y balance entre zonas con una vista completa.',
          href: appRoutes.dashboardFlow(),
          destinationLabel: 'Mapa avanzado > Flujo',
        },
        {
          id: 'rankings',
          title: 'Rankings',
          eyebrow: 'Priorización',
          description:
            'Revisa estaciones con mayor uso, fricción o menor disponibilidad para decidir antes.',
          href: appRoutes.dashboardView('operations'),
          destinationLabel: 'Mapa avanzado > Operaciones',
        },
        {
          id: 'heatmap',
          title: 'Heatmap',
          eyebrow: 'Lectura horaria',
          description:
            'Usa la capa de análisis para localizar horas punta, ocupación y comportamiento por franja.',
          href: appRoutes.dashboardView('research'),
          destinationLabel: 'Mapa avanzado > Análisis',
        },
        {
          id: 'compare',
          title: 'Comparador',
          eyebrow: 'Benchmarking',
          description:
            'Compara estaciones y contextos con estabilidad, uso relativo y señales recientes.',
          href: appRoutes.compare(),
          destinationLabel: 'Página pública',
        },
        {
          id: 'patterns',
          title: 'Patrones',
          eyebrow: 'Comportamiento intradía',
          description:
            'Explora tendencias horarias, volatilidad y regularidad para una estación o el sistema.',
          href: appRoutes.dashboardView('research'),
          destinationLabel: 'Mapa avanzado > Análisis',
        },
        {
          id: 'mobility',
          title: 'Movilidad',
          eyebrow: 'Origen y destino',
          description:
            'Sigue señales de salidas, llegadas y demanda agregada para lectura de movilidad urbana.',
          href: appRoutes.dashboardFlow(),
          destinationLabel: 'Página dedicada',
        },
        {
          id: 'districts',
          title: 'Barrios',
          eyebrow: 'Contexto territorial',
          description:
            'Abre comparativas territoriales y páginas públicas para lectura por barrio y distrito.',
          href: appRoutes.districtLanding(),
          destinationLabel: 'Página pública',
        },
      ],
    },
    {
      id: 'archive',
      title: 'Histórico y series',
      description:
        'Accesos para auditar cobertura, leer la evolución temporal y enlazar informes mensuales persistentes.',
      items: [
        {
          id: 'history',
          title: 'Histórico',
          eyebrow: 'Auditoría del dataset',
          description:
            'Consulta histórico agregado, exportaciones y trazabilidad de los datos compartidos.',
          href: appRoutes.dashboardView('data'),
          destinationLabel: 'Mapa avanzado > Datos',
        },
        {
          id: 'time-series',
          title: 'Series temporales',
          eyebrow: 'Archivo por períodos',
          description:
            'Entra al mes más reciente o al archivo completo para seguir demanda, ocupación y balance.',
          href: latestMonthHref,
          destinationLabel: latestMonthOption ? `Informe ${latestMonthOption}` : 'Archivo mensual',
        },
      ],
    },
  ];
}
