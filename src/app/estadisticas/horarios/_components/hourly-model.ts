import type { Locale } from '@/lib/i18n/locales';

/**
 * Modelo puro de la landing de horarios. La fuente son agregados horarios
 * reales (`HourlyStationStat`) leídos en servidor y convertidos a la zona
 * local de la instancia. Ninguna celda sin muestras suficientes se pinta como
 * cero: queda como `reliable: false` para que la UI muestre un hueco.
 */
export const HOURLY_PERIODS = [7, 14, 30] as const;
export type HourlyPeriodDays = (typeof HOURLY_PERIODS)[number];

export const MIN_HOURLY_SAMPLES = 3;
export const HEATMAP_DAYS_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export type HourlyDayType = 'weekday' | 'weekend';

export type HourlyRawRow = {
  hour: number;
  occupancyAvg: number;
  bikesAvg: number;
  anchorsAvg: number;
  demandAvg: number;
  sampleCount: number;
};

export type HourlyDayTypeRawRow = HourlyRawRow & { dayType: HourlyDayType };
export type HourlyHeatmapRawRow = HourlyRawRow & { dayOfWeek: number };

export type HourlyStationRawRow = {
  stationId: string;
  stationName: string;
  capacity: number;
  occupancyAvg: number;
  bikesAvg: number;
  anchorsAvg: number;
  demandAvg: number;
  emptyShare: number;
  fullShare: number;
  sampleCount: number;
};

export type HourlyCoverageRaw = {
  firstAt: string | null;
  lastAt: string | null;
  observedDays: number;
  observedStations: number;
  sampleCount: number;
  bucketCount: number;
};

export type HourlyRawData = {
  coverage: HourlyCoverageRaw;
  hourly: HourlyRawRow[];
  byDayType: HourlyDayTypeRawRow[];
  heatmap: HourlyHeatmapRawRow[];
  stations: HourlyStationRawRow[];
};

export type HourlyPoint = {
  hour: number;
  occupancyAvg: number | null;
  bikesAvg: number | null;
  anchorsAvg: number | null;
  demandAvg: number | null;
  sampleCount: number;
  reliable: boolean;
};

export type HourlyHeatmapCell = {
  dayOfWeek: number;
  hour: number;
  occupancyAvg: number | null;
  bikesAvg: number | null;
  anchorsAvg: number | null;
  demandAvg: number | null;
  sampleCount: number;
  reliable: boolean;
};

export type HourlyDayTypeSummary = {
  dayType: HourlyDayType;
  points: HourlyPoint[];
  coveredHours: number;
  avgOccupancy: number | null;
  avgBikes: number | null;
  avgAnchors: number | null;
  avgDemand: number | null;
  peakDemandHour: number | null;
  peakBikesHour: number | null;
  peakAnchorsHour: number | null;
};

export type HourlyStationInsight = {
  id: string;
  name: string;
  capacity: number;
  occupancyAvg: number;
  bikesAvg: number;
  anchorsAvg: number;
  demandAvg: number;
  emptyShare: number;
  fullShare: number;
  sampleCount: number;
};

export type HourlyCoverage = HourlyCoverageRaw & {
  periodDays: number;
  ratio: number;
  isPartial: boolean;
  heatmapCellsWithData: number;
  heatmapCellsReliable: number;
  totalHeatmapCells: number;
};

export type HourlySummary = {
  peakActivityHour: number | null;
  peakActivityValue: number | null;
  peakBikesHour: number | null;
  peakBikesValue: number | null;
  peakAnchorsHour: number | null;
  peakAnchorsValue: number | null;
  lowestOccupancyHour: number | null;
  lowestOccupancyValue: number | null;
  avgOccupancy: number | null;
  avgDemand: number | null;
};

export type HourlyPatternsModel = {
  periodDays: HourlyPeriodDays;
  generatedAt: string;
  hasData: boolean;
  coverage: HourlyCoverage;
  hourly: HourlyPoint[];
  byDayType: HourlyDayTypeSummary[];
  heatmap: HourlyHeatmapCell[];
  stationsByActivity: HourlyStationInsight[];
  stationsByRisk: HourlyStationInsight[];
  summary: HourlySummary;
};

