import type { Locale } from '@/lib/i18n/locales';

export type EvolutionCopy = {
  eyebrow: string;
  title: (params: { system: string; city: string }) => string;
  description: string;
  metaRangeEmpty: string;
  metaStations: (count: string) => string;
  metaDays: (count: string) => string;
  metaUpdating: string;
  actionReplay: string;
  actionPresent: string;
  shareTitle: (params: { system: string; city: string }) => string;
  shareText: (params: { frame: string; metric: string }) => string;
  emptyTitle: string;
  emptyBody: string;
  noData: string;
  findingsTitle: string;
  findingsSubtitle: string;
  metricStations: string;
  metricStationsDetail: string;
  metricStationsPartial: string;
  metricBikes: string;
  metricBikesDetail: string;
  metricOccupancy: string;
  metricOccupancyDetail: string;
  metricActivity: string;
  metricActivityDetail: string;
  frameDateLabel: string;
  frameUpdated: (date: string) => string;
  frameCounter: (current: string, total: string) => string;
  partialBadge: string;
  mapLoading: string;
  mapRegionLabel: string;
  mapFullscreenEnter: string;
  mapFullscreenExit: string;
  mapZoomIn: string;
  mapZoomOut: string;
  mapCenter: string;
  mapShowDistricts: string;
  mapHideDistricts: string;
  mapLight: string;
  mapDark: string;
  mapTimeout: string;
  mapLegendTitle: string;
  mapLegendSize: string;
  mapLegendRing: string;
  mapLegendStale: string;
  legendAvailability: readonly { label: string; description: string }[];
  legendActivity: readonly { label: string; description: string }[];
  stationSelected: string;
  stationIdCapacity: (id: string, capacity: string) => string;
  stationBikes: string;
  stationAnchors: string;
  stationOccupancy: string;
  stationRotation: string;
  stationNoData: string;
  stationChart: string;
  stationFirst: string;
  stationLast: string;
  stationObservationNote: string;
  stationClose: string;
  stationOpen: string;
  stationStaleNote: string;
  stationPopupFirst: string;
  stationPopupLast: string;
  timelineLabel: string;
  prevFrame: string;
  nextFrame: string;
  play: string;
  pause: string;
  replay: string;
  granularityLabel: string;
  granularity: { week: string; day: string; month: string };
  monthLabel: string;
  monthAria: string;
  metricLabel: string;
  metricOptions: { availability: string; activity: string };
  speedLabel: string;
  sliderAria: string;
  changesTitle: string;
  changesNoPrevious: string;
  changeBikes: string;
  changeOccupancy: string;
  changeActivity: string;
  changeStations: string;
  changePoints: string;
  eventsTitle: string;
  eventsNote: string;
  eventsCurrent: string;
  eventsNoneCurrent: string;
  eventsTimelineAria: (count: string) => string;
  eventsListSummary: (count: string) => string;
  eventsOpen: string;
  eventsPeriod: (from: string, to: string) => string;
  stationDetailTitle: string;
  relatedTitle: string;
  related: {
    reports: { label: string; description: string };
    methodology: { label: string; description: string };
    stations: { label: string; description: string };
    events: { label: string; description: string };
  };
  methodologyTitle: string;
  methodologyNotes: readonly string[];
};

