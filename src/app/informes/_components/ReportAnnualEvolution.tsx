import { TrackedLink } from '@/app/_components/TrackedLink';
import { formatInteger, formatRatioDelta } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { createReportTranslator } from '@/lib/i18n/reports';
import { formatMonthLabel } from '@/lib/months';
import { appRoutes } from '@/lib/routes';
import { getActivityIndexUnits } from '@/lib/product-copy';
import {
  buildAnnualEvolution,
  type ReportMonthlyRow,
} from '@/app/informes/_components/report-model';

type ReportAnnualEvolutionProps = {
  monthlyRows: ReportMonthlyRow[];
  year: string;
  currentMonth: string;
  locale?: Locale;
};

function shortMonthLabel(monthKey: string, locale: Locale): string {
  const full = formatMonthLabel(monthKey, locale);
  return full.split(' ')[0] ?? monthKey;
}

export function ReportAnnualEvolution({
  monthlyRows,
  year,
  currentMonth,
  locale = DEFAULT_LOCALE,
}: ReportAnnualEvolutionProps) {
  const t = createReportTranslator(locale);
  const units = getActivityIndexUnits(locale);
  const evolution = buildAnnualEvolution(monthlyRows, year, currentMonth);
  const headingId = `annual-evolution-${year}`;

  if (evolution.points.length === 0) {
    return (
      <section className="ui-section-card" aria-labelledby={headingId}>
        <h2 id={headingId} className="text-xl font-black text-[var(--foreground)]">
          {t('report.index.annual.title', { year })}
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {t('report.index.annual.noData')}
        </p>
      </section>
    );
  }

  const maxDaily = Math.max(
    1,
    ...evolution.points.map((point) => point.dailyAverage ?? 0),
  );

  return (
    <section className="ui-section-card" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <h2 id={headingId} className="text-xl font-black text-[var(--foreground)]">
            {t('report.index.annual.title', { year })}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t('report.index.annual.intro')}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-right text-xs text-[var(--muted)]">
          <div>
            <dt>{t('report.index.annual.total')}</dt>
            <dd className="text-base font-bold text-[var(--foreground)]">
              {formatInteger(Math.round(evolution.total), locale)} {units.total}
            </dd>
          </div>
          <div>
            <dt>{t('report.index.annual.daily')}</dt>
            <dd className="text-base font-bold text-[var(--foreground)]">
              {evolution.dailyAverage !== null
                ? t('report.index.archive.daily', {
                    value: formatInteger(Math.round(evolution.dailyAverage), locale),
                    unit: units.perDay,
                  })
                : t('report.index.noData')}
            </dd>
          </div>
        </dl>
      </div>

      <ol
        className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
        aria-label={t('report.index.annual.tableCaption', { year })}
      >
        {evolution.points.map((point) => {
          const monthLabel = formatMonthLabel(point.monthKey, locale);
          const shortLabel = shortMonthLabel(point.monthKey, locale);
          const height = point.dailyAverage !== null
            ? Math.max(6, Math.round((point.dailyAverage / maxDaily) * 100))
            : 0;

          return (
            <li key={point.monthKey} className="min-w-0">
              <TrackedLink
                href={appRoutes.reportMonth(point.monthKey)}
                ctaEvent={{
                  source: 'reports_annual',
                  ctaId: 'report_open',
                  destination: 'monthly_report',
                  entityType: 'report',
                  monthPresent: true,
                  sourceRole: 'hub',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
                className="ui-surface-block ui-surface-block-interactive block h-full px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-[var(--muted)]">
                  <span className="truncate">{shortLabel}</span>
                  {point.provisional ? (
                    <span className="ui-chip text-[10px]">
                      {t('report.index.provisional.badge')}
                    </span>
                  ) : null}
                </div>
                <div className="mt-2 flex h-20 items-end" aria-hidden="true">
                  <span
                    className="block w-full rounded-t bg-[var(--primary)]/80"
                    style={{ height: `${height}%` }}
                  />
                </div>
                <p className="mt-2 text-xs font-bold text-[var(--foreground)]">
                  {point.dailyAverage !== null
                    ? t('report.index.archive.daily', {
                        value: formatInteger(Math.round(point.dailyAverage), locale),
                        unit: units.perDay,
                      })
                    : t('report.index.noData')}
                </p>
                <p className="text-[10px] text-[var(--muted)]">
                  {t('report.index.archive.total', {
                    value: formatInteger(Math.round(point.total), locale),
                    unit: units.total,
                  })}
                </p>
                {point.yoyRatio !== null ? (
                  <p
                    className={`text-[10px] font-semibold ${
                      point.yoyRatio >= 0
                        ? 'text-[var(--primary)]'
                        : 'text-[var(--warning)]'
                    }`}
                  >
                    {formatRatioDelta(point.yoyRatio)} {t('report.index.annual.yoy')}
                  </p>
                ) : (
                  <p className="text-[10px] text-[var(--muted)]">{monthLabel}</p>
                )}
              </TrackedLink>
            </li>
          );
        })}
      </ol>

      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-semibold text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]">
          {t('report.index.annual.tableCaption', { year })}
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <caption className="sr-only">
              {t('report.index.annual.tableCaption', { year })}
            </caption>
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                <th scope="col" className="py-2 pr-3 font-semibold">
                  {t('report.index.annual.month')}
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  {t('report.index.annual.total')}
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  {t('report.index.annual.daily')}
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  {t('report.index.annual.period')}
                </th>
              </tr>
            </thead>
            <tbody>
              {evolution.points.map((point) => (
                <tr key={point.monthKey} className="border-b border-[var(--border)]/60">
                  <th scope="row" className="py-2 pr-3 font-semibold text-[var(--foreground)]">
                    {formatMonthLabel(point.monthKey, locale)}
                  </th>
                  <td className="py-2 pr-3 text-[var(--muted)]">
                    {formatInteger(Math.round(point.total), locale)} {units.total}
                  </td>
                  <td className="py-2 pr-3 text-[var(--muted)]">
                    {point.dailyAverage !== null
                      ? t('report.index.archive.daily', {
                          value: formatInteger(Math.round(point.dailyAverage), locale),
                          unit: units.perDay,
                        })
                      : t('report.index.noData')}
                  </td>
                  <td className="py-2 pr-3 text-[var(--muted)]">
                    {point.provisional
                      ? t('report.index.annual.provisional')
                      : t('report.index.annual.closed')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
