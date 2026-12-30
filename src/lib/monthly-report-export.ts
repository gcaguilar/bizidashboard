import type { CsvRow, CsvSection } from '@/lib/csv';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  localizeMonthlyReport,
  localizeReportExportSectionTitle,
  localizeServiceCause,
} from '@/lib/i18n/reports';
import type { MonthlyReport } from '@/lib/monthly-report';
import { formatMonthLabel } from '@/lib/months';
import { getServiceCauseLabel } from '@/lib/service-calendar';

/**
 * Exportacion de un informe mensual a tablas planas. Modulo puro: mapea el
 * payload ya ensamblado a secciones (titulo + cabeceras + filas). El seam de
 * CSV (`@/lib/csv`) se encarga del escapado y de la respuesta HTTP, de modo que
 * aqui no se serializa ni se neutraliza nada a mano.
 *
 * El locale es opcional y por defecto español: los ids de seccion y los datos
 * numericos se mantienen, mientras que titulos, cabeceras, etiquetas y texto
 * narrativo se traducen al ingles cuando se solicita `locale=en`.
 */

export const REPORT_EXPORT_SECTION_IDS = [
  'resumen',
  'tendencias-mensuales',
  'tendencias-diarias',
  'tendencias-horarias',
  'barrios',
  'problemas-friccion',
  'problemas-manana',
  'problemas-episodios',
  'redistribucion',
  'anomalias',
  'estaciones-top',
  'estaciones-menos-usadas',
  'conclusiones',
  'hallazgos',
  'recomendaciones',
] as const;

export type ReportExportSectionId = (typeof REPORT_EXPORT_SECTION_IDS)[number];

const SECTION_TITLES: Record<ReportExportSectionId, string> = {
  resumen: 'Resumen',
  'tendencias-mensuales': 'Tendencias mensuales',
  'tendencias-diarias': 'Tendencias diarias',
  'tendencias-horarias': 'Perfil horario',
  barrios: 'Barrios',
  'problemas-friccion': 'Estaciones con más fricción',
  'problemas-manana': 'Fricción en la franja de mañana',
  'problemas-episodios': 'Episodios críticos más largos',
  redistribucion: 'Redistribución',
  anomalias: 'Picos anómalos',
  'estaciones-top': 'Estaciones con más uso',
  'estaciones-menos-usadas': 'Estaciones menos usadas',
  conclusiones: 'Conclusiones',
  hallazgos: 'Hallazgos',
  recomendaciones: 'Recomendaciones',
};

const HEADERS_EN: Record<string, string> = {
  metrica: 'metric',
  valor: 'value',
  mes: 'month',
  dia: 'day',
  hora: 'hour',
  muestras: 'samples',
  movimiento_estimado: 'estimated_movement',
  ocupacion_media: 'average_occupancy',
  estaciones_activas: 'active_stations',
  bicis_disponibles_media: 'avg_bikes_available',
  ranking: 'ranking',
  barrio: 'district',
  estaciones: 'stations',
  horas_vacio: 'empty_hours',
  horas_lleno: 'full_hours',
  horas_totales: 'total_hours',
  horas_friccion: 'friction_hours',
  tasa_friccion: 'friction_rate',
  estacion_id: 'station_id',
  estacion: 'station',
  horas_manana: 'morning_hours',
  horas_vacio_manana: 'morning_empty_hours',
  horas_lleno_manana: 'morning_full_hours',
  tasa_vacio_manana: 'morning_empty_rate',
  tasa_lleno_manana: 'morning_full_rate',
  tasa_friccion_manana: 'morning_friction_rate',
  episodios: 'episodes',
  media_vacio_min: 'avg_empty_min',
  media_lleno_min: 'avg_full_min',
  max_vacio_min: 'max_empty_min',
  max_lleno_min: 'max_full_min',
  rotacion: 'rotation',
  baseline: 'baseline',
  desviacion: 'deviation',
  z: 'z',
  direccion: 'direction',
  causa: 'cause',
  demanda_media: 'average_demand',
  conclusion: 'conclusion',
  titulo: 'title',
  detalle: 'detail',
  recomendacion: 'recommendation',
};

const SUMMARY_LABELS: Record<
  Locale,
  {
    month: string;
    summary: string;
    activityIndex: string;
    averageOccupancy: string;
    activeStations: string;
    samples: string;
    coveredDays: string;
    expectedDays: string;
    peakHour: string;
    demandDelta: string;
    occupancyDelta: string;
    networkFriction: string;
    estimatedRotation: string;
    generatedAt: string;
  }
