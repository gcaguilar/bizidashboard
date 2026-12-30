import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { buildLocalizedReportBalance } from '@/lib/i18n/reports';
import type { MonthlyReportComparison, ReportBalance } from '@/lib/monthly-report-types';

/**
 * Convierte la comparacion temporal en un balance en lenguaje claro. El titulo
 * siempre lleva la magnitud sin signo (nunca "cayo un -15%").
 *
 * El informe se guarda en espanol (cache y snapshots compartidos entre
 * idiomas); `locale` permite construir el balance en otro idioma al leerlo.
 */
export function buildReportBalance(input: {
  comparison: MonthlyReportComparison;
  previousMonthKey: string | null;
  locale?: Locale;
}): ReportBalance {
  return buildLocalizedReportBalance(
    {
      comparison: input.comparison,
      previousMonthKey: input.previousMonthKey,
    },
    input.locale ?? DEFAULT_LOCALE,
  );
}
