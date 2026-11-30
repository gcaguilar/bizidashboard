import { clamp, roundTo } from '@/lib/format';
import type { MapLegendEntry } from '@/lib/map-colors';

/**
 * Modelo puro del timelapse. Toda la agregación, el relleno conservador de
 * huecos y las escalas de color viven aquí para poder probarlas sin base de
 * datos ni mapa. Las fechas son días UTC: coinciden con `DailyStationStat`.
 */

export type EvolutionGranularity = 'week' | 'day' | 'month';
export type EvolutionMetric = 'availability' | 'activity';

export type EvolutionStationMeta = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  capacity: number;
  isActive: boolean;
};

export type EvolutionDailyRow = {
  stationId: string;
  day: string;
  bikesAvg: number;
  anchorsAvg: number;
  bikesMin: number;
  bikesMax: number;
  anchorsMin: number;
  anchorsMax: number;
  occupancyAvg: number;
  sampleCount: number;
};

export type EvolutionFrameValue = {
  bikes: number;
  anchors: number;
  /** 0..1. Se calcula con la capacidad actual de la estación. */
  occupancy: number;
  /** Rotación diaria estimada: (bicis max-min) + (anclajes max-min). */
  demand: number;
  samples: number;
  /** Valor heredado de un hueco: se dibuja con opacidad reducida. */
  stale: boolean;
};

export type EvolutionFrame = {
  key: string;
  label: string;
  shortLabel: string;
  stationCount: number;
  observedCount: number;
  isPartial: boolean;
  bikesAvailable: number;
  occupancyAvg: number;
  activityAvg: number;
  values: Record<string, EvolutionFrameValue>;
};

export type EvolutionSeriesStation = EvolutionStationMeta & {
  firstDay: string | null;
  lastDay: string | null;
};

export type EvolutionFinding = {
  id: string;
  tone: 'positive' | 'negative' | 'neutral';
  label: string;
  detail: string;
};

export type EvolutionSeries = {
  granularity: EvolutionGranularity;
  month: string | null;
  generatedAt: string;
  hasData: boolean;
  frames: EvolutionFrame[];
  stations: EvolutionSeriesStation[];
  findings: EvolutionFinding[];
};

type Accumulator = {
  bikes: number;
  anchors: number;
  occupancy: number;
  demand: number;
  weight: number;
  samples: number;
};

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Cuántos fotogramas se rellenan como muy tarde tras la última observación. */
const STALE_FRAMES: Record<EvolutionGranularity, number> = {
  day: 1,
  week: 2,
  month: 0,
};

