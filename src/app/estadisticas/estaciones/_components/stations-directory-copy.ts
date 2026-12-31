import type { Locale } from '@/lib/i18n/locales';
import type { DirectoryFilterKey, DirectorySortKey } from './stations-directory-model';

/**
 * Copy propio del directorio. Vive fuera del catálogo compartido para que la
 * entrega del directorio no necesite tocar el registro de mensajes.
 */
export type StationsDirectoryCopy = {
  eyebrow: string;
  title: (params: { system: string; city: string }) => string;
  description: string;
  totalQuestion: string;
  totalLink: (params: { system: string; city: string }) => string;
  introOr: string;
  faqLink: string;
  introEnd: string;
  stationCount: (count: string) => string;
  searchLabel: string;
  searchPlaceholder: string;
  viewSwitchLabel: string;
  listLabel: string;
  mapLabel: string;
  loading: string;
  loadingFiltersLabel: string;
  filtersLabel: string;
  filterLabels: Record<DirectoryFilterKey, string>;
  districtLabel: string;
  districtAll: string;
  districtNoData: string;
  sortLabel: string;
  sortLabels: Record<DirectorySortKey, string>;
  resultsSummary: (visible: string, total: string) => string;
  resetLabel: string;
  emptyFilteredTitle: string;
  emptyFilteredDescription: string;
  emptyNetworkTitle: string;
  emptyNetworkDescription: string;
  viewStatus: string;
  publicNumberPrefix: string;
  internalIdPrefix: string;
  internalIdTitle: string;
  bikesUnit: string;
  anchorsUnit: string;
  capacityPrefix: string;
  occupancyLabel: string;
  occupancyAria: (percent: string) => string;
  historyLine: (activity: string, problemHours: string) => string;
  noHistory: string;
  statusEmpty: string;
  statusFull: string;
  statusHighTurnover: string;
  statusNoIssues: string;
  statusNoData: string;
  statusTitle: string;
  compareLabel: string;
  compareAria: (stationName: string) => string;
  compareMaxHint: string;
  compareBarLabel: string;
  compareSelection: (count: number, max: number) => string;
  compareIncomplete: string;
  compareReady: string;
  compareClear: string;
  compareCta: string;
  districtLinkTitle: (districtName: string) => string;
  relatedDistrictsLabel: (params: { city: string }) => string;
  relatedDistrictsDescription: string;
  relatedMapLabel: string;
  relatedMapDescription: string;
  relatedMethodologyLabel: string;
  relatedMethodologyDescription: string;
  relatedStatusLabel: string;
  relatedStatusDescription: string;
};

const ES_COPY: StationsDirectoryCopy = {
  eyebrow: 'Directorio público',
  title: ({ system, city }) => `Estaciones ${system} ${city}`,
  description:
    'Busca una estación y filtra por bicis, huecos, disponibilidad o índice de actividad. Así podrás encontrar una opción útil ahora o analizar la red con más calma.',
  totalQuestion: '¿Buscas el número total de estaciones? Consulta ',
  totalLink: ({ system, city }) => `cuántas estaciones tiene ${system} ${city}`,
  introOr: ' o resuelve dudas en las ',
  faqLink: 'preguntas frecuentes',
  introEnd: '.',
  stationCount: (count) => `${count} estaciones`,
  searchLabel: 'Buscar estación',
  searchPlaceholder: 'Busca por nombre, número o calle',
  viewSwitchLabel: 'Vista del directorio',
  listLabel: 'Lista',
  mapLabel: 'Mapa avanzado',
  loading: 'Cargando estaciones…',
  loadingFiltersLabel: 'Cargando filtros del directorio',
  filtersLabel: 'Filtrar estaciones',
  filterLabels: {
    todas: 'Todas',
    'con-bicis': 'Con bicis',
    'con-huecos': 'Con huecos',
    'casi-vacias': 'Casi vacías',
    'casi-llenas': 'Casi llenas',
    favoritas: 'Favoritas',
  },
  districtLabel: 'Barrio',
  districtAll: 'Todos los barrios',
  districtNoData: 'Sin datos de barrio',
  sortLabel: 'Ordenar por',
  sortLabels: {
    bicis: 'Bicis disponibles',
    huecos: 'Huecos libres',
    usadas: 'Más usadas',
    problematicas: 'Con más problemas',
    ocupacion: 'Nivel de uso',
    nombre: 'Nombre',
  },
  resultsSummary: (visible, total) => `Mostrando ${visible} de ${total} estaciones`,
  resetLabel: 'Limpiar filtros',
  emptyFilteredTitle: 'Ninguna estación cumple ese filtro ahora mismo.',
  emptyFilteredDescription: 'Prueba a cambiar la búsqueda, el barrio o los filtros.',
  emptyNetworkTitle: 'No hay estaciones disponibles ahora mismo.',
  emptyNetworkDescription:
    'No hemos recibido datos de la red. Puedes revisar el estado del servicio.',
  viewStatus: 'Ver estado',
  publicNumberPrefix: 'Nº',
  internalIdPrefix: 'ID',
  internalIdTitle: 'Identificador interno del enlace; no es el número público de la estación',
  bikesUnit: 'bicis',
  anchorsUnit: 'huecos',
  capacityPrefix: 'Cap.',
  occupancyLabel: 'Ocupación',
  occupancyAria: (percent) => `Ocupación: ${percent}`,
  historyLine: (activity, problemHours) =>
    `Histórico: actividad ${activity} · ${problemHours} h con problemas`,
  noHistory: 'Sin histórico',
  statusEmpty: 'Vacía',
  statusFull: 'Llena',
  statusHighTurnover: 'Muy usada',
  statusNoIssues: 'Sin problemas',
  statusNoData: 'Sin datos',
  statusTitle: 'Estado de la estación',
  compareLabel: 'Comparar',
  compareAria: (stationName) => `Comparar ${stationName}`,
  compareMaxHint: 'Puedes comparar 2 estaciones como máximo.',
  compareBarLabel: 'Selección para comparar',
  compareSelection: (count, max) => `${count} de ${max} seleccionadas`,
  compareIncomplete: 'Selecciona una segunda estación para comparar.',
  compareReady: 'Listo para comparar las 2 estaciones seleccionadas.',
  compareClear: 'Quitar selección',
  compareCta: 'Comparar selección',
  districtLinkTitle: (districtName) => `Ver barrio ${districtName}`,
  relatedDistrictsLabel: ({ city }) => `Barrios de ${city}`,
  relatedDistrictsDescription: 'Compara disponibilidad y actividad por zona.',
  relatedMapLabel: 'Mapa avanzado',
  relatedMapDescription: 'Localiza estaciones y consulta su estado en el mapa.',
  relatedMethodologyLabel: 'Metodología',
  relatedMethodologyDescription: 'Consulta de dónde salen los datos y cómo se calculan.',
  relatedStatusLabel: 'Estado del servicio',
  relatedStatusDescription: 'Revisa la última actualización y la cobertura de los datos.',
};

