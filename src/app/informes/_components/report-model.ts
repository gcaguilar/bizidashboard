import { isValidMonthKey, monthDayCount, previousMonthKey } from '@/lib/months';

export type ReportMonthlyRow = {
  monthKey: string;
  demandScore: number;
  avgOccupancy: number;
  activeStations: number;
  sampleCount: number;
};

export type ReportAnnualPoint = {
  monthKey: string;
  monthNumber: number;
  total: number;
  dailyAverage: number | null;
  days: number;
  yoyRatio: number | null;
  provisional: boolean;
};

export type ReportAnnualEvolution = {
  year: string;
  points: ReportAnnualPoint[];
  monthsWithData: number;
  total: number;
  dailyAverage: number | null;
};

export function resolveReportArchivePeriods(months: string[], currentMonth: string) {
  const sorted = Array.from(new Set(months.filter(isValidMonthKey))).sort((a, b) =>
    b.localeCompare(a),
  );
  const closedMonths = sorted.filter((month) => month < currentMonth);
  const provisionalMonths = sorted.filter((month) => month === currentMonth);

  return {
    closedMonths,
    provisionalMonths,
    latestClosedMonth: closedMonths[0] ?? null,
    provisionalMonth: provisionalMonths[0] ?? null,
  };
}

export function resolveReportYears(months: string[]): string[] {
  return Array.from(
    new Set(months.filter(isValidMonthKey).map((month) => month.slice(0, 4))),
  ).sort((a, b) => b.localeCompare(a));
}

export function filterMonthsByYear(months: string[], year: string | null | undefined): string[] {
  if (!year) {
    return months;
  }
  return months.filter((month) => month.startsWith(`${year}-`));
}

/**
 * Monthly-demand rows in the archive are monthly totals. Comparisons between
 * months of different length use the daily average (total / calendar days),
 * matching the existing archive table formula without changing it.
 */
export function archiveDemandTrendFor(
  month: string,
  row: ReportMonthlyRow | undefined,
  previousRow: ReportMonthlyRow | undefined,
  currentMonth: string,
): number | null {
  if (!currentMonth || month >= currentMonth) {
    return null;
  }

  const referenceMonth = previousMonthKey(month);
  const monthDays = monthDayCount(month);
  const referenceDays = referenceMonth ? monthDayCount(referenceMonth) : 0;

  if (!row || !previousRow || monthDays <= 0 || referenceDays <= 0 || previousRow.demandScore <= 0) {
    return null;
  }

  const monthRate = row.demandScore / monthDays;
  const referenceRate = previousRow.demandScore / referenceDays;

  if (referenceRate <= 0) {
    return null;
  }

  return (monthRate - referenceRate) / referenceRate;
}

export function buildAnnualEvolution(
  monthlyRows: ReportMonthlyRow[],
  year: string,
  currentMonth: string,
): ReportAnnualEvolution {
  const byMonth = new Map(monthlyRows.map((row) => [row.monthKey, row]));
  const points: ReportAnnualPoint[] = [];
  let total = 0;
  let observedDays = 0;

  for (let monthNumber = 1; monthNumber <= 12; monthNumber += 1) {
    const mm = String(monthNumber).padStart(2, '0');
    const monthKey = `${year}-${mm}`;
    const row = byMonth.get(monthKey);
    if (!row) {
      continue;
    }

    const days = monthDayCount(monthKey);
    const dailyAverage = days > 0 ? row.demandScore / days : null;
    const previousYearKey = `${Number(year) - 1}-${mm}`;
    const previousYearRow = byMonth.get(previousYearKey);
    const previousYearDays = monthDayCount(previousYearKey);
    const previousDailyAverage =
      previousYearRow && previousYearDays > 0
        ? previousYearRow.demandScore / previousYearDays
        : null;
    const yoyRatio =
      dailyAverage !== null && previousDailyAverage !== null && previousDailyAverage > 0
        ? (dailyAverage - previousDailyAverage) / previousDailyAverage
        : null;

    total += row.demandScore;
    observedDays += days;
    points.push({
      monthKey,
      monthNumber,
      total: row.demandScore,
      dailyAverage,
      days,
      yoyRatio,
      provisional: monthKey >= currentMonth,
    });
  }

  return {
    year,
    points,
    monthsWithData: points.length,
    total,
    dailyAverage: observedDays > 0 ? total / observedDays : null,
  };
}

export function selectClosedConclusions(conclusions: string[], limit = 3): string[] {
  return conclusions.slice(0, Math.max(0, limit));
}

export function reportDailyAverage(total: number, coveredDays: number): number | null {
  if (!Number.isFinite(total) || !Number.isFinite(coveredDays) || coveredDays <= 0) {
    return null;
  }
  return total / coveredDays;
}

export function uniqueStrings(values: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const trimmed = value?.trim();
    if (!trimmed) {
      continue;
    }
    const key = trimmed.toLocaleLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}
