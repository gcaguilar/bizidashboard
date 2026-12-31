import { formatPercent } from '@/lib/format';
import {
  formatReportDateLabel,
  localizeCoverageLabel,
  localizeServiceCause,
} from '@/lib/i18n/reports';
import {
  translateHomeLatestReport,
  type HomeLatestReportMessageKey,
} from '@/lib/i18n/home-latest-report';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { evaluateCoverage } from '@/lib/metric-registry-coverage';
import { validSealedReport } from '@/lib/monthly-report-validation';
import type { MonthlyReport } from '@/lib/monthly-report-types';
import { formatMonthLabel, isValidMonthKey } from '@/lib/months';
import { appRoutes } from '@/lib/routes';

export const HOME_LATEST_REPORT_MAX_CONCLUSIONS = 3;
export const HOME_LATEST_REPORT_MAX_PREVIOUS = 3;

export type HomeLatestReportPreviousItem = {
  monthKey: string;
  label: string;
  href: string;
};

export type HomeLatestReportCoverage = {
  coveredDays: number;
  expectedDays: number;
  label: string;
  isComplete: boolean;
};

export type HomeLatestReportData = {
  monthKey: string;
  monthLabel: string;
  periodStart: string;
  periodEnd: string;
  currentMonth: string;
  currentMonthLabel: string;
  coverage: HomeLatestReportCoverage;
  conclusions: string[];
  reportHref: string;
  archiveHref: string;
  currentMonthHref: string;
  pdfHref: string | null;
  previousReports: HomeLatestReportPreviousItem[];
};

export function reportPdfHref(monthKey: string, locale: Locale = DEFAULT_LOCALE): string {
  const href = appRoutes.api.reports({ month: monthKey, format: 'pdf' });
  if (locale === DEFAULT_LOCALE) {
    return href;
  }
  return `${href}${href.includes('?') ? '&' : '?'}locale=${encodeURIComponent(locale)}`;
}

export function currentMonthFromIso(nowIso: string): string | null {
  const monthKey = nowIso.slice(0, 7);
  return isValidMonthKey(monthKey) ? monthKey : null;
}

/**
 * Un informe sirve para la portada solo si es un mes cerrado, está sellado y
 * validado, tiene informe publicado y supera la misma puerta de cobertura que
 * el informe mensual. Así nunca se destaca una foto parcial o sin datos.
 */
export function isUsableHomeLatestReport(
  value: unknown,
  monthKey: string,
  nowIso: string,
  locale: Locale = DEFAULT_LOCALE,
): value is MonthlyReport {
  if (!isValidMonthKey(monthKey)) return false;
  if (!validSealedReport(value, monthKey)) return false;

  const report = value as MonthlyReport;
  const currentMonth = currentMonthFromIso(nowIso);
  if (!currentMonth || monthKey >= currentMonth) return false;
  if (!report.hasReport) return false;
  if (!report.coverage.isClosed) return false;

  const coverage = evaluateCoverage(
    {
      coveredDays: report.coverage.coveredDays,
      expectedDays: report.coverage.expectedDays,
      sampleCount: report.headline.sampleCount,
      activeStations: report.headline.activeStations,
      isClosed: true,
    },
    { locale },
  );

  return coverage.meetsMinimum;
}

const WEEKDAY_KEYS: readonly HomeLatestReportMessageKey[] = [
  'home.latestReport.weekday.sunday',
  'home.latestReport.weekday.monday',
  'home.latestReport.weekday.tuesday',
  'home.latestReport.weekday.wednesday',
  'home.latestReport.weekday.thursday',
  'home.latestReport.weekday.friday',
  'home.latestReport.weekday.saturday',
];

const CAUSE_KEYS: Record<string, HomeLatestReportMessageKey> = {
  holiday: 'home.latestReport.cause.holiday',
  event: 'home.latestReport.cause.event',
  strike: 'home.latestReport.cause.strike',
  works: 'home.latestReport.cause.works',
  weather: 'home.latestReport.cause.weather',
};

function joinDays(days: string[], locale: Locale): string {
  if (days.length <= 1) return days[0] ?? '';
  const conjunction = locale === 'en' ? ' and ' : ' y ';
  if (days.length === 2) return `${days[0]}${conjunction}${days[1]}`;
  return `${days.slice(0, -1).join(', ')}${conjunction}${days[days.length - 1]}`;
}

function hourRange(hour: number): string {
  const nextHour = (hour + 1) % 24;
  return `${String(hour).padStart(2, '0')}:00–${String(nextHour).padStart(2, '0')}:00`;
}

/**
 * Conclusiones reales calculadas a partir de los agregados ya incluidos en el
 * informe (mapa de calor, barrios con más fricción y día atípico). Se generan
 * con los mensajes propios del bloque para que español e inglés sean completos
 * e idénticos en significado.
 */
