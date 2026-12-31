import { publicationCharts, type PublicationChart } from './press-charts';
import { selectStories } from './press-selection';
import type { DataState } from '@/lib/data-state';
import type { CoverageEvaluation } from '@/lib/metric-registry-coverage';
import type { Insight } from '@/lib/insights/types';
import {
  formatInsightMetricValue,
  formatInsightPeriod,
  formatInsightVariation,
} from '@/lib/insights/copy';
import { getInsightTypeLabel } from '@/lib/i18n/insights';
import {
  formatMonthLabel,
  isReportMonthSealable,
  isValidMonthKey,
} from '@/lib/months';
import type {
  MonthlyReport,
  MonthlyReportComparison,
  MonthlyReportHeadline,
  ReportBalance,
} from '@/lib/monthly-report-types';
import type { PeriodCoverage } from '@/lib/temporal-comparison';
import { appRoutes } from '@/lib/routes';

export type PressBriefingInsight = {
  id: string;
  slug: string;
  href: string;
  title: string;
  summary: string;
  chart?: Insight['chart'];
  typeLabel: string;
  periodLabel: string;
  valueLabel: string;
  variationLabel: string;
  coverageLabel: string;
  publishedAt: string;
  updatedAt: string;
};

export type PressInsightsBriefing = {
  status: 'loading' | 'ok' | 'empty' | 'degraded' | 'unavailable';
  monthKey: string | null;
  generatedAt: string | null;
  items: PressBriefingInsight[];
};

export type PressClosedReportSummary = {
  month: string;
  monthLabel: string;
  generatedAt: string;
  dataState: DataState;
  coverageState: Pick<
    CoverageEvaluation,
    'state' | 'label' | 'description'
  > | null;
  coverage: PeriodCoverage;
  headline: MonthlyReportHeadline;
  comparison: MonthlyReportComparison;
  highlights?: string[];
  districts?: number;
  series?: number[];
  charts?: PublicationChart[];
  balance: ReportBalance;
  summary: string;
  href: string;
  exports: {
    pdf: string;
    csv: string;
    json: string;
  };
};

export type PressClosedReportState =
  'loading' | 'available' | 'empty' | 'error';

export type PressBriefing = {
  generatedAt: string;
  insights: PressInsightsBriefing;
  closedReport: PressClosedReportSummary | null;
  closedReportState: PressClosedReportState;
};

export type PressInsightsIndexInput = {
  monthKey: string;
  generatedAt: string;
  degraded: boolean;
  insights: Insight[];
};

export type PressReportMonthInput = {
  month: string;
  report: MonthlyReport;
  monthRow?: unknown | null;
  dataState: DataState;
  coverageState?: Pick<
    CoverageEvaluation,
    'state' | 'label' | 'description'
  > | null;
};

export type PressBriefingInput = {
  nowIso: string;
  reportsIndex: { months: string[] } | null;
  insightsIndex: PressInsightsIndexInput | null;
  closedReportData: PressReportMonthInput | null;
};

export const PRESS_MAX_CITABLE_INSIGHTS = 4;

/** Año del archivo de prensa a partir de `?fecha=YYYY-MM-DD` o del día UTC actual. */
export function pressYearForDate(
  fecha?: string | null,
  nowIso: string = new Date().toISOString(),
): number {
  if (fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    const year = Number(fecha.slice(0, 4));
    if (Number.isInteger(year) && year >= 1900 && year <= 2100) {
      return year;
    }
  }
  const year = Number(nowIso.slice(0, 4));
  return Number.isInteger(year) && year >= 1900
    ? year
    : new Date().getUTCFullYear();
}

/**
 * Elige el mes cerrado más reciente con informe publicable. Excluye el mes en
 * curso y la ventana de gracia de sellado para no citar un mes aún incompleto.
 */
export function selectLatestClosedReportMonth(
  months: readonly string[],
  nowIso: string,
): string | null {
  const currentMonth = nowIso.slice(0, 7);
  return (
    months
      .filter(
        (month) =>
          isValidMonthKey(month) &&
          month < currentMonth &&
          isReportMonthSealable(month, nowIso),
      )
      .sort((left, right) => right.localeCompare(left))[0] ?? null
  );
}

