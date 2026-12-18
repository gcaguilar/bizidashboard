/**
 * Tipos del contrato de Wrapped.
 *
 * Toda cifra que aparece en la experiencia es un MOVIMIENTO estimado a partir de
 * los snapshots GBFS (variación de bicis y anclajes por estación). El sistema no
 * dispone de registros de viajes individuales, así que en ningún sitio del
 * contrato se usa la palabra "viaje" como dato observado.
 */

import { getInstanceConfig } from '@/lib/instance-config';

export type WrappedDataStatus = 'ready' | 'unavailable' | 'sample';

export type WrappedDailyRow = {
  /** YYYY-MM-DD, día UTC del rollup diario. */
  date: string;
  /** Suma de variación de bicis + anclajes de todas las estaciones ese día. */
  demand: number;
  avgOccupancy: number;
  balanceIndex: number;
  sampleCount: number;
};

export type WrappedHourRow = {
  /** Hora local de la instancia, 0-23. */
  hour: number;
  /** Actividad media por día con muestra para esa hora. */
  demandPerDay: number;
  activeDays: number;
};

export type WrappedStationRow = {
  id: string;
  name: string;
  /** Actividad acumulada estimada en el año. */
  demand: number;
  activeDays: number;
};

export type WrappedCoverage = {
  firstDate: string | null;
  lastDate: string | null;
  daysWithData: number;
  activeStations: number;
  generatedAt: string;
};

/** Entrada cruda: la rellena el adaptador de base de datos o un fixture de desarrollo. */
export type WrappedSource = {
  year: number;
  coverage: WrappedCoverage;
  daily: WrappedDailyRow[];
  hourly: WrappedHourRow[];
  stations: WrappedStationRow[];
};

export type WrappedMonth = {
  /** YYYY-MM */
  key: string;
  label: string;
  demand: number;
  days: number;
  demandPerDay: number;
  isPartial: boolean;
};

export type WrappedWeekday = {
  /** 1 = lunes … 7 = domingo (ISO). */
  isoDay: number;
  label: string;
  shortLabel: string;
  demandPerDay: number;
  days: number;
};

export type WrappedPeak = {
  date: string;
  label: string;
  demand: number;
  average: number;
  ratio: number;
};

export type WrappedHourPeak = {
  hour: number;
  label: string;
  demandPerDay: number;
  /** Ratio sobre la media de las 24 franjas. */
  ratio: number;
};

export type WrappedStationPeak = {
  id: string;
  name: string;
  demand: number;
  activeDays: number;
  /** Ratio sobre la media de las estaciones con muestra. */
  ratio: number;
};

export type WrappedSurprise = {
  kind: 'growth' | 'weekend' | 'peak-month' | 'calm-month';
  headline: string;
  valueLabel: string;
  detail: string;
};

export type WrappedStats = {
  totalDemand: number;
  daysWithData: number;
  averageDailyDemand: number;
  peakDay: WrappedPeak | null;
  peakHour: WrappedHourPeak | null;
  topStation: WrappedStationPeak | null;
  stationsRanking: WrappedStationPeak[];
  months: WrappedMonth[];
  weekdays: WrappedWeekday[];
  peakMonth: WrappedMonth | null;
  calmMonth: WrappedMonth | null;
  weekdayPerDay: number;
  weekendPerDay: number;
  weekdayRatio: number;
  /** Actividad media por día en diciembre + enero + febrero. */
  winterPerDay: number;
  /** Actividad media por día en junio + julio + agosto. */
  summerPerDay: number;
  seasonRatio: number;
  surprise: WrappedSurprise | null;
};

export type WrappedChartData = {
  daily: Array<{ date: string; demand: number }>;
  hourly: WrappedHourRow[];
};

export type WrappedPayload = {
  status: WrappedDataStatus;
  isSample: boolean;
  year: number;
  generatedAt: string;
  coverage: WrappedCoverage;
  stats: WrappedStats;
  chartData: WrappedChartData;
};

/** Texto metodológico que se muestra en pantalla y en la imagen compartible. */
export function getWrappedMethodNote(): string {
  const { systemName, cityName } = getInstanceConfig();
  return `Estimación hecha con los datos abiertos de ${systemName} ${cityName}: se mide cuánto cambia el número de bicis y de huecos libres en cada estación. No son viajes individuales ni un recuento de personas.`;
}

/** Explicación en lenguaje llano de qué cuenta como "movimiento". */
export const WRAPPED_PLAIN_NOTE =
  'Cada vez que cambia el número de bicis o de huecos libres en una estación, los datos abiertos lo registran. Eso es un movimiento. No sabemos quién pedalea: es actividad estimada, no viajes ni personas.';

export const WRAPPED_SAMPLE_NOTE =
  'DATOS DE EJEMPLO · No publicar como datos reales.';