function buildLocalizedConclusions(
  report: MonthlyReport,
  locale: Locale,
): string[] {
  const conclusions: string[] = [];
  const validCells = report.heatmap.filter(
    (cell) => Number.isFinite(cell.occupancyAvg) && cell.sampleCount > 0,
  );

  if (validCells.length > 0) {
    const peak = validCells.reduce((best, cell) =>
      cell.occupancyAvg > best.occupancyAvg ? cell : best,
    );
    const threshold = peak.occupancyAvg * 0.9;
    const busyDays = Array.from(
      new Set(
        validCells
          .filter((cell) => cell.hour === peak.hour && cell.occupancyAvg >= threshold)
          .map((cell) => WEEKDAY_KEYS[cell.dayOfWeek])
          .filter((key): key is HomeLatestReportMessageKey => Boolean(key)),
      ),
    ).map((key) => translateHomeLatestReport(locale, key));

    if (busyDays.length > 0 && busyDays.length <= 3) {
      conclusions.push(
        translateHomeLatestReport(locale, 'home.latestReport.conclusion.peakDays', {
          days: joinDays(busyDays, locale),
          range: hourRange(peak.hour),
          occupancy: formatPercent(peak.occupancyAvg),
        }),
      );
    } else {
      conclusions.push(
        translateHomeLatestReport(locale, 'home.latestReport.conclusion.peakSlot', {
          range: hourRange(peak.hour),
          occupancy: formatPercent(peak.occupancyAvg),
        }),
      );
    }
  }

  const hardestDistrict = report.districts.undersupplied[0];
  if (hardestDistrict && hardestDistrict.totalHours > 0) {
    conclusions.push(
      translateHomeLatestReport(locale, 'home.latestReport.conclusion.districtFriction', {
        district: hardestDistrict.district,
        empty: formatPercent(hardestDistrict.emptyHours / hardestDistrict.totalHours),
        full: formatPercent(hardestDistrict.fullHours / hardestDistrict.totalHours),
      }),
    );
  }

  const anomaly = report.anomalies[0];
  if (anomaly) {
    const cause = anomaly.cause
      ? locale === 'en'
        ? (localizeServiceCause(anomaly.cause, locale) ?? anomaly.cause.label)
        : `${translateHomeLatestReport(
            locale,
            CAUSE_KEYS[anomaly.cause.kind] ?? 'home.latestReport.cause.event',
          )} (${anomaly.cause.label})`
      : translateHomeLatestReport(locale, 'home.latestReport.cause.none');

    conclusions.push(
      translateHomeLatestReport(locale, 'home.latestReport.conclusion.atypicalDay', {
        date: formatReportDateLabel(anomaly.day, locale),
        usage:
          anomaly.direction === 'up'
            ? translateHomeLatestReport(locale, 'home.latestReport.usage.more')
            : translateHomeLatestReport(locale, 'home.latestReport.usage.less'),
        cause,
      }),
    );
  }

  return conclusions.slice(0, HOME_LATEST_REPORT_MAX_CONCLUSIONS);
}

/**
 * Construye la vista ligera que consume la portada. Todo lo narrativo sale del
 * informe ya agregado; el bloque solo viaja con los datos que pinta.
 */
export function buildHomeLatestReportData(input: {
  report: MonthlyReport;
  locale?: Locale;
  nowIso: string;
  hasPdf: boolean;
  previousMonths?: readonly string[];
}): HomeLatestReportData {
  const locale = input.locale ?? DEFAULT_LOCALE;
  const { report, nowIso } = input;
  const currentMonth =
    currentMonthFromIso(nowIso) ?? currentMonthFromIso(report.monthKey) ?? report.monthKey;
  const conclusions = buildLocalizedConclusions(report, locale);

  const previousReports = Array.from(new Set(input.previousMonths ?? []))
    .filter(
      (monthKey) =>
        isValidMonthKey(monthKey) &&
        monthKey < report.monthKey &&
        monthKey < currentMonth,
    )
    .sort((left, right) => right.localeCompare(left))
    .slice(0, HOME_LATEST_REPORT_MAX_PREVIOUS)
    .map((monthKey) => ({
      monthKey,
      label: formatMonthLabel(monthKey, locale),
      href: appRoutes.reportMonth(monthKey),
    }));

  return {
    monthKey: report.monthKey,
    monthLabel: formatMonthLabel(report.monthKey, locale),
    periodStart: report.coverage.startAt,
    periodEnd: report.coverage.endAt,
    currentMonth,
    currentMonthLabel: formatMonthLabel(currentMonth, locale),
    coverage: {
      coveredDays: report.coverage.coveredDays,
      expectedDays: report.coverage.expectedDays,
      label: localizeCoverageLabel(report.coverage.label, locale),
      isComplete: report.coverage.isComplete,
    },
    conclusions,
    reportHref: appRoutes.reportMonth(report.monthKey),
    archiveHref: appRoutes.reports(),
    currentMonthHref: appRoutes.reportMonth(currentMonth),
    pdfHref: input.hasPdf ? reportPdfHref(report.monthKey, locale) : null,
    previousReports,
  };
}