function finiteNumber(value: unknown): number | null {
  const parsed = typeof value === 'bigint' ? Number(value) : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function positiveCount(value: unknown): number {
  const parsed = finiteNumber(value);
  return parsed === null ? 0 : Math.max(0, parsed);
}

function isEmptyHour(value: unknown): boolean {
  return !Number.isInteger(Number(value)) || Number(value) < 0 || Number(value) > 23;
}

function normalizePoint(row: HourlyRawRow | undefined, hour: number): HourlyPoint {
  const sampleCount = positiveCount(row?.sampleCount);
  const occupancyAvg = finiteNumber(row?.occupancyAvg);
  const bikesAvg = finiteNumber(row?.bikesAvg);
  const anchorsAvg = finiteNumber(row?.anchorsAvg);
  const demandAvg = finiteNumber(row?.demandAvg);
  const reliable =
    sampleCount >= MIN_HOURLY_SAMPLES &&
    occupancyAvg !== null &&
    bikesAvg !== null &&
    anchorsAvg !== null &&
    demandAvg !== null;

  return {
    hour,
    occupancyAvg: reliable ? occupancyAvg : null,
    bikesAvg: reliable ? bikesAvg : null,
    anchorsAvg: reliable ? anchorsAvg : null,
    demandAvg: reliable ? demandAvg : null,
    sampleCount,
    reliable,
  };
}

function normalizeHeatmapCell(row: HourlyHeatmapRawRow | undefined, dayOfWeek: number, hour: number): HourlyHeatmapCell {
  const sampleCount = positiveCount(row?.sampleCount);
  const occupancyAvg = finiteNumber(row?.occupancyAvg);
  const bikesAvg = finiteNumber(row?.bikesAvg);
  const anchorsAvg = finiteNumber(row?.anchorsAvg);
  const demandAvg = finiteNumber(row?.demandAvg);
  const reliable =
    sampleCount >= MIN_HOURLY_SAMPLES &&
    occupancyAvg !== null &&
    bikesAvg !== null &&
    anchorsAvg !== null &&
    demandAvg !== null;

  return {
    dayOfWeek,
    hour,
    occupancyAvg: reliable ? occupancyAvg : null,
    bikesAvg: reliable ? bikesAvg : null,
    anchorsAvg: reliable ? anchorsAvg : null,
    demandAvg: reliable ? demandAvg : null,
    sampleCount,
    reliable,
  };
}

function averageOf(points: HourlyPoint[], key: 'occupancyAvg' | 'bikesAvg' | 'anchorsAvg' | 'demandAvg'): number | null {
  const values = points
    .map((point) => point[key])
    .filter((value): value is number => value !== null && Number.isFinite(value));
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function peakOf(points: HourlyPoint[], key: 'demandAvg' | 'bikesAvg' | 'anchorsAvg'): { hour: number | null; value: number | null } {
  let best: { hour: number; value: number } | null = null;
  for (const point of points) {
    const value = point[key];
    if (value === null) continue;
    if (!best || value > best.value) {
      best = { hour: point.hour, value };
    }
  }
  return best ? { hour: best.hour, value: best.value } : { hour: null, value: null };
}

function lowestOf(points: HourlyPoint[], key: 'occupancyAvg'): { hour: number | null; value: number | null } {
  let best: { hour: number; value: number } | null = null;
  for (const point of points) {
    const value = point[key];
    if (value === null) continue;
    if (!best || value < best.value) {
      best = { hour: point.hour, value };
    }
  }
  return best ? { hour: best.hour, value: best.value } : { hour: null, value: null };
}

function buildDayTypeSummary(dayType: HourlyDayType, rows: HourlyDayTypeRawRow[]): HourlyDayTypeSummary {
  const byHour = new Map<number, HourlyDayTypeRawRow>();
  for (const row of rows) {
    if (row.dayType !== dayType || isEmptyHour(row.hour)) continue;
    byHour.set(Number(row.hour), row);
  }
  const points = Array.from({ length: 24 }, (_, hour) => normalizePoint(byHour.get(hour), hour));
  const coveredPoints = points.filter((point) => point.reliable);
  const peakDemand = peakOf(points, 'demandAvg');
  const peakBikes = peakOf(points, 'bikesAvg');
  const peakAnchors = peakOf(points, 'anchorsAvg');

  return {
    dayType,
    points,
    coveredHours: coveredPoints.length,
    avgOccupancy: averageOf(coveredPoints, 'occupancyAvg'),
    avgBikes: averageOf(coveredPoints, 'bikesAvg'),
    avgAnchors: averageOf(coveredPoints, 'anchorsAvg'),
    avgDemand: averageOf(coveredPoints, 'demandAvg'),
    peakDemandHour: peakDemand.hour,
    peakBikesHour: peakBikes.hour,
    peakAnchorsHour: peakAnchors.hour,
  };
}

function normalizeStation(row: HourlyStationRawRow): HourlyStationInsight | null {
  const sampleCount = positiveCount(row.sampleCount);
  if (sampleCount < MIN_HOURLY_SAMPLES) return null;
  const occupancyAvg = finiteNumber(row.occupancyAvg);
  const bikesAvg = finiteNumber(row.bikesAvg);
  const anchorsAvg = finiteNumber(row.anchorsAvg);
  const demandAvg = finiteNumber(row.demandAvg);
  if (occupancyAvg === null || bikesAvg === null || anchorsAvg === null || demandAvg === null) {
    return null;
  }
  return {
    id: String(row.stationId),
    name: String(row.stationName ?? row.stationId),
    capacity: Math.max(0, positiveCount(row.capacity)),
    occupancyAvg,
    bikesAvg,
    anchorsAvg,
    demandAvg,
    emptyShare: Math.min(1, Math.max(0, finiteNumber(row.emptyShare) ?? 0)),
    fullShare: Math.min(1, Math.max(0, finiteNumber(row.fullShare) ?? 0)),
    sampleCount,
  };
}

export function buildHourlyPatternsModel(params: {
  raw: HourlyRawData;
  periodDays: HourlyPeriodDays;
  generatedAt: string;
}): HourlyPatternsModel {
  const { raw, periodDays, generatedAt } = params;

  const hourlyByHour = new Map<number, HourlyRawRow>();
  for (const row of raw.hourly) {
    if (isEmptyHour(row.hour)) continue;
    hourlyByHour.set(Number(row.hour), row);
  }
  const hourly = Array.from({ length: 24 }, (_, hour) => normalizePoint(hourlyByHour.get(hour), hour));

  const weekday = buildDayTypeSummary('weekday', raw.byDayType);
  const weekend = buildDayTypeSummary('weekend', raw.byDayType);

  const heatmapByKey = new Map<string, HourlyHeatmapRawRow>();
  for (const row of raw.heatmap) {
    if (isEmptyHour(row.hour) || !Number.isInteger(Number(row.dayOfWeek))) continue;
    const dayOfWeek = Number(row.dayOfWeek);
    if (dayOfWeek < 0 || dayOfWeek > 6) continue;
    heatmapByKey.set(`${dayOfWeek}-${Number(row.hour)}`, row);
  }
  const heatmap = HEATMAP_DAYS_ORDER.flatMap((dayOfWeek) =>
    Array.from({ length: 24 }, (_, hour) =>
      normalizeHeatmapCell(heatmapByKey.get(`${dayOfWeek}-${hour}`), dayOfWeek, hour)
    )
  );

  const stations = raw.stations
    .map(normalizeStation)
    .filter((station): station is HourlyStationInsight => station !== null);
  const stationsByActivity = [...stations].sort(
    (left, right) =>
      right.demandAvg - left.demandAvg ||
      right.sampleCount - left.sampleCount ||
      left.name.localeCompare(right.name)
  );
  const stationsByRisk = [...stations].sort(
    (left, right) =>
      right.emptyShare + right.fullShare - (left.emptyShare + left.fullShare) ||
      right.sampleCount - left.sampleCount ||
      left.name.localeCompare(right.name)
  );

  const reliableHourly = hourly.filter((point) => point.reliable);
  const peakDemand = peakOf(hourly, 'demandAvg');
  const peakBikes = peakOf(hourly, 'bikesAvg');
  const peakAnchors = peakOf(hourly, 'anchorsAvg');
  const lowestOccupancy = lowestOf(hourly, 'occupancyAvg');

  const observedDays = Math.max(0, positiveCount(raw.coverage.observedDays));
  const ratio = periodDays > 0 ? Math.min(1, observedDays / periodDays) : 0;
  const heatmapCellsWithData = heatmap.filter((cell) => cell.sampleCount > 0).length;
  const heatmapCellsReliable = heatmap.filter((cell) => cell.reliable).length;
  const coverage: HourlyCoverage = {
    firstAt: raw.coverage.firstAt,
    lastAt: raw.coverage.lastAt,
    observedDays,
    observedStations: Math.max(0, positiveCount(raw.coverage.observedStations)),
    sampleCount: Math.max(0, positiveCount(raw.coverage.sampleCount)),
    bucketCount: Math.max(0, positiveCount(raw.coverage.bucketCount)),
    periodDays,
    ratio,
    isPartial: observedDays < periodDays,
    heatmapCellsWithData,
    heatmapCellsReliable,
    totalHeatmapCells: 7 * 24,
  };

  return {
    periodDays,
    generatedAt,
    hasData: reliableHourly.length > 0 || heatmapCellsReliable > 0,
    coverage,
    hourly,
    byDayType: [weekday, weekend],
    heatmap,
    stationsByActivity,
    stationsByRisk,
    summary: {
      peakActivityHour: peakDemand.hour,
      peakActivityValue: peakDemand.value,
      peakBikesHour: peakBikes.hour,
      peakBikesValue: peakBikes.value,
      peakAnchorsHour: peakAnchors.hour,
      peakAnchorsValue: peakAnchors.value,
      lowestOccupancyHour: lowestOccupancy.hour,
      lowestOccupancyValue: lowestOccupancy.value,
      avgOccupancy: averageOf(reliableHourly, 'occupancyAvg'),
      avgDemand: averageOf(reliableHourly, 'demandAvg'),
    },
  };
}

export function emptyHourlyRawData(): HourlyRawData {
  return {
    coverage: {
      firstAt: null,
      lastAt: null,
      observedDays: 0,
      observedStations: 0,
      sampleCount: 0,
      bucketCount: 0,
    },
    hourly: [],
    byDayType: [],
    heatmap: [],
    stations: [],
  };
}

export function formatHourLabel(hour: number | null): string {
  if (hour === null || !Number.isFinite(hour)) return '—';
  const safe = ((Math.round(hour) % 24) + 24) % 24;
  return `${String(safe).padStart(2, '0')}:00`;
}

export function formatWeekdayLabel(dayOfWeek: number, locale: Locale): string {
  // 2024-01-01 fue lunes. Se usa UTC para no depender del huso del navegador.
  const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const date = new Date(Date.UTC(2024, 0, 1 + mondayOffset));
  const label = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'es-ES', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function getDayTypePoints(
  model: Pick<HourlyPatternsModel, 'byDayType' | 'hourly'>,
  dayType: 'all' | HourlyDayType
): HourlyPoint[] {
  if (dayType === 'all') return model.hourly;
  return model.byDayType.find((entry) => entry.dayType === dayType)?.points ?? model.hourly.map((point) => ({ ...point, reliable: false, occupancyAvg: null, bikesAvg: null, anchorsAvg: null, demandAvg: null }));
}