> = {
  es: {
    month: 'Mes',
    summary: 'Resumen',
    activityIndex: 'Índice de actividad',
    averageOccupancy: 'Ocupación media',
    activeStations: 'Estaciones activas',
    samples: 'Muestras',
    coveredDays: 'Días cubiertos',
    expectedDays: 'Días esperados',
    peakHour: 'Hora punta',
    demandDelta: 'Variación demanda vs mes anterior',
    occupancyDelta: 'Variación ocupación vs mes anterior',
    networkFriction: 'Fricción de red',
    estimatedRotation: 'Rotación estimada',
    generatedAt: 'Generado en',
  },
  en: {
    month: 'Month',
    summary: 'Summary',
    activityIndex: 'Activity index',
    averageOccupancy: 'Average occupancy',
    activeStations: 'Active stations',
    samples: 'Samples',
    coveredDays: 'Covered days',
    expectedDays: 'Expected days',
    peakHour: 'Peak hour',
    demandDelta: 'Demand change vs previous month',
    occupancyDelta: 'Occupancy change vs previous month',
    networkFriction: 'Network friction',
    estimatedRotation: 'Estimated rotation',
    generatedAt: 'Generated at',
  },
};

const DISTRICT_RANKING_LABELS: Record<
  Locale,
  { mostActive: string; leastActive: string; undersupplied: string }
> = {
  es: {
    mostActive: 'Más activos',
    leastActive: 'Menos usados',
    undersupplied: 'Desabastecimiento',
  },
  en: {
    mostActive: 'Most active',
    leastActive: 'Least used',
    undersupplied: 'Undersupplied',
  },
};

export type ReportExportSection = CsvSection & { id: ReportExportSectionId };

export function isReportExportSectionId(value: string): value is ReportExportSectionId {
  return (REPORT_EXPORT_SECTION_IDS as readonly string[]).includes(value);
}

/** Ordered (id, title) list for UI that offers per-section exports. */
export function listReportExportSections(
  locale: Locale = DEFAULT_LOCALE
): Array<{ id: ReportExportSectionId; title: string }> {
  return REPORT_EXPORT_SECTION_IDS.map((id) => ({
    id,
    title: localizeReportExportSectionTitle(id, SECTION_TITLES[id], locale),
  }));
}

export function monthlyReportCsvFilename(
  monthKey: string,
  locale: Locale = DEFAULT_LOCALE,
  sectionId?: string
): string {
  const prefix = locale === 'en' ? 'report' : 'informe';
  return sectionId
    ? `${prefix}-${monthKey}-${sectionId}.csv`
    : `${prefix}-${monthKey}.csv`;
}

function localizeHeader(header: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) {
    return header;
  }
  return HEADERS_EN[header] ?? header;
}

function section(
  id: ReportExportSectionId,
  headers: string[],
  rows: CsvRow[],
  locale: Locale
): ReportExportSection {
  return {
    id,
    title: localizeReportExportSectionTitle(id, SECTION_TITLES[id], locale),
    headers: headers.map((header) => localizeHeader(header, locale)),
    rows,
  };
}

function anomalyCauseLabel(
  cause: MonthlyReport['anomalies'][number]['cause'],
  locale: Locale
): string | null {
  if (!cause) {
    return null;
  }
  if (locale === DEFAULT_LOCALE) {
    return `${getServiceCauseLabel(cause.kind)}: ${cause.label}`;
  }
  return localizeServiceCause(cause, locale);
}

