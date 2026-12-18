import {
  formatDeltaCopy,
  formatDayLabel,
  formatHourLabel,
  formatMonthLabel,
  formatNumber,
  formatPercent,
  formatWeekdayLabel,
  formatWeekdayShort,
} from './format';
import { getInstanceConfig } from '@/lib/instance-config';
import type {
  WrappedDataStatus,
  WrappedHourPeak,
  WrappedMonth,
  WrappedPayload,
  WrappedPeak,
  WrappedSource,
  WrappedStats,
  WrappedStationPeak,
  WrappedSurprise,
  WrappedWeekday,
} from './types';

const MONTH_MIN_DAYS_FOR_COMPARISON = 20;

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function safeDivide(numerator: number, denominator: number): number {
  return denominator > 0 ? numerator / denominator : 0;
}

function weekdayOf(isoDate: string): number {
  const day = new Date(`${isoDate.slice(0, 10)}T12:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

function monthLabel(key: string): string {
  const capitalized = formatMonthLabel(key);
  return capitalized.charAt(0).toUpperCase() + capitalized.slice(1);
}

/**
 * Convierte las filas agregadas reales en todas las cifras de la narrativa.
 * Función pura: el adaptador de datos y la UI no calculan métricas por su cuenta.
 */
export function buildWrappedStats(source: WrappedSource): WrappedStats {
  const daily = [...source.daily]
    .filter((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.date))
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalDemand = sum(daily.map((row) => Math.max(0, row.demand)));
  const daysWithData = daily.length;
  const averageDailyDemand = safeDivide(totalDemand, daysWithData);

  let peakRow = daily[0];
  for (const row of daily) {
    if (row.demand > (peakRow?.demand ?? -1)) peakRow = row;
  }
  const peakDay: WrappedPeak | null = peakRow
    ? {
        date: peakRow.date,
        label: formatDayLabel(peakRow.date),
        demand: peakRow.demand,
        average: averageDailyDemand,
        ratio: safeDivide(peakRow.demand, averageDailyDemand),
      }
    : null;

  const activeHours = source.hourly.filter((row) => row.activeDays > 0);
  const averageHourDemand = safeDivide(
    sum(activeHours.map((row) => row.demandPerDay)),
    activeHours.length
  );
  let peakHourRow = activeHours[0];
  for (const row of activeHours) {
    if (row.demandPerDay > (peakHourRow?.demandPerDay ?? -1)) peakHourRow = row;
  }
  const peakHour: WrappedHourPeak | null = peakHourRow
    ? {
        hour: peakHourRow.hour,
        label: formatHourLabel(peakHourRow.hour),
        demandPerDay: peakHourRow.demandPerDay,
        ratio: safeDivide(peakHourRow.demandPerDay, averageHourDemand),
      }
    : null;

  const rankedStations = [...source.stations]
    .filter((row) => row.activeDays > 0 && row.demand > 0)
    .sort((a, b) => b.demand - a.demand);
  const averageStationDemand = safeDivide(
    sum(rankedStations.map((row) => row.demand)),
    rankedStations.length
  );
  const toStationPeak = (row: (typeof rankedStations)[number]): WrappedStationPeak => ({
    id: row.id,
    name: row.name,
    demand: row.demand,
    activeDays: row.activeDays,
    ratio: safeDivide(row.demand, averageStationDemand),
  });
  const topStation = rankedStations[0] ? toStationPeak(rankedStations[0]) : null;
  const stationsRanking = rankedStations.slice(0, 5).map(toStationPeak);

  // Meses a partir de la serie diaria: el día en curso se marca como parcial
  // para no comparar un mes de un día con un mes completo.
  const monthMap = new Map<string, WrappedMonth>();
  for (const row of daily) {
    const key = row.date.slice(0, 7);
    const month = monthMap.get(key) ?? {
      key,
      label: monthLabel(key),
      demand: 0,
      days: 0,
      demandPerDay: 0,
      isPartial: false,
    };
    month.demand += Math.max(0, row.demand);
    month.days += 1;
    monthMap.set(key, month);
  }
  const months = [...monthMap.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((month) => ({
      ...month,
      demandPerDay: safeDivide(month.demand, month.days),
      isPartial: month.days < MONTH_MIN_DAYS_FOR_COMPARISON,
    }));

  const comparableMonths = months.filter((month) => !month.isPartial);
  const monthCandidates = comparableMonths.length > 0 ? comparableMonths : months;
  let peakMonth = monthCandidates[0] ?? null;
  let calmMonth = monthCandidates[0] ?? null;
  for (const month of monthCandidates) {
    if (month.demandPerDay > (peakMonth?.demandPerDay ?? -1)) peakMonth = month;
    if (month.demandPerDay < (calmMonth?.demandPerDay ?? Infinity)) calmMonth = month;
  }

  // Distribución por día de la semana: se normaliza por número de días con
  // muestra para que un mes más largo no pesa más que otro.
  const weekdayBuckets = new Map<number, { demand: number; days: number }>();
  for (const row of daily) {
    const isoDay = weekdayOf(row.date);
    const bucket = weekdayBuckets.get(isoDay) ?? { demand: 0, days: 0 };
    bucket.demand += Math.max(0, row.demand);
    bucket.days += 1;
    weekdayBuckets.set(isoDay, bucket);
  }
  const weekdays: WrappedWeekday[] = [1, 2, 3, 4, 5, 6, 7].map((isoDay) => {
    const bucket = weekdayBuckets.get(isoDay) ?? { demand: 0, days: 0 };
    return {
      isoDay,
      label: formatWeekdayLabel(isoDay),
      shortLabel: formatWeekdayShort(isoDay),
      demandPerDay: safeDivide(bucket.demand, bucket.days),
      days: bucket.days,
    };
  });

  const workdayDemand = sum(weekdays.slice(0, 5).map((row) => row.demandPerDay * row.days));
  const workdayDays = sum(weekdays.slice(0, 5).map((row) => row.days));
  const weekendDemand = sum(weekdays.slice(5).map((row) => row.demandPerDay * row.days));
  const weekendDays = sum(weekdays.slice(5).map((row) => row.days));
  const weekdayPerDay = safeDivide(workdayDemand, workdayDays);
  const weekendPerDay = safeDivide(weekendDemand, weekendDays);
  const weekdayRatio = safeDivide(weekdayPerDay, weekendPerDay);

  const seasonMonths = (numbers: number[]) =>
    months.filter((month) => numbers.includes(Number(month.key.slice(5))));
  const winter = seasonMonths([12, 1, 2]);
  const summer = seasonMonths([6, 7, 8]);
  const seasonAverage = (items: WrappedMonth[]) =>
    safeDivide(sum(items.map((month) => month.demandPerDay)), items.length);
  const winterPerDay = seasonAverage(winter);
  const summerPerDay = seasonAverage(summer);
  const seasonRatio = safeDivide(winterPerDay, summerPerDay);

  const surprise = buildSurprise({
    months,
    comparableMonths,
    weekdayRatio,
    peakMonth,
    calmMonth,
  });

  return {
    totalDemand,
    daysWithData,
    averageDailyDemand,
    peakDay,
    peakHour,
    topStation,
    stationsRanking,
    months,
    weekdays,
    peakMonth,
    calmMonth,
    weekdayPerDay,
    weekendPerDay,
    weekdayRatio,
    winterPerDay,
    summerPerDay,
    seasonRatio,
    surprise,
  };
}

function buildSurprise(input: {
  months: WrappedMonth[];
  comparableMonths: WrappedMonth[];
  weekdayRatio: number;
  peakMonth: WrappedMonth | null;
  calmMonth: WrappedMonth | null;
}): WrappedSurprise | null {
  const { comparableMonths, weekdayRatio, peakMonth, calmMonth } = input;

  let bestGrowth: { month: WrappedMonth; previous: WrappedMonth; growth: number } | null = null;
  for (let index = 1; index < comparableMonths.length; index += 1) {
    const previous = comparableMonths[index - 1];
    const month = comparableMonths[index];
    if (previous.demandPerDay <= 0) continue;
    const growth = month.demandPerDay / previous.demandPerDay - 1;
    if (!bestGrowth || growth > bestGrowth.growth) bestGrowth = { month, previous, growth };
  }

  const { cityName } = getInstanceConfig();

  if (bestGrowth && bestGrowth.growth >= 0.04) {
    const { month, previous, growth } = bestGrowth;
    return {
      kind: 'growth',
      headline: `${month.label} fue el mes en el que ${cityName} más aceleró`,
      valueLabel: `+${formatPercent(growth)}`,
      detail: `Actividad media por día frente a ${previous.label.toLowerCase()}: ${formatNumber(
        month.demandPerDay
      )} frente a ${formatNumber(previous.demandPerDay)} movimientos.`,
    };
  }

  if (weekdayRatio > 0 && Math.abs(weekdayRatio - 1) >= 0.08) {
    const weekendWins = weekdayRatio < 1;
    return {
      kind: 'weekend',
      headline: weekendWins
        ? 'El fin de semana también se pedalea. Y cómo.'
      : `Entre semana ${cityName} va a su ritmo (y al de la bici)`,
      valueLabel: formatPercent(weekendWins ? 1 / weekdayRatio - 1 : weekdayRatio - 1),
      detail: weekendWins
        ? 'La actividad media diaria de sábado y domingo superó a la de los días laborables.'
        : 'La actividad media diaria de lunes a viernes superó a la de sábado y domingo.',
    };
  }

  if (peakMonth && calmMonth && peakMonth.key !== calmMonth.key && peakMonth.demandPerDay > 0) {
    return {
      kind: 'peak-month',
      headline: `${peakMonth.label} se llevó el premio a la ciudad más en movimiento`,
      valueLabel: formatNumber(peakMonth.demandPerDay),
      detail: `movimientos al día, ${formatDeltaCopy(
        peakMonth.demandPerDay / calmMonth.demandPerDay - 1
      )} que en ${calmMonth.label.toLowerCase()}.`,
    };
  }

  return null;
}

/** Envoltura del payload con el estado de procedencia de los datos. */
export function buildWrappedPayload(
  source: WrappedSource,
  options: { status?: WrappedDataStatus; isSample?: boolean } = {}
): WrappedPayload {
  return {
    status: options.status ?? 'ready',
    isSample: options.isSample ?? false,
    year: source.year,
    generatedAt: source.coverage.generatedAt,
    coverage: source.coverage,
    stats: buildWrappedStats(source),
    chartData: {
      daily: source.daily.map((row) => ({ date: row.date, demand: Math.max(0, row.demand) })),
      hourly: source.hourly,
    },
  };
}