const EN_COPY: StationsDirectoryCopy = {
  eyebrow: 'Public directory',
  title: ({ system, city }) => `${system} stations in ${city}`,
  description:
    'Search for a station and filter by bikes, free docks, availability or activity index. Find a useful option right now or explore the network at your own pace.',
  totalQuestion: 'Looking for the total number of stations? Check ',
  totalLink: ({ system, city }) => `how many stations ${system} has in ${city}`,
  introOr: ' or browse the ',
  faqLink: 'frequently asked questions',
  introEnd: '.',
  stationCount: (count) => `${count} stations`,
  searchLabel: 'Search station',
  searchPlaceholder: 'Search by name, number or street',
  viewSwitchLabel: 'Directory view',
  listLabel: 'List',
  mapLabel: 'Advanced map',
  loading: 'Loading stations…',
  loadingFiltersLabel: 'Loading directory filters',
  filtersLabel: 'Filter stations',
  filterLabels: {
    todas: 'All',
    'con-bicis': 'With bikes',
    'con-huecos': 'With free docks',
    'casi-vacias': 'Nearly empty',
    'casi-llenas': 'Nearly full',
    favoritas: 'Favorites',
  },
  districtLabel: 'District',
  districtAll: 'All districts',
  districtNoData: 'No district data',
  sortLabel: 'Sort by',
  sortLabels: {
    bicis: 'Available bikes',
    huecos: 'Free docks',
    usadas: 'Most used',
    problematicas: 'Most problems',
    ocupacion: 'Occupancy level',
    nombre: 'Name',
  },
  resultsSummary: (visible, total) => `Showing ${visible} of ${total} stations`,
  resetLabel: 'Clear filters',
  emptyFilteredTitle: 'No station matches that filter right now.',
  emptyFilteredDescription: 'Try changing the search, district or filters.',
  emptyNetworkTitle: 'No stations are available right now.',
  emptyNetworkDescription:
    'We have not received network data. You can check the service status.',
  viewStatus: 'View status',
  publicNumberPrefix: 'No.',
  internalIdPrefix: 'ID',
  internalIdTitle: 'Internal link identifier; it is not the public station number',
  bikesUnit: 'bikes',
  anchorsUnit: 'docks',
  capacityPrefix: 'Cap.',
  occupancyLabel: 'Occupancy',
  occupancyAria: (percent) => `Occupancy: ${percent}`,
  historyLine: (activity, problemHours) =>
    `History: activity ${activity} · ${problemHours} h with problems`,
  noHistory: 'No history',
  statusEmpty: 'Empty',
  statusFull: 'Full',
  statusHighTurnover: 'Highly used',
  statusNoIssues: 'No issues',
  statusNoData: 'No data',
  statusTitle: 'Station status',
  compareLabel: 'Compare',
  compareAria: (stationName) => `Compare ${stationName}`,
  compareMaxHint: 'You can compare up to 2 stations.',
  compareBarLabel: 'Selection to compare',
  compareSelection: (count, max) => `${count} of ${max} selected`,
  compareIncomplete: 'Select a second station to compare.',
  compareReady: 'Ready to compare the 2 selected stations.',
  compareClear: 'Clear selection',
  compareCta: 'Compare selection',
  districtLinkTitle: (districtName) => `View ${districtName} district`,
  relatedDistrictsLabel: ({ city }) => `Districts in ${city}`,
  relatedDistrictsDescription: 'Compare availability and activity by area.',
  relatedMapLabel: 'Advanced map',
  relatedMapDescription: 'Locate stations and check their status on the map.',
  relatedMethodologyLabel: 'Methodology',
  relatedMethodologyDescription: 'See where the data comes from and how it is calculated.',
  relatedStatusLabel: 'Service status',
  relatedStatusDescription: 'Check the latest update and data coverage.',
};

export function getStationsDirectoryCopy(locale: Locale): StationsDirectoryCopy {
  return locale === 'en' ? EN_COPY : ES_COPY;
}