export function buildReportExportSections(
  report: MonthlyReport,
  locale: Locale = DEFAULT_LOCALE
): ReportExportSection[] {
  const localized = localizeMonthlyReport(report, locale);
  const { headline, redistribution } = localized;
  const summary = SUMMARY_LABELS[locale];
  const rankings = DISTRICT_RANKING_LABELS[locale];

  return [
    section(
      'resumen',
      ['metrica', 'valor'],
      [
        [summary.month, formatMonthLabel(localized.monthKey, locale)],
        [summary.summary, localized.summary],
        [summary.activityIndex, headline.demandScore],
        [summary.averageOccupancy, headline.avgOccupancy],
        [summary.activeStations, headline.activeStations],
        [summary.samples, headline.sampleCount],
        [summary.coveredDays, headline.coveredDays],
        [summary.expectedDays, headline.expectedDays],
        [summary.peakHour, headline.peakHour],
        [summary.demandDelta, headline.demandDeltaRatio],
        [summary.occupancyDelta, headline.occupancyDeltaRatio],
        [summary.networkFriction, redistribution.networkFrictionRate],
        [summary.estimatedRotation, redistribution.rotation],
        [summary.generatedAt, localized.generatedAt],
      ],
      locale
    ),
    section(
      'tendencias-mensuales',
      ['mes', 'movimiento_estimado', 'ocupacion_media', 'estaciones_activas', 'muestras'],
      localized.trends.monthly.map((row) => [
        row.monthKey,
        row.demandScore,
        row.avgOccupancy,
        row.activeStations,
        row.sampleCount,
      ]),
      locale
    ),
    section(
      'tendencias-diarias',
      ['dia', 'movimiento_estimado', 'ocupacion_media', 'muestras'],
      localized.trends.daily.map((row) => [
        row.day,
        row.demandScore,
        row.avgOccupancy,
        row.sampleCount,
      ]),
      locale
    ),
    section(
      'tendencias-horarias',
      ['hora', 'ocupacion_media', 'bicis_disponibles_media', 'muestras'],
      localized.trends.hourly.map((row) => [
        row.hour,
        row.avgOccupancy,
        row.avgBikesAvailable,
        row.sampleCount,
      ]),
      locale
    ),
    section(
      'barrios',
      [
        'ranking',
        'barrio',
        'movimiento_estimado',
        'ocupacion_media',
        'estaciones',
        'horas_vacio',
        'horas_lleno',
        'horas_totales',
        'tasa_friccion',
      ],
      [
        ...localized.districts.mostActive.map((district) => [
          rankings.mostActive,
          district.district,
          district.demandScore,
          district.avgOccupancy,
          district.stations,
          district.emptyHours,
          district.fullHours,
          district.totalHours,
          district.frictionRate,
        ]),
        ...localized.districts.leastActive.map((district) => [
          rankings.leastActive,
          district.district,
          district.demandScore,
          district.avgOccupancy,
          district.stations,
          district.emptyHours,
          district.fullHours,
          district.totalHours,
          district.frictionRate,
        ]),
        ...localized.districts.undersupplied.map((district) => [
          rankings.undersupplied,
          district.district,
          district.demandScore,
          district.avgOccupancy,
          district.stations,
          district.emptyHours,
          district.fullHours,
          district.totalHours,
          district.frictionRate,
        ]),
      ] as CsvRow[],
      locale
    ),
    section(
      'problemas-friccion',
      [
        'estacion_id',
        'estacion',
        'barrio',
        'horas_vacio',
        'horas_lleno',
        'horas_totales',
        'horas_friccion',
        'tasa_friccion',
      ],
      localized.problemSpots.worstFriction.map((spot) => [
        spot.stationId,
        spot.stationName,
        spot.district,
        spot.emptyHours,
        spot.fullHours,
        spot.totalHours,
        spot.frictionHours,
        spot.frictionRate,
      ]),
      locale
    ),
    section(
      'problemas-manana',
      [
        'estacion_id',
        'estacion',
        'barrio',
        'horas_manana',
        'horas_vacio_manana',
        'horas_lleno_manana',
        'tasa_vacio_manana',
        'tasa_lleno_manana',
        'tasa_friccion_manana',
      ],
      localized.problemSpots.worstMorning.map((spot) => [
        spot.stationId,
        spot.stationName,
        spot.district,
        spot.morningHours,
        spot.morningEmptyHours,
        spot.morningFullHours,
        spot.morningEmptyRate,
        spot.morningFullRate,
        spot.morningFrictionRate,
      ]),
      locale
    ),
    section(
      'problemas-episodios',
      [
        'estacion_id',
        'estacion',
        'barrio',
        'episodios',
        'media_vacio_min',
        'media_lleno_min',
        'max_vacio_min',
        'max_lleno_min',
      ],
      localized.problemSpots.longestEpisodes.map((spot) => [
        spot.stationId,
        spot.stationName,
        spot.district,
        spot.episodeCount,
        spot.avgEmptyEpisodeMinutes,
        spot.avgFullEpisodeMinutes,
        spot.maxEmptyEpisodeMinutes,
        spot.maxFullEpisodeMinutes,
      ]),
      locale
    ),
    section(
      'redistribucion',
      ['estacion_id', 'estacion', 'barrio', 'rotacion', 'horas_friccion', 'tasa_friccion'],
      redistribution.ineffectiveStations.map((spot) => [
        spot.stationId,
        spot.stationName,
        spot.district,
        spot.rotation,
        spot.frictionHours,
        spot.frictionRate,
      ]),
      locale
    ),
    section(
      'anomalias',
      ['dia', 'movimiento_estimado', 'baseline', 'desviacion', 'z', 'direccion', 'causa'],
      localized.anomalies.map((anomaly) => [
        anomaly.day,
        anomaly.demandScore,
        anomaly.baseline,
        anomaly.deviationRatio,
        anomaly.zScore,
        anomaly.direction,
        anomalyCauseLabel(anomaly.cause, locale),
      ]),
      locale
    ),
    section(
      'estaciones-top',
      ['estacion_id', 'estacion', 'demanda_media'],
      localized.topStations.map((station) => [
        station.stationId,
        station.stationName,
        station.avgDemand,
      ]),
      locale
    ),
    section(
      'estaciones-menos-usadas',
      ['estacion_id', 'estacion', 'demanda_media'],
      localized.leastUsedStations.map((station) => [
        station.stationId,
        station.stationName,
        station.avgDemand,
      ]),
      locale
    ),
    section(
      'conclusiones',
      ['conclusion'],
      localized.monthlyConclusions.map((conclusion) => [conclusion]),
      locale
    ),
    section(
      'hallazgos',
      ['titulo', 'detalle'],
      localized.highlights.map((highlight) => [highlight.title, highlight.detail]),
      locale
    ),
    section(
      'recomendaciones',
      ['recomendacion'],
      localized.recommendations.map((recommendation) => [recommendation]),
      locale
    ),
  ];
}

export function getReportExportSection(
  report: MonthlyReport,
  id: ReportExportSectionId,
  locale: Locale = DEFAULT_LOCALE
): ReportExportSection {
  return buildReportExportSections(report, locale).find(
    (candidate) => candidate.id === id
  ) as ReportExportSection;
}