function toUtcDate(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

function toDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function shiftDays(day: string, days: number): string {
  const date = toUtcDate(day);
  date.setUTCDate(date.getUTCDate() + days);
  return toDayKey(date);
}

function shiftMonths(day: string, months: number): string {
  const date = toUtcDate(day);
  date.setUTCMonth(date.getUTCMonth() + months, 1);
  return toDayKey(date);
}

function nextBucketKey(key: string, granularity: EvolutionGranularity): string {
  if (granularity === 'day') return shiftDays(key, 1);
  if (granularity === 'week') return shiftDays(key, 7);
  return shiftMonths(key, 1);
}

export function bucketKeyForDay(day: string, granularity: EvolutionGranularity): string {
  if (granularity === 'day') return day;
  if (granularity === 'month') return `${day.slice(0, 7)}-01`;

  const weekday = toUtcDate(day).getUTCDay();
  const daysSinceMonday = (weekday + 6) % 7;
  return shiftDays(day, -daysSinceMonday);
}

function bucketEndKey(key: string, granularity: EvolutionGranularity): string {
  if (granularity === 'day') return key;
  if (granularity === 'week') return shiftDays(key, 6);
  return shiftDays(shiftMonths(key, 1), -1);
}

function calendarDaysInBucket(key: string, granularity: EvolutionGranularity): number {
  if (granularity === 'day') return 1;
  if (granularity === 'week') return 7;
  return Number(bucketEndKey(key, 'month').slice(8, 10));
}

export function formatFrameLabel(key: string, granularity: EvolutionGranularity): string {
  const date = toUtcDate(key);
  if (Number.isNaN(date.getTime())) return key;

  if (granularity === 'month') {
    const label = date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  const label = date.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return granularity === 'week' ? `Semana del ${label}` : label;
}

export function formatFrameShortLabel(key: string, granularity: EvolutionGranularity): string {
  const date = toUtcDate(key);
  if (Number.isNaN(date.getTime())) return key;

  if (granularity === 'month') {
    return date.toLocaleDateString('es-ES', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  }
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function isStationValid(station: EvolutionStationMeta): boolean {
  return Number.isFinite(station.lat) && Number.isFinite(station.lon) && Boolean(station.id);
}

function isRowValid(row: EvolutionDailyRow): boolean {
  return DAY_PATTERN.test(row.day) && Number.isFinite(row.sampleCount) && row.sampleCount >= 0;
}

function demandOf(row: EvolutionDailyRow): number {
  return Math.max(0, row.bikesMax - row.bikesMin) + Math.max(0, row.anchorsMax - row.anchorsMin);
}

function addRow(accumulator: Accumulator, row: EvolutionDailyRow): void {
  // Los snapshots reales siempre tienen muestras; el mínimo evita dividir por
  // cero si un rollup antiguo viniera con sampleCount = 0.
  const weight = Math.max(1, row.sampleCount);
  accumulator.bikes += row.bikesAvg * weight;
  accumulator.anchors += row.anchorsAvg * weight;
  accumulator.occupancy += clamp(row.occupancyAvg, 0, 1) * weight;
  accumulator.demand += demandOf(row) * weight;
  accumulator.weight += weight;
  accumulator.samples += row.sampleCount;
}

function finalizeValue(accumulator: Accumulator): EvolutionFrameValue {
  const weight = Math.max(1, accumulator.weight);
  return {
    bikes: roundTo(accumulator.bikes / weight, 2),
    anchors: roundTo(accumulator.anchors / weight, 2),
    occupancy: roundTo(clamp(accumulator.occupancy / weight, 0, 1), 4),
    demand: roundTo(accumulator.demand / weight, 2),
    samples: accumulator.samples,
    stale: false,
  };
}

function staleCopy(value: EvolutionFrameValue): EvolutionFrameValue {
  // La ocupación se conserva, pero la actividad no: un hueco no es una señal
  // de rotación, solo de que la estación sigue existiendo.
  return { ...value, demand: 0, samples: 0, stale: true };
}

function addSignedPrefix(value: number, unit = ''): string {
  const rounded = roundTo(value, 1);
  if (Math.abs(rounded) < 0.05) return 'sin cambios';
  const suffix = unit ? ` ${unit}` : '';
  return `${rounded > 0 ? '+' : ''}${rounded}${suffix}`;
}

export function buildEvolutionSeries(params: {
  stations: EvolutionStationMeta[];
  rows: EvolutionDailyRow[];
  granularity: EvolutionGranularity;
  month: string | null;
  generatedAt: string;
}): EvolutionSeries {
  const { granularity, month, generatedAt } = params;
  const stationMap = new Map(
    params.stations.filter(isStationValid).map((station) => [station.id, station])
  );
  const validRows = params.rows.filter(
    (row) => isRowValid(row) && stationMap.has(row.stationId)
  );

  const coverage = new Map<string, { firstDay: string; lastDay: string }>();
  for (const row of validRows) {
    const entry = coverage.get(row.stationId);
    if (!entry) {
      coverage.set(row.stationId, { firstDay: row.day, lastDay: row.day });
      continue;
    }
    if (row.day < entry.firstDay) entry.firstDay = row.day;
    if (row.day > entry.lastDay) entry.lastDay = row.day;
  }

  const stations: EvolutionSeriesStation[] = params.stations.filter(isStationValid).map((station) => ({
    ...station,
    firstDay: coverage.get(station.id)?.firstDay ?? null,
    lastDay: coverage.get(station.id)?.lastDay ?? null,
  }));

  if (validRows.length === 0) {
    return {
      granularity,
      month,
      generatedAt,
      hasData: false,
      frames: [],
      stations,
      findings: [],
    };
  }

  // bucket -> station -> acumulado ponderado por muestras.
  const grouped = new Map<string, Map<string, Accumulator>>();
  const daysByBucket = new Map<string, Set<string>>();

  for (const row of validRows) {
    const key = bucketKeyForDay(row.day, granularity);
    let byStation = grouped.get(key);
    if (!byStation) {
      byStation = new Map();
      grouped.set(key, byStation);
    }
    let accumulator = byStation.get(row.stationId);
    if (!accumulator) {
      accumulator = { bikes: 0, anchors: 0, occupancy: 0, demand: 0, weight: 0, samples: 0 };
      byStation.set(row.stationId, accumulator);
    }
    addRow(accumulator, row);

    let days = daysByBucket.get(key);
    if (!days) {
      days = new Set();
      daysByBucket.set(key, days);
    }
    days.add(row.day);
  }

  const bucketKeys = [...grouped.keys()].sort();
  const firstKey = bucketKeys[0];
  const lastKey = bucketKeys[bucketKeys.length - 1];

  // Secuencia calendario completa: los huecos se marcan como `stale` y se
  // conservan solo unas pocas posiciones, nunca se inventan valores nuevos.
  const sequence: string[] = [];
  let cursor = firstKey;
  let guard = 0;
  while (cursor <= lastKey && guard < 2000) {
    sequence.push(cursor);
    cursor = nextBucketKey(cursor, granularity);
    guard += 1;
  }

  const eligibility = new Map<string, { start: string; end: string }>();
  for (const station of stations) {
    const range = coverage.get(station.id);
    if (!range) continue;
    let end = bucketKeyForDay(range.lastDay, granularity);
    for (let i = 0; i < STALE_FRAMES[granularity]; i += 1) {
      end = nextBucketKey(end, granularity);
    }
    eligibility.set(station.id, {
      start: bucketKeyForDay(range.firstDay, granularity),
      end,
    });
  }

  const lastCarried = new Map<string, { value: EvolutionFrameValue; remaining: number }>();
  const maxObserved = Math.max(...[...grouped.values()].map((byStation) => byStation.size));

  const frames: EvolutionFrame[] = sequence.map((key) => {
    const byStation = grouped.get(key) ?? new Map<string, Accumulator>();
    const values: Record<string, EvolutionFrameValue> = {};
    const observedOccupancies: number[] = [];

    for (const station of stations) {
      const range = eligibility.get(station.id);
      if (!range || key < range.start || key > range.end) continue;

      const accumulator = byStation.get(station.id);
      if (accumulator) {
        const value = finalizeValue(accumulator);
        values[station.id] = value;
        if (station.capacity > 0) observedOccupancies.push(value.occupancy);
        lastCarried.set(station.id, {
          value,
          remaining: STALE_FRAMES[granularity],
        });
        continue;
      }

      const carried = lastCarried.get(station.id);
      if (carried && carried.remaining > 0) {
        values[station.id] = staleCopy(carried.value);
        carried.remaining -= 1;
      } else {
        lastCarried.delete(station.id);
      }
    }

    const observedCount = byStation.size;
    const dayCoverage = (daysByBucket.get(key)?.size ?? 0) / calendarDaysInBucket(key, granularity);
    const isPartial = observedCount < maxObserved * 0.85 || dayCoverage < 0.8;
    const observedValues = Object.values(values).filter((value) => !value.stale);
    const bikesAvailable = Object.values(values).reduce((sum, value) => sum + value.bikes, 0);

    return {
      key,
      label: formatFrameLabel(key, granularity),
      shortLabel: formatFrameShortLabel(key, granularity),
      stationCount: Object.keys(values).length,
      observedCount,
      isPartial,
      bikesAvailable: roundTo(bikesAvailable, 0),
      occupancyAvg: roundTo(
        observedOccupancies.length > 0
          ? observedOccupancies.reduce((sum, value) => sum + value, 0) / observedOccupancies.length
          : 0,
        4
      ),
      activityAvg: roundTo(
        observedValues.length > 0
          ? observedValues.reduce((sum, value) => sum + value.demand, 0) / observedValues.length
          : 0,
        2
      ),
      values,
    };
  });

  return {
    granularity,
    month,
    generatedAt,
    hasData: true,
    frames,
    stations,
    findings: buildFindings(frames, stations, granularity),
  };
}

function buildFindings(
  frames: EvolutionFrame[],
  stations: EvolutionSeriesStation[],
  granularity: EvolutionGranularity
): EvolutionFinding[] {
  if (frames.length === 0) return [];

  const maxObserved = Math.max(...frames.map((frame) => frame.observedCount));
  const baseline =
    frames.find((frame) => !frame.isPartial && frame.observedCount >= maxObserved * 0.9) ?? frames[0];
  const latest = frames[frames.length - 1];
  const findings: EvolutionFinding[] = [];

  const stationDelta = latest.stationCount - baseline.stationCount;
  if (Math.abs(stationDelta) >= 1) {
    findings.push({
      id: 'stations',
      tone: stationDelta >= 0 ? 'positive' : 'negative',
      label: 'Estaciones con datos',
      detail: `${addSignedPrefix(stationDelta, '')} desde ${formatFrameLabel(baseline.key, granularity)}`,
    });
  }

  const bikeDelta = latest.bikesAvailable - baseline.bikesAvailable;
  if (Math.abs(bikeDelta) >= 5) {
    findings.push({
      id: 'bikes',
      tone: bikeDelta >= 0 ? 'positive' : 'negative',
      label: 'Bicis disponibles',
      detail: `${addSignedPrefix(bikeDelta, 'bicis')} desde ${formatFrameLabel(baseline.key, granularity)}`,
    });
  }

  const occupancyDelta = (latest.occupancyAvg - baseline.occupancyAvg) * 100;
  if (Math.abs(occupancyDelta) >= 2) {
    findings.push({
      id: 'occupancy',
      tone: 'neutral',
      label: 'Ocupación media',
      detail: `${addSignedPrefix(occupancyDelta, 'puntos porcentuales')} desde el inicio del periodo`,
    });
  }

  const activityDelta = latest.activityAvg - baseline.activityAvg;
  if (Math.abs(activityDelta) >= 1) {
    findings.push({
      id: 'activity',
      tone: 'neutral',
      label: 'Rotación diaria estimada',
      detail: `${addSignedPrefix(activityDelta, '')} desde el inicio del periodo`,
    });
  }

  const lastDay = latest.key;
  const recentStart = shiftDays(lastDay, -30);
  const arrived = stations.filter((station) => station.firstDay && station.firstDay >= recentStart);
  if (arrived.length > 0) {
    findings.push({
      id: 'new-stations',
      tone: 'positive',
      label: 'Primeras observaciones recientes',
      detail: `${arrived.length} ${arrived.length === 1 ? 'estación aparece' : 'estaciones aparecen'} en los datos (no son aperturas oficiales).`,
    });
  }

  const gone = stations.filter(
    (station) => station.lastDay && station.lastDay < lastDay && station.lastDay >= recentStart
  );
  if (gone.length > 0) {
    findings.push({
      id: 'last-observations',
      tone: 'negative',
      label: 'Últimas observaciones recientes',
      detail: `${gone.length} ${gone.length === 1 ? 'estación deja de observarse' : 'estaciones dejan de observarse'} en los datos.`,
    });
  }

  return findings.slice(0, 4);
}

/** Disponibilidad: mismos tonos que el mapa analítico, más azul para "llena". */
export const EVOLUTION_AVAILABILITY_LEGEND: ReadonlyArray<MapLegendEntry> = [
  { color: '#1d4ed8', icon: 'L', label: 'Llena', description: 'sin huecos libres de media' },
  { color: '#0f766e', icon: '=', label: 'Equilibrada', description: 'más del 55 % de bicis' },
  { color: '#b45309', icon: '~', label: 'Poca disponibilidad', description: 'entre el 25 % y el 55 %' },
  { color: '#b91c1c', icon: '!', label: 'Casi vacía', description: '25 % o menos de bicis' },
  { color: '#7c2d12', icon: '0', label: 'Sin bicis', description: 'ninguna bici disponible' },
  { color: '#64748b', icon: '?', label: 'Sin datos', description: 'sin capacidad declarada' },
];

export const EVOLUTION_ACTIVITY_LEGEND: ReadonlyArray<MapLegendEntry> = [
  { color: '#334155', icon: '·', label: 'Muy baja', description: 'menos de 1 movimiento/día' },
  { color: '#0f766e', icon: '=', label: 'Baja', description: 'entre 1 y 4 movimientos/día' },
  { color: '#14b8a6', icon: '+', label: 'Alta', description: 'entre 4 y 10 movimientos/día' },
  { color: '#f59e0b', icon: '↑', label: 'Muy alta', description: 'más de 10 movimientos/día' },
];

export function getEvolutionAvailabilityColor(
  value: Pick<EvolutionFrameValue, 'bikes' | 'anchors'>,
  capacity: number
): string {
  if (!Number.isFinite(capacity) || capacity <= 0) return '#64748b';
  if (value.bikes <= 0) return '#7c2d12';
  if (value.anchors <= 0) return '#1d4ed8';

  const ratio = value.bikes / capacity;
  if (ratio > 0.55) return '#0f766e';
  if (ratio > 0.25) return '#b45309';
  return '#b91c1c';
}

export function getEvolutionActivityColor(demand: number): string {
  if (!Number.isFinite(demand) || demand < 1) return '#334155';
  if (demand < 4) return '#0f766e';
  if (demand < 10) return '#14b8a6';
  return '#f59e0b';
}

export function getEvolutionMarkerColor(
  value: EvolutionFrameValue,
  capacity: number,
  metric: EvolutionMetric
): string {
  if (metric === 'activity') return getEvolutionActivityColor(value.demand);
  return getEvolutionAvailabilityColor(value, capacity);
}

export function getEvolutionMarkerRadius(capacity: number): number {
  if (!Number.isFinite(capacity) || capacity <= 0) return 6;
  return roundTo(clamp(5 + Math.sqrt(capacity) * 0.6, 6, 13), 1);
}
