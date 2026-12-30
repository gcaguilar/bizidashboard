import { redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { resolveDataState } from '@/lib/data-state';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/i18n/locales';
import { localizeMonthlyReport } from '@/lib/i18n/reports';
import { evaluateCoverage } from '@/lib/metric-registry-coverage';
import { buildMonthlyReport } from '@/lib/monthly-report';
import { isValidMonthKey } from '@/lib/months';
import { loadPressCalendar } from '@/lib/press-calendar.server';
import { monthEvents } from '@/lib/press';
import { getCityEventPath, matchCityEventForPeriod } from '@/lib/city-events';
import { isGrowthCity } from '@/lib/growth-city';
import { appRoutes } from '@/lib/routes';
import { captureExceptionWithContext } from '@/lib/sentry-reporting';
import { buildFallbackMonthlyReport } from '@/lib/shared-data-fallbacks';
import { inputValidator } from '@/server-functions/input-validator';

const MonthInputSchema = z
  .union([
    z.string().max(512),
    z.object({
      month: z.string().max(512).optional(),
      locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
    }),
  ])
  .optional()
  .transform((input) => {
    if (typeof input === 'string') {
      return { month: input, locale: DEFAULT_LOCALE };
    }
    return {
      month: input?.month,
      locale: input?.locale ?? DEFAULT_LOCALE,
    };
  });

function evaluateReportCoverage(rawReport: Awaited<ReturnType<typeof buildMonthlyReport>>, locale: Locale) {
  const coverage = rawReport.coverage;
  const headline = rawReport.headline;
  return evaluateCoverage(
    {
      coveredDays: coverage?.coveredDays,
      expectedDays: coverage?.expectedDays,
      sampleCount: headline?.sampleCount,
      activeStations: headline?.activeStations,
      isClosed: coverage?.isClosed,
    },
    { locale }
  );
}

export const getReportMonthPageData = createServerFn({ method: 'GET' })
  .validator(inputValidator(MonthInputSchema))
  .handler(
    async ({ data }: { data: { month: string | undefined; locale: Locale } }) => {
      const { month, locale } = data;
      if (!month || !isValidMonthKey(month)) {
        throw redirect({ to: appRoutes.reports() });
      }

      const nowIso = new Date().toISOString();

      try {
        const [rawReport, calendar] = await Promise.all([
          buildMonthlyReport(month, nowIso),
          loadPressCalendar(Number(month.slice(0, 4))),
        ]);
        const report = localizeMonthlyReport(rawReport, locale);
        const coverageState = evaluateReportCoverage(rawReport, locale);
        const monthRow = report.trends.monthly.find((row) => row.monthKey === month) ?? null;

        const monthEventRows = monthEvents(month, calendar.events, report.trends.daily).map(
          (event) => {
            const cityEvent = isGrowthCity() ? matchCityEventForPeriod(event) : null;
            return {
              ...event,
              cityEventPath: cityEvent ? getCityEventPath(cityEvent.year, cityEvent.slug) : null,
            };
          },
        );

        return {
          month,
          monthRow,
          events: monthEventRows,
          unavailable: calendar.unavailable,
          report,
          coverageState,
          nearbyMonths: report.trends.monthly
            .filter((row) => row.monthKey !== month)
            .slice(-6)
            .reverse()
            .map((row) => row.monthKey),
          dataState: resolveDataState({
            hasData: report.hasReport,
            hasCoverage: report.hasReport || report.coverage.coveredDays > 0,
          }),
        };
      } catch (error) {
        captureExceptionWithContext(error, { area: 'reports.month', operation: 'loader' });
        const rawReport = buildFallbackMonthlyReport(month, nowIso);
        const report = localizeMonthlyReport(rawReport, locale);

        return {
          month,
          monthRow: null,
          events: [],
          unavailable: [],
          report,
          coverageState: evaluateReportCoverage(rawReport, locale),
          nearbyMonths: [] as string[],
          dataState: 'error' as const,
        };
      }
    },
  );
