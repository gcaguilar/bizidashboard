import { TrackedLink } from '@/app/_components/TrackedLink';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { createReportTranslator } from '@/lib/i18n/reports';
import { formatMonthLabel } from '@/lib/months';
import { appRoutes } from '@/lib/routes';

type ReportAdjacentMonthsProps = {
  previous: string | null;
  next: string | null;
  locale?: Locale;
};

export function ReportAdjacentMonths({
  previous,
  next,
  locale = DEFAULT_LOCALE,
}: ReportAdjacentMonthsProps) {
  const t = createReportTranslator(locale);
  if (!previous && !next) {
    return null;
  }

  return (
    <nav
      aria-label={t('report.month.adjacent.prev')}
      className="grid gap-2 sm:grid-cols-2"
    >
      {previous ? (
        <TrackedLink
          href={appRoutes.reportMonth(previous)}
          ctaEvent={{
            source: 'report_month',
            ctaId: 'adjacent_month',
            destination: 'monthly_report',
            entityType: 'report',
            monthPresent: true,
            sourceRole: 'hub',
            destinationRole: 'hub',
            transitionKind: 'within_public',
          }}
          className="ui-surface-block ui-surface-block-interactive flex min-h-11 flex-col px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
            {t('report.month.adjacent.prev')}
          </span>
          <span className="text-sm font-bold text-[var(--foreground)]">
            {t('report.month.adjacent.prevLabel', {
              month: formatMonthLabel(previous, locale),
            })}
          </span>
        </TrackedLink>
      ) : (
        <span aria-hidden="true" />
      )}
      {next ? (
        <TrackedLink
          href={appRoutes.reportMonth(next)}
          ctaEvent={{
            source: 'report_month',
            ctaId: 'adjacent_month',
            destination: 'monthly_report',
            entityType: 'report',
            monthPresent: true,
            sourceRole: 'hub',
            destinationRole: 'hub',
            transitionKind: 'within_public',
          }}
          className="ui-surface-block ui-surface-block-interactive flex min-h-11 flex-col px-4 py-3 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
            {t('report.month.adjacent.next')}
          </span>
          <span className="text-sm font-bold text-[var(--foreground)]">
            {t('report.month.adjacent.nextLabel', {
              month: formatMonthLabel(next, locale),
            })}
          </span>
        </TrackedLink>
      ) : null}
    </nav>
  );
}
