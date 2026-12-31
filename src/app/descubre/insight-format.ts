import { formatInteger } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { translateInsight } from '@/lib/insights/ui-copy';
import type { InsightCoverage } from '@/lib/insights/types';

/**
 * Resumen de cobertura con lenguaje ciudadano para las páginas de
 * descubrimientos. Mantiene exactamente los días y el número de mediciones del
 * modelo; no recalcula ni redondea la cobertura.
 */
export function formatInsightCoverageCitizen(
  coverage: InsightCoverage,
  locale: Locale = DEFAULT_LOCALE
): string {
  if (
    !Number.isFinite(coverage.expectedDays) ||
    coverage.expectedDays <= 0
  ) {
    return translateInsight(locale, 'insight.coverage.noPeriod');
  }
  const ratio = Math.min(
    1,
    Math.max(0, coverage.coveredDays / coverage.expectedDays)
  );
  const percent = Math.round(ratio * 100);
  const readings = formatInteger(Math.max(0, coverage.sampleCount), locale);
  return translateInsight(locale, 'insight.coverage.summary', {
    covered: coverage.coveredDays,
    expected: coverage.expectedDays,
    percent,
    readings,
  });
}
