import type { Locale } from '@/lib/i18n/locales';

export type DashboardCopy = {
  header: {
    eyebrow: string;
    title: string;
    searchLabel: string;
    searchPlaceholder: string;
    filtersLabel: string;
    filterBikes: string;
    filterAnchors: string;
    filterFavorites: string;
    clearFilters: string;
    stationsSummary: (visible: string, total: string, hidden: string) => string;
    hiddenSuffix: (hidden: string) => string;
    statusUpdating: string;
    statusReady: string;
    refreshTitle: string;
    refreshNext: (value: string) => string;
    refreshUpdating: string;
    alertsChip: (count: string) => string;
    favoritesChip: (count: string) => string;
    timeWindowLabel: string;
    geolocationJump: string;
    geolocationUse: string;
  };
  modes: {
    label: string;
    title: string;
    description: string;
    tablist: string;
    options: Record<'overview' | 'operations' | 'research' | 'data', { label: string; description: string }>;
  };
  workspace: {
    mapTitleOverview: string;
    mapTitleOperations: string;
    mapHintOverview: string;
    mapHintOperations: (critical: string) => string;
    mapStationsCount: (visible: string, total: string) => string;
    mapFilteredSuffix: string;
    mapLoading: string;
    mapLegendFavorite: string;
    mapLegendCluster: string;
    mapCanvasLabel: string;
    resultsTitle: string;
    resultsTitleQuery: (query: string) => string;
    resultsCount: (count: string) => string;
    resultsEmpty: string;
    resultsEmptyFiltered: string;
    resultsPanelLabel: string;
    mobileToggle: (count: string) => string;
    mobileToggleQuery: (query: string, count: string) => string;
    mobileSheetLabel: string;
    mobileCollapse: string;
    mobileExpand: string;
    selectedTitle: string;
    selectedEmpty: string;
    detailLink: string;
    publicDetailLink: string;
    shareText: (station: string, system: string, city: string) => string;
    favoriteAdd: string;
    favoriteRemove: string;
    favoriteAria: (station: string, active: boolean) => string;
    bikesLabel: string;
    anchorsLabel: string;
    occupancyLabel: string;
    distanceLabel: string;
    nearestLabel: string;
    noStations: string;
    selectedBadge: string;
    resultsListLabel: string;
  };
  quick: {
    eyebrow: string;
    title: string;
    switchFull: string;
    searchLabel: string;
    searchPlaceholder: string;
  };
};

const ES: DashboardCopy = {
  header: {
    eyebrow: 'Dashboard',
    title: 'Resumen operativo',
    searchLabel: 'Buscar estación, identificador o barrio',
    searchPlaceholder: 'Buscar estación, ID o barrio...',
    filtersLabel: 'Filtrar estaciones',
    filterBikes: 'Solo con bicis',
    filterAnchors: 'Solo con huecos',
    filterFavorites: 'Solo favoritas',
    clearFilters: 'Limpiar filtros',
    stationsSummary: (visible, total, hidden) =>
      `Estaciones: ${visible}/${total}${hidden ? ` (${hidden} ocultas por filtros)` : ''}`,
    hiddenSuffix: (hidden) => ` (${hidden} ocultas por filtros)`,
    statusUpdating: 'Actualizando los datos ahora...',
    statusReady: 'Resumen operativo disponible justo debajo.',
    refreshTitle: 'Actualización automática',
    refreshNext: (value) => `siguiente actualización en ${value}`,
    refreshUpdating: 'actualizando...',
    alertsChip: (count) => `${count} alertas`,
    favoritesChip: (count) => `${count} favoritas`,
    timeWindowLabel: 'Ventana temporal',
    geolocationJump: 'Ir a la más cercana',
    geolocationUse: 'Usar mi ubicación',
  },
  modes: {
    label: 'Modo de vista',
    title: 'Panel multi-rol',
    description: 'Elige una vista: resumen, operación, investigación o cómo se calculan los datos.',
    tablist: 'Modos del dashboard',
    options: {
      overview: { label: 'Resumen', description: 'Estado general y avisos importantes' },
      operations: { label: 'Operaciones', description: 'Alertas, problemas de disponibilidad y prioridades' },
      research: { label: 'Análisis', description: 'Patrones y índice de actividad' },
      data: { label: 'Datos', description: 'Metodología, histórico y descargas' },
    },
  },
  workspace: {
    mapTitleOverview: 'Mapa general del sistema',
    mapTitleOperations: 'Mapa de acción operativa',
    mapHintOverview: 'Usa el mapa para localizar estaciones, favoritas y zonas con problemas de disponibilidad.',
    mapHintOperations: (critical) => `${critical} estaciones en estado crítico ahora mismo.`,
    mapStationsCount: (visible, total) => `${visible}/${total} estaciones`,
    mapFilteredSuffix: ' (filtradas)',
    mapLoading: 'Cargando mapa…',
    mapLegendFavorite: 'Borde dorado = favorita',
    mapLegendCluster: 'Agrupación con su recuento',
    mapCanvasLabel: 'Mapa de estaciones. Usa las flechas para desplazarte y más o menos para ampliar.',
    resultsTitle: 'Estaciones',
    resultsTitleQuery: (query) => `Resultados para «${query}»`,
    resultsCount: (count) => `${count} ${count === '1' ? 'estación' : 'estaciones'}`,
    resultsEmpty: 'No hay estaciones que coincidan con la búsqueda.',
    resultsEmptyFiltered: 'Ninguna estación cumple los filtros activos.',
    resultsPanelLabel: 'Panel de resultados de estaciones',
    mobileToggle: (count) => `Estaciones (${count})`,
    mobileToggleQuery: (query, count) => `Resultados para «${query}» (${count})`,
    mobileSheetLabel: 'Resultados de búsqueda',
    mobileCollapse: 'Plegar resultados',
    mobileExpand: 'Desplegar resultados',
    selectedTitle: 'Estación seleccionada',
    selectedEmpty: 'Selecciona una estación en el mapa o en la lista.',
    detailLink: 'Ver ficha',
    publicDetailLink: 'Ficha pública',
    shareText: (station, system, city) => `Disponibilidad de ${station} en ${system} ${city}`,
    favoriteAdd: 'Añadir a favoritas',
    favoriteRemove: 'Quitar de favoritas',
    favoriteAria: (station, active) =>
      `${active ? 'Quitar de favoritas' : 'Añadir a favoritas'}: ${station}`,
    bikesLabel: 'Bicis',
    anchorsLabel: 'Huecos',
    occupancyLabel: 'Ocupación',
    distanceLabel: 'Distancia',
    nearestLabel: 'Más cercana',
    noStations: 'No hay estaciones para mostrar con los filtros actuales.',
    selectedBadge: 'Seleccionada',
    resultsListLabel: 'Resultados de estaciones',
  },
  quick: {
    eyebrow: 'Vista rápida',
    title: 'Resumen operativo',
    switchFull: 'Modo completo',
    searchLabel: 'Buscar estación, identificador o barrio',
    searchPlaceholder: 'Buscar estación, ID o barrio...',
  },
};