export function buildPressInsightItems(
  input: PressInsightsIndexInput | null,
  maxItems: number = PRESS_MAX_CITABLE_INSIGHTS,
  report?: MonthlyReport,
): PressInsightsBriefing {
  if (!input) {
    return {
      status: 'unavailable',
      monthKey: null,
      generatedAt: null,
      items: [],
    };
  }

  if (input.degraded) {
    return {
      status: 'degraded',
      monthKey: input.monthKey,
      generatedAt: input.generatedAt,
      items: [],
    };
  }

  const [year, month] = input.monthKey.split('-');
  const items = selectStories(input.insights, input.generatedAt, report)
    .slice(0, Math.max(0, maxItems))
    .map((insight) => ({
      id: insight.id,
      slug: insight.slug,
      href:
        year && month
          ? appRoutes.insight(year, month, insight.slug)
          : appRoutes.insights(),
      chart: insight.chart,
      title: insight.title,
      summary: insight.summary,
      typeLabel: getInsightTypeLabel('es', insight.type),
      periodLabel: formatInsightPeriod(insight),
      valueLabel: formatInsightMetricValue(insight.value, insight.unit),
      variationLabel: formatInsightVariation({
        variation: insight.variation,
        variationKind: insight.variationKind,
        unit: insight.unit,
      }),
      coverageLabel: insight.coverage.label,
      publishedAt: insight.publishedAt,
      updatedAt: insight.updatedAt,
    }));

  return {
    status: items.length > 0 ? 'ok' : 'empty',
    monthKey: input.monthKey,
    generatedAt: input.generatedAt,
    items,
  };
}

export function buildClosedReportSummary(
  input: PressReportMonthInput | null,
): PressClosedReportSummary | null {
  if (!input) {
    return null;
  }

  const { report, dataState, coverageState } = input;
  if (
    dataState === 'error' ||
    !report?.hasReport ||
    !isValidMonthKey(report.monthKey) ||
    !report.coverage?.isComplete ||
    !report.coverage.isClosed ||
    report.coverage.coveredDays <= 0 ||
    report.coverage.sampleCount <= 0
  ) {
    return null;
  }

  const month = report.monthKey;
  return {
    month,
    monthLabel: formatMonthLabel(month),
    generatedAt: report.generatedAt,
    dataState,
    coverageState: coverageState
      ? {
          state: coverageState.state,
          label: coverageState.label,
          description: coverageState.description,
        }
      : null,
    coverage: report.coverage,
    headline: report.headline,
    comparison: report.comparison,
    highlights:
      report.highlights?.slice(0, 3).map((h) => h.title + ' · ' + h.detail) ??
      [],
    districts: report.districts?.all?.length ?? 0,
    charts: publicationCharts(report),
    series:
      report.trends?.daily
        ?.filter((d) => d.sampleCount > 0)
        .map((d) => d.demandScore) ?? [],
    balance: report.balance,
    summary: report.summary,
    href: appRoutes.reportMonth(month),
    exports: {
      pdf: appRoutes.api.reports({ month, format: 'pdf' }),
      csv: appRoutes.api.reports({ month, format: 'csv' }),
      json: appRoutes.api.reports({ month }),
    },
  };
}

export function buildPressBriefing(input: PressBriefingInput): PressBriefing {
  const insights = buildPressInsightItems(
    input.insightsIndex,
    PRESS_MAX_CITABLE_INSIGHTS,
    input.closedReportData?.report ?? undefined,
  );

  let closedReport: PressClosedReportSummary | null = null;
  let closedReportState: PressClosedReportState = 'empty';

  if (!input.reportsIndex) {
    closedReportState = 'error';
  } else {
    const closedMonth = selectLatestClosedReportMonth(
      input.reportsIndex.months,
      input.nowIso,
    );

    if (closedMonth) {
      if (!input.closedReportData) {
        closedReportState = 'error';
      } else {
        closedReport = buildClosedReportSummary(input.closedReportData);
        if (closedReport) {
          closedReportState = 'available';
        } else if (input.closedReportData.dataState === 'error') {
          closedReportState = 'error';
        } else {
          closedReportState = 'empty';
        }
      }
    }
  }

  return {
    generatedAt: input.nowIso,
    insights,
    closedReport,
    closedReportState,
  };
}

/** Estado inicial mientras la consulta de briefing (solo caché) está en curso o falla. */
export function buildPressBriefingPlaceholder(
  status: 'loading' | 'error',
  nowIso: string,
): PressBriefing {
  return {
    generatedAt: nowIso,
    insights: {
      status: status === 'loading' ? 'loading' : 'unavailable',
      monthKey: null,
      generatedAt: null,
      items: [],
    },
    closedReport: null,
    closedReportState: status === 'loading' ? 'loading' : 'error',
  };
}

export function buildPressCitation(input: {
  brandName: string;
  systemName: string;
  cityName: string;
  year: string | number;
  accessedDateLabel: string;
  url: string;
  subject?: string | null;
}): string {
  const subject = input.subject?.trim()
    ? `${input.subject.trim()}. `
    : `Observatorio independiente de ${input.systemName} ${input.cityName}. `;
  return `${input.brandName} (${input.year}). ${subject}Consultado el ${input.accessedDateLabel} en ${input.url}`;
}