const ES_COPY: EvolutionCopy = {
  eyebrow: 'Historial observado',
  title: ({ system, city }) => `Evolución de la red ${system} ${city}`,
  description:
    'Reproduce día a día cómo cambian la disponibilidad y la rotación estimada de cada estación. Los colores muestran el estado de cada punto, el tamaño representa su capacidad actual y los anillos señalan las estaciones que aparecen por primera vez en los datos.',
  metaRangeEmpty: 'Sin series históricas',
  metaStations: (count) => `${count} estaciones`,
  metaDays: (count) => `${count} días de datos`,
  metaUpdating: 'Actualizando…',
  actionReplay: '▶ Reproducir evolución',
  actionPresent: 'Ir al presente',
  shareTitle: ({ system, city }) => `Evolución de ${system} ${city}`,
  shareText: ({ frame, metric }) => `Instante del timelapse: ${frame} · ${metric}`,
  emptyTitle: 'Todavía no hay fotogramas para mostrar',
  emptyBody:
    'La visualización necesita agregados diarios o el estado actual de las estaciones. Vuelve a intentarlo cuando el pipeline de datos haya generado el primer rollup.',
  noData: 'Sin datos',
  findingsTitle: 'Qué cambia entre el inicio y el final',
  findingsSubtitle: 'Basado en el primer fotograma con cobertura completa y el último disponible.',
  metricStations: 'Estaciones observadas',
  metricStationsDetail: 'Con datos en este fotograma',
  metricStationsPartial: 'Fotograma con cobertura parcial',
  metricBikes: 'Bicis disponibles',
  metricBikesDetail: 'Suma de la media de bicis por estación',
  metricOccupancy: 'Ocupación media',
  metricOccupancyDetail: 'Bicis respecto a la capacidad actual',
  metricActivity: 'Rotación estimada',
  metricActivityDetail: 'Movimientos diarios por estación',
  frameDateLabel: 'Fecha del fotograma',
  frameUpdated: (date) => `Serie actualizada ${date}`,
  frameCounter: (current, total) => `${current} de ${total} fotogramas`,
  partialBadge: 'Cobertura parcial',
  mapLoading: 'Cargando mapa…',
  mapRegionLabel: 'Mapa de evolución de estaciones',
  mapFullscreenEnter: 'Pantalla completa',
  mapFullscreenExit: 'Salir de pantalla completa',
  mapZoomIn: 'Acercar mapa',
  mapZoomOut: 'Alejar mapa',
  mapCenter: 'Centrar mapa',
  mapShowDistricts: 'Ver distritos',
  mapHideDistricts: 'Ocultar distritos',
  mapLight: 'Mapa claro',
  mapDark: 'Mapa oscuro',
  mapTimeout: 'El mapa base está tardando. Los marcadores seguirán actualizándose igualmente.',
  mapLegendTitle: 'Leyenda',
  mapLegendSize: 'Tamaño: capacidad actual de la estación.',
  mapLegendRing: 'Anillo: primera observación en este fotograma.',
  mapLegendStale: 'Opacidad baja: dato recurrente de un hueco de muestreo.',
  legendAvailability: [
    { label: 'Llena', description: 'sin huecos libres de media' },
    { label: 'Equilibrada', description: 'más del 55 % de bicis' },
    { label: 'Poca disponibilidad', description: 'entre el 25 % y el 55 %' },
    { label: 'Casi vacía', description: '25 % o menos de bicis' },
    { label: 'Sin bicis', description: 'ninguna bici disponible' },
    { label: 'Sin datos', description: 'sin capacidad declarada' },
  ],
  legendActivity: [
    { label: 'Muy baja', description: 'menos de 1 movimiento/día' },
    { label: 'Baja', description: 'entre 1 y 4 movimientos/día' },
    { label: 'Alta', description: 'entre 4 y 10 movimientos/día' },
    { label: 'Muy alta', description: 'más de 10 movimientos/día' },
  ],
  stationSelected: 'Estación seleccionada',
  stationIdCapacity: (id, capacity) => `ID ${id} · capacidad ${capacity}`,
  stationBikes: 'Bicis',
  stationAnchors: 'Huecos',
  stationOccupancy: 'Ocupación',
  stationRotation: 'Rotación/día',
  stationNoData: 'Sin datos en el fotograma actual.',
  stationChart: 'Ocupación a lo largo del tiempo',
  stationFirst: 'Primera observación',
  stationLast: 'Última observación',
  stationObservationNote:
    'No son fechas oficiales de apertura o cierre. La primera y la última observación indican cuándo aparece o deja de verse la estación en los datos.',
  stationClose: 'Cerrar detalle',
  stationOpen: 'Abrir ficha de la estación',
  stationStaleNote: 'Valor recurrente de un hueco de datos.',
  stationPopupFirst: 'Primera observación',
  stationPopupLast: 'Última',
  timelineLabel: 'Controles de la línea de tiempo',
  prevFrame: 'Fotograma anterior',
  nextFrame: 'Fotograma siguiente',
  play: 'Reproducir',
  pause: 'Pausar',
  replay: 'Reproducir',
  granularityLabel: 'Granularidad temporal',
  granularity: { week: 'Semana', day: 'Día', month: 'Mes' },
  monthLabel: 'Mes',
  monthAria: 'Mes del timelapse diario',
  metricLabel: 'Métrica del mapa',
  metricOptions: { availability: 'Disponibilidad', activity: 'Actividad' },
  speedLabel: 'Velocidad',
  sliderAria: 'Seleccionar fecha del timelapse',
  changesTitle: 'Cambio respecto al fotograma anterior',
  changesNoPrevious: 'Primer fotograma: no hay comparación anterior.',
  changeBikes: 'Bicis',
  changeOccupancy: 'Ocupación',
  changeActivity: 'Actividad',
  changeStations: 'Estaciones',
  changePoints: 'puntos porcentuales',
  eventsTitle: 'Eventos en el calendario',
  eventsNote:
    'Marcas de eventos reales del calendario local. Contexto para leer el periodo; no implican causalidad.',
  eventsCurrent: 'En este fotograma',
  eventsNoneCurrent: 'Ningún evento del calendario coincide con este fotograma.',
  eventsTimelineAria: (count) => `Línea de tiempo con ${count} marcas de eventos`,
  eventsListSummary: (count) => `Ver eventos marcados (${count})`,
  eventsOpen: 'Ver ficha del evento',
  eventsPeriod: (from, to) => (from === to ? from : `${from} → ${to}`),
  stationDetailTitle: 'Detalle de estación',
  relatedTitle: 'Más contexto',
  related: {
    reports: { label: 'Informes mensuales', description: 'Lectura cerrada de cada mes, con cobertura y exportaciones.' },
    methodology: { label: 'Metodología', description: 'Definiciones de actividad, disponibilidad y límites.' },
    stations: { label: 'Directorio de estaciones', description: 'Consulta la red y el estado actual por estación.' },
    events: { label: 'Calendario de eventos', description: 'Festivos y acontecimientos que contextualizan la actividad.' },
  },
  methodologyTitle: 'Nota metodológica',
  methodologyNotes: [
    'Los días son UTC y coinciden con los agregados diarios de estación; el último fotograma puede incluir el estado en vivo.',
    'La primera y la última observación indican cuándo una estación aparece o deja de verse en los datos, no una apertura o cierre oficial.',
    'El tamaño usa la capacidad actual: el proyecto no guarda el histórico de cambios de capacidad.',
    'La actividad es una estimación de rotación a partir de los mínimos y máximos de bicis y anclajes; no cuenta viajes reales.',
    'Los huecos de muestreo se heredan con opacidad reducida y su rotación se muestra como cero para no inventar movimientos.',
    'El último fotograma de la serie semanal o mensual puede estar incompleto; se marca como cobertura parcial.',
  ],
};