const EN: DashboardCopy = {
  header: {
    eyebrow: 'Dashboard',
    title: 'Operations overview',
    searchLabel: 'Search station, identifier or district',
    searchPlaceholder: 'Search station, ID or district...',
    filtersLabel: 'Filter stations',
    filterBikes: 'With bikes only',
    filterAnchors: 'With docks only',
    filterFavorites: 'Favorites only',
    clearFilters: 'Clear filters',
    stationsSummary: (visible, total, hidden) =>
      `Stations: ${visible}/${total}${hidden ? ` (${hidden} hidden by filters)` : ''}`,
    hiddenSuffix: (hidden) => ` (${hidden} hidden by filters)`,
    statusUpdating: 'Refreshing data now...',
    statusReady: 'Operations overview available just below.',
    refreshTitle: 'Automatic refresh',
    refreshNext: (value) => `next refresh in ${value}`,
    refreshUpdating: 'refreshing...',
    alertsChip: (count) => `${count} alerts`,
    favoritesChip: (count) => `${count} favorites`,
    timeWindowLabel: 'Time window',
    geolocationJump: 'Go to nearest',
    geolocationUse: 'Use my location',
  },
  modes: {
    label: 'View mode',
    title: 'Multi-role panel',
    description: 'Choose a view: overview, operations, research or how the data is calculated.',
    tablist: 'Dashboard modes',
    options: {
      overview: { label: 'Overview', description: 'Overall status and important warnings' },
      operations: { label: 'Operations', description: 'Alerts, availability issues and priorities' },
      research: { label: 'Research', description: 'Patterns and activity index' },
      data: { label: 'Data', description: 'Methodology, history and downloads' },
    },
  },
  workspace: {
    mapTitleOverview: 'Network map',
    mapTitleOperations: 'Operations action map',
    mapHintOverview: 'Use the map to locate stations, favorites and areas with availability issues.',
    mapHintOperations: (critical) => `${critical} stations currently in a critical state.`,
    mapStationsCount: (visible, total) => `${visible}/${total} stations`,
    mapFilteredSuffix: ' (filtered)',
    mapLoading: 'Loading map…',
    mapLegendFavorite: 'Gold border = favorite',
    mapLegendCluster: 'Cluster with count',
    mapCanvasLabel: 'Station map. Use arrow keys to pan and plus or minus to zoom.',
    resultsTitle: 'Stations',
    resultsTitleQuery: (query) => `Results for “${query}”`,
    resultsCount: (count) => `${count} ${count === '1' ? 'station' : 'stations'}`,
    resultsEmpty: 'No stations match this search.',
    resultsEmptyFiltered: 'No stations match the active filters.',
    resultsPanelLabel: 'Station results panel',
    mobileToggle: (count) => `Stations (${count})`,
    mobileToggleQuery: (query, count) => `Results for “${query}” (${count})`,
    mobileSheetLabel: 'Search results',
    mobileCollapse: 'Collapse results',
    mobileExpand: 'Expand results',
    selectedTitle: 'Selected station',
    selectedEmpty: 'Select a station on the map or in the list.',
    detailLink: 'Open station page',
    publicDetailLink: 'Public station page',
    shareText: (station, system, city) => `Availability for ${station} at ${system} ${city}`,
    favoriteAdd: 'Add to favorites',
    favoriteRemove: 'Remove from favorites',
    favoriteAria: (station, active) =>
      `${active ? 'Remove from favorites' : 'Add to favorites'}: ${station}`,
    bikesLabel: 'Bikes',
    anchorsLabel: 'Docks',
    occupancyLabel: 'Occupancy',
    distanceLabel: 'Distance',
    nearestLabel: 'Nearest',
    noStations: 'No stations to show with the current filters.',
    selectedBadge: 'Selected',
    resultsListLabel: 'Station results',
  },
  quick: {
    eyebrow: 'Quick view',
    title: 'Operations overview',
    switchFull: 'Full mode',
    searchLabel: 'Search station, identifier or district',
    searchPlaceholder: 'Search station, ID or district...',
  },
};

export function getDashboardCopy(locale: Locale): DashboardCopy {
  return locale === 'en' ? EN : ES;
}
