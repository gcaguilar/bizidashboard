import { formatInteger } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  createReportTranslator,
  formatReportDateLabel,
  localizeServiceCause,
  localizeServiceCauseKind,
} from '@/lib/i18n/reports';
import type { MonthlyReport } from '@/lib/monthly-report';
import { getActivityIndexUnits } from '@/lib/product-copy';

type ReportAnomaliesProps = {
  report: MonthlyReport;
  locale?: Locale;
  id?: string;
};

export function ReportAnomalies({ report, locale = DEFAULT_LOCALE, id = 'anomalias' }: ReportAnomaliesProps) {
  const { anomalies } = report;
  const t = createReportTranslator(locale);
  const activityIndexUnits = getActivityIndexUnits(locale);

  if (anomalies.length === 0) {
    return (
      <section id={id} className="ui-section-card scroll-mt-24">
        <h2 className="text-xl font-black text-[var(--foreground)]">{t('report.anomalies.title')}</h2>
        <p className="mt-3 text-sm text-[var(--muted)]">
          {t('report.anomalies.empty')}
        </p>
      </section>
    );
  }

  return (
    <section id={id} className="ui-section-card scroll-mt-24">
      <h2 className="text-xl font-black text-[var(--foreground)]">{t('report.anomalies.title')}</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        {t('report.anomalies.intro')}
      </p>
      <ul className="mt-4 grid gap-2 md:grid-cols-2">
        {anomalies.map((anomaly) => {
          const isUp = anomaly.direction === 'up';
          const causeText = anomaly.cause
            ? locale === DEFAULT_LOCALE
              ? `${localizeServiceCauseKind(anomaly.cause.kind, locale)}: ${anomaly.cause.label}`
              : (localizeServiceCause(anomaly.cause, locale) ?? '')
            : t('report.anomalies.noCause');

          return (
            <li
              key={anomaly.day}
              className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--foreground)]">
                  <span className={isUp ? 'text-[var(--primary)]' : 'text-[var(--warning)]'} aria-hidden="true">
                    {isUp ? '▲' : '▼'}
                  </span>{' '}
                  <span className="sr-only">
                    {isUp ? t('report.index.chip.trendUp') : t('report.index.chip.trendDown')}
                  </span>
                  {formatReportDateLabel(anomaly.day, locale)}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                  {t('report.anomalies.itemDetail', {
                    demand: formatInteger(anomaly.demandScore, locale),
                    unit: activityIndexUnits.perDay,
                    baseline: formatInteger(anomaly.baseline, locale),
                  })}
                  {` · ${causeText}`}
                </p>
              </div>
              <span
                className={`shrink-0 text-sm font-bold ${isUp ? 'text-[var(--primary)]' : 'text-[var(--warning)]'}`}
              >
                {anomaly.deviationRatio >= 0 ? '+' : ''}
                {Math.round(anomaly.deviationRatio * 100)}%
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