const EN_COPY: EvolutionCopy = {
  eyebrow: 'Observed history',
  title: ({ system, city }) => `Network evolution ${system} ${city}`,
  description:
    'Replay day by day how availability and estimated turnover change at each station. Colours show each point state, size represents current capacity and rings mark stations appearing for the first time in the data.',
  metaRangeEmpty: 'No historical series',
  metaStations: (count) => `${count} stations`,
  metaDays: (count) => `${count} days of data`,
  metaUpdating: 'Updating…',
  actionReplay: '▶ Replay evolution',
  actionPresent: 'Go to present',
  shareTitle: ({ system, city }) => `Evolution of ${system} ${city}`,
  shareText: ({ frame, metric }) => `Timelapse instant: ${frame} · ${metric}`,
  emptyTitle: 'No frames to show yet',
  emptyBody:
    'The visualisation needs daily aggregates or the current station status. Try again once the data pipeline has produced the first rollup.',
  noData: 'No data',
  findingsTitle: 'What changes between start and end',
  findingsSubtitle: 'Based on the first frame with full coverage and the latest available frame.',
  metricStations: 'Observed stations',
  metricStationsDetail: 'With data in this frame',
  metricStationsPartial: 'Frame with partial coverage',
  metricBikes: 'Available bikes',
  metricBikesDetail: 'Sum of average bikes per station',
  metricOccupancy: 'Average occupancy',
  metricOccupancyDetail: 'Bikes relative to current capacity',
  metricActivity: 'Estimated turnover',
  metricActivityDetail: 'Daily movements per station',
  frameDateLabel: 'Frame date',
  frameUpdated: (date) => `Series updated ${date}`,
  frameCounter: (current, total) => `${current} of ${total} frames`,
  partialBadge: 'Partial coverage',
  mapLoading: 'Loading map…',
  mapRegionLabel: 'Station evolution map',
  mapFullscreenEnter: 'Full screen',
  mapFullscreenExit: 'Exit full screen',
  mapZoomIn: 'Zoom in map',
  mapZoomOut: 'Zoom out map',
  mapCenter: 'Centre map',
  mapShowDistricts: 'Show districts',
  mapHideDistricts: 'Hide districts',
  mapLight: 'Light map',
  mapDark: 'Dark map',
  mapTimeout: 'The base map is taking long. Markers will keep updating anyway.',
  mapLegendTitle: 'Legend',
  mapLegendSize: 'Size: current station capacity.',
  mapLegendRing: 'Ring: first observation in this frame.',
  mapLegendStale: 'Low opacity: carried value across a sampling gap.',
  legendAvailability: [
    { label: 'Full', description: 'no free docks on average' },
    { label: 'Balanced', description: 'more than 55% bikes' },
    { label: 'Low availability', description: 'between 25% and 55%' },
    { label: 'Nearly empty', description: '25% or fewer bikes' },
    { label: 'No bikes', description: 'no bikes available' },
    { label: 'No data', description: 'no capacity declared' },
  ],
  legendActivity: [
    { label: 'Very low', description: 'under 1 movement/day' },
    { label: 'Low', description: 'between 1 and 4 movements/day' },
    { label: 'High', description: 'between 4 and 10 movements/day' },
    { label: 'Very high', description: 'over 10 movements/day' },
  ],
  stationSelected: 'Selected station',
  stationIdCapacity: (id, capacity) => `ID ${id} · capacity ${capacity}`,
  stationBikes: 'Bikes',
  stationAnchors: 'Docks',
  stationOccupancy: 'Occupancy',
  stationRotation: 'Turnover/day',
  stationNoData: 'No data in the current frame.',
  stationChart: 'Occupancy over time',
  stationFirst: 'First observation',
  stationLast: 'Last observation',
  stationObservationNote:
    'These are not official opening or closing dates. First and last observations show when a station appears or stops being seen in the data.',
  stationClose: 'Close detail',
  stationOpen: 'Open station page',
  stationStaleNote: 'Carried value from a sampling gap.',
  stationPopupFirst: 'First observation',
  stationPopupLast: 'Last',
  timelineLabel: 'Timeline controls',
  prevFrame: 'Previous frame',
  nextFrame: 'Next frame',
  play: 'Play',
  pause: 'Pause',
  replay: 'Replay',
  granularityLabel: 'Time granularity',
  granularity: { week: 'Week', day: 'Day', month: 'Month' },
  monthLabel: 'Month',
  monthAria: 'Month for daily timelapse',
  metricLabel: 'Map metric',
  metricOptions: { availability: 'Availability', activity: 'Activity' },
  speedLabel: 'Speed',
  sliderAria: 'Select timelapse date',
  changesTitle: 'Change from previous frame',
  changesNoPrevious: 'First frame: no previous comparison.',
  changeBikes: 'Bikes',
  changeOccupancy: 'Occupancy',
  changeActivity: 'Activity',
  changeStations: 'Stations',
  changePoints: 'percentage points',
  eventsTitle: 'Calendar events',
  eventsNote:
    'Marks from real events in the local calendar. Context for reading the period; they do not imply causality.',
  eventsCurrent: 'In this frame',
  eventsNoneCurrent: 'No calendar event matches this frame.',
  eventsTimelineAria: (count) => `Timeline with ${count} event marks`,
  eventsListSummary: (count) => `View marked events (${count})`,
  eventsOpen: 'Open event page',
  eventsPeriod: (from, to) => (from === to ? from : `${from} → ${to}`),
  stationDetailTitle: 'Station detail',
  relatedTitle: 'More context',
  related: {
    reports: { label: 'Monthly reports', description: 'Closed monthly reading with coverage and exports.' },
    methodology: { label: 'Methodology', description: 'Definitions of activity, availability and limits.' },
    stations: { label: 'Station directory', description: 'Browse the network and current status by station.' },
    events: { label: 'Events calendar', description: 'Holidays and events that contextualise activity.' },
  },
  methodologyTitle: 'Methodological note',
  methodologyNotes: [
    'Days are UTC and match daily station aggregates; the last frame may include live status.',
    'First and last observations show when a station appears or stops being seen in the data, not an official opening or closing.',
    'Size uses current capacity: the project does not store historical capacity changes.',
    'Activity is a turnover estimate from minimum and maximum bikes and docks; it does not count real trips.',
    'Sampling gaps are carried with reduced opacity and their turnover is shown as zero to avoid inventing movements.',
    'The last frame of the weekly or monthly series may be incomplete; it is marked as partial coverage.',
  ],
};

export function getEvolutionCopy(locale: Locale): EvolutionCopy {
  return locale === 'en' ? EN_COPY : ES_COPY;
}

export function localizeLegend(
  legend: readonly { color: string; icon: string; label: string; description: string }[],
  metric: 'availability' | 'activity',
  copy: EvolutionCopy,
): Array<{ color: string; icon: string; label: string; description: string }> {
  const localized = metric === 'activity' ? copy.legendActivity : copy.legendAvailability;
  return legend.map((entry, index) => ({
    ...entry,
    label: localized[index]?.label ?? entry.label,
    description: localized[index]?.description ?? entry.description,
  }));
}
