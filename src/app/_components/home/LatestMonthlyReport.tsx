'use client';

import { useQuery } from '@tanstack/react-query';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { createHomeLatestReportTranslator } from '@/lib/i18n/home-latest-report';
import { useT } from '@/lib/i18n/use-locale';
import { getHomeLatestMonthlyReport } from '@/server-functions/home-latest-report';

export const HOME_LATEST_REPORT_QUERY_KEY = 'home-latest-monthly-report' as const;

/**
 * Último informe mensual cerrado con cobertura suficiente.
 *
 * No recibe props: carga su propio resumen ligero desde una server function
 * cacheada. Si no hay informe válido o la carga falla, no pinta nada para no
 * afectar al resto de la portada.
 */
export function LatestMonthlyReport() {
  const { locale } = useT();
  const t = createHomeLatestReportTranslator(locale);
  const { data, isError } = useQuery({
    queryKey: [HOME_LATEST_REPORT_QUERY_KEY, locale],
    queryFn: () => getHomeLatestMonthlyReport({ data: { locale } }),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  if (isError || !data) {
    return null;
  }

  return (
    <section className="ui-section-card" aria-labelledby="home-latest-report-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
            {t('home.latestReport.kicker')}
          </p>
          <h2
            id="home-latest-report-title"
            className="mt-2 text-xl font-black text-[var(--foreground)]"
          >
            {t('home.latestReport.title', { month: data.monthLabel })}
          </h2>
        </div>
        <span className="ui-chip max-w-full whitespace-normal normal-case tracking-normal">
          {t('home.latestReport.currentMonth', { month: data.currentMonthLabel })}
        </span>
      </div>

      <div className="flex flex-wrap gap-2 text-xs text-[var(--muted)]">
        <span className="ui-chip max-w-full whitespace-normal normal-case tracking-normal">
          {t('home.latestReport.period', { period: data.monthLabel })}
        </span>
        <span className="ui-chip max-w-full whitespace-normal normal-case tracking-normal">
          {t('home.latestReport.coverage', {
            covered: data.coverage.coveredDays,
            expected: data.coverage.expectedDays,
            label: data.coverage.label,
          })}
        </span>
      </div>

      {data.conclusions.length > 0 ? (
        <div>
          <h3 className="text-sm font-semibold text-[var(--foreground)]">
            {t('home.latestReport.conclusions')}
          </h3>
          <ul className="mt-2 space-y-2">
            {data.conclusions.map((conclusion, index) => (
              <li
                key={`${index}-${conclusion}`}
                className="flex min-w-0 gap-2 text-sm leading-6 text-[var(--muted)]"
              >
                <span aria-hidden="true" className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]" />
                <span className="min-w-0 break-words">{conclusion}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <TrackedLink
          href={data.reportHref}
          ctaEvent={{
            source: 'home_latest_report',
            ctaId: 'open_report',
            destination: 'monthly_report',
            entityType: 'report',
            monthPresent: true,
            sourceRole: 'home',
            destinationRole: 'detail',
            transitionKind: 'within_public',
          }}
          className="ui-primary-button"
        >
          {t('home.latestReport.open')}
        </TrackedLink>
        <TrackedLink
          href={data.archiveHref}
          ctaEvent={{
            source: 'home_latest_report',
            ctaId: 'open_previous_reports',
            destination: 'report_archive',
            sourceRole: 'home',
            destinationRole: 'hub',
            transitionKind: 'within_public',
          }}
          className="ui-inline-action"
        >
          {t('home.latestReport.previous')}
        </TrackedLink>
        <TrackedLink
          href={data.currentMonthHref}
          ctaEvent={{
            source: 'home_latest_report',
            ctaId: 'open_current_month',
            destination: 'monthly_report',
            entityType: 'report',
            monthPresent: true,
            sourceRole: 'home',
            destinationRole: 'detail',
            transitionKind: 'within_public',
          }}
          className="ui-inline-action"
        >
          {t('home.latestReport.currentMonthLink')}
        </TrackedLink>
        {data.pdfHref ? (
          <TrackedLink
            href={data.pdfHref}
            ctaEvent={{
              source: 'home_latest_report',
              ctaId: 'download_pdf',
              destination: 'report_pdf',
              entityType: 'report',
              monthPresent: true,
              sourceRole: 'home',
              destinationRole: 'detail',
              transitionKind: 'within_public',
            }}
            className="ui-inline-action"
            download
          >
            {t('home.latestReport.pdf')}
          </TrackedLink>
        ) : null}
      </div>

      {data.previousReports.length > 0 ? (
        <nav
          aria-label={t('home.latestReport.previousNav')}
          className="border-t border-[var(--border)] pt-3"
        >
          <ul className="flex flex-wrap gap-2">
            {data.previousReports.map((item) => (
              <li key={item.monthKey} className="min-w-0">
                <TrackedLink
                  href={item.href}
                  ctaEvent={{
                    source: 'home_latest_report',
                    ctaId: 'open_previous_report',
                    destination: 'monthly_report',
                    entityType: 'report',
                    monthPresent: true,
                    sourceRole: 'home',
                    destinationRole: 'detail',
                    transitionKind: 'within_public',
                  }}
                  className="ui-chip max-w-full whitespace-normal normal-case tracking-normal"
                >
                  {t('home.latestReport.previousItem', { month: item.label })}
                </TrackedLink>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </section>
  );
}
