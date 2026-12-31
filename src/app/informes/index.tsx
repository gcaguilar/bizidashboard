import { createFileRoute } from '@tanstack/react-router';
import { useMemo } from 'react';
import { buildSeoHead } from '@/lib/seo-head';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { InteriorHeader } from '@/components/layout/interior';
import { RelatedContent } from '@/components/layout/interior';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import { shouldShowDataStateNotice } from '@/lib/data-state';
import { formatRatioDelta, formatInteger, formatPercent } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  createReportTranslator,
  localizeComparisonPeriodLabel,
  localizeCoverageLabel,
  localizeMonthlyReport,
} from '@/lib/i18n/reports';
import { localizedUrl } from '@/lib/i18n/seo';
import { useLocale } from '@/lib/i18n/use-locale';
import { formatMonthLabel, monthDayCount, previousMonthKey } from '@/lib/months';
import { appRoutes } from '@/lib/routes';
import { getBrandName, getCityName, getSiteUrl, getSystemName } from '@/lib/site';
import { PageShell } from '@/components/layout/page-shell';
import { getReportsIndexPageData } from '@/server-functions/informes';
import { buildItemListStructuredData, toJsonLdScript } from '@/lib/structured-data';
import { getActivityIndexUnits } from '@/lib/product-copy';
import { ReportAnnualEvolution } from '@/app/informes/_components/ReportAnnualEvolution';
import {
  archiveDemandTrendFor,
  filterMonthsByYear,
  resolveReportArchivePeriods,
  resolveReportYears,
  selectClosedConclusions,
  type ReportMonthlyRow,
} from '@/app/informes/_components/report-model';

/**
 * El archivo cambia cuando se publica un mes nuevo, no en cada peticion. Se
 * cachea en el navegador 5 min y en Cloudflare 1 h, con revalidacion en
 * segundo plano.
 */
export const REPORTS_INDEX_CACHE_CONTROL =
  'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/informes/')({
  validateSearch: (search: Record<string, unknown>): { year?: string } => {
    const year = typeof search.year === 'string' && /^\d{4}$/.test(search.year)
      ? search.year
      : undefined;
    return year ? { year } : {};
  },
  headers: () => ({
    'Cache-Control': REPORTS_INDEX_CACHE_CONTROL,
  }),
  head: ({ match }) => {
    const locale = resolveRouteLocale(match);
    const t = createReportTranslator(locale);
    const system = getSystemName();
    const city = getCityName();
    return buildSeoHead({
      title: t('report.index.seo.title', { system, city }),
      description: t('report.index.seo.description', { system, city }),
      path: appRoutes.reports(),
      locale,
    });
  },
  loader: ({ context }: { context?: { locale?: Locale } }) =>
    getReportsIndexPageData({
      data: { locale: context?.locale ?? DEFAULT_LOCALE },
    }),
  component: ReportsIndexPage,
});

export function buildReportsIndexBreadcrumbs(locale: Locale) {
  const t = createReportTranslator(locale);
  return createRootBreadcrumbs({
    label: t('report.breadcrumb.reports'),
    href: appRoutes.reports(),
  }).map((item, index) =>
    index === 0 ? { ...item, label: t('report.breadcrumb.home') } : item,
  );
}

export function buildReportsIndexStructuredData(input: {
  months: string[];
  locale: Locale;
  breadcrumbs: ReturnType<typeof buildReportsIndexBreadcrumbs>;
}) {
  const { months, locale, breadcrumbs } = input;
  const t = createReportTranslator(locale);
  const system = getSystemName();
  const city = getCityName();
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: t('report.index.ld.name', { system, city }),
        description: t('report.index.ld.description', { system, city }),
        url: localizedUrl(appRoutes.reports(), locale),
        inLanguage: locale,
      },
      buildBreadcrumbStructuredData(breadcrumbs, locale),
      {
        '@type': 'Organization',
        name: getBrandName(),
        url: getSiteUrl(),
      },
      ...(months.length > 0
        ? [
            buildItemListStructuredData(
              t('report.index.ld.itemListName'),
              months.map((month) => ({
                name: t('report.index.ld.itemName', {
                  month: formatMonthLabel(month, locale),
                }),
                url: localizedUrl(appRoutes.reportMonth(month), locale),
              })),
            ),
          ]
        : []),
    ],
  };
}

function ReportsIndexPage() {
  const loaderData = Route.useLoaderData();
  const {
    months,
    monthMap,
    latestMonth,
    latestPeriodCoverage,
    latestTrend,
    latestComparisonLabel,
    currentMonth,
    reportsDataState,
  } = loaderData;
  const search = (Route.useSearch?.() ?? {}) as { year?: string };
  const navigate = Route.useNavigate?.();
  const locale = useLocale();
  const t = createReportTranslator(locale);
  const activityIndexUnits = getActivityIndexUnits(locale);
  const system = getSystemName();
  const city = getCityName();
  const breadcrumbs = buildReportsIndexBreadcrumbs(locale);
  const structuredData = buildReportsIndexStructuredData({
    months,
    locale,
    breadcrumbs,
  });

  const monthlyRows = useMemo(
    () =>
      Object.values(monthMap ?? {}) as ReportMonthlyRow[],
    [monthMap],
  );
  const monthlyByKey = useMemo(
    () => new Map(monthlyRows.map((row) => [row.monthKey, row])),
    [monthlyRows],
  );
  const periods = useMemo(
    () => resolveReportArchivePeriods(months ?? [], currentMonth ?? ''),
    [months, currentMonth],
  );
  const years = useMemo(() => resolveReportYears(months ?? []), [months]);
  const selectedYear =
    search.year && years.includes(search.year) ? search.year : null;
  const filteredMonths = useMemo(
    () => filterMonthsByYear(months ?? [], selectedYear),
    [months, selectedYear],
  );
  const evolutionYear =
    selectedYear ??
    periods.latestClosedMonth?.slice(0, 4) ??
    years[0] ??
    currentMonth?.slice(0, 4) ??
    '';

  const latestClosedMonth =
    loaderData.latestClosedMonth ?? periods.latestClosedMonth;
  const provisionalMonth =
    loaderData.provisionalMonth ?? periods.provisionalMonth;
  // Compatibilidad con loaders antiguos que devolvían el informe completo; el
  // loader actual solo envía las conclusiones ya localizadas y la cobertura.
  const legacyClosedReportRaw = (
    loaderData as { latestClosedReport?: import('@/lib/monthly-report').MonthlyReport | null }
  ).latestClosedReport;
  const legacyClosedReport = legacyClosedReportRaw
    ? localizeMonthlyReport(legacyClosedReportRaw, locale)
    : null;
  const closedConclusions = selectClosedConclusions(
    loaderData.latestClosedConclusions ?? legacyClosedReport?.monthlyConclusions ?? [],
    3,
  );
  const latestClosedCoverage = loaderData.latestClosedCoverage ?? legacyClosedReport?.coverage ?? null;
  const provisionalCoverage = loaderData.provisionalCoverage ?? null;
  const latestTrendLabel = latestComparisonLabel
    ? localizeComparisonPeriodLabel(latestComparisonLabel, locale)
    : null;

  const coverageForMonth = (month: string) => {
    if (latestClosedMonth === month) {
      return latestClosedCoverage;
    }
    if (provisionalMonth === month) {
      return provisionalCoverage;
    }
    if (latestMonth === month) {
      return latestPeriodCoverage;
    }
    return null;
  };

  const updateYear = (year: string) => {
    if (!navigate) {
      return;
    }
    void navigate({
      search: (previous: Record<string, unknown>) => ({
        ...previous,
        year: year || undefined,
      }),
      replace: false,
    });
  };

  const resolvedProvisionalCoverage = provisionalMonth
    ? coverageForMonth(provisionalMonth)
    : null;

  return (
    <PageShell>
      <PublicPageViewTracker pageType="report_archive" template="reports_index" pageSlug="informes" />

      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }} />

      <a className="ui-inline-action" href={appRoutes.special()}>Informes especiales</a>
      <InteriorHeader
        title={t('report.index.hero.title', { system, city })}
        description={<>{t('report.index.hero.intro')}</>}
        breadcrumbs={breadcrumbs.map((item) => ({
          label: item.label,
          href: item.href ?? undefined,
        }))}
        meta={
          <>
            <span className="ui-chip">
              {t(
                months.length === 1
                  ? 'report.index.chip.monthsOne'
                  : 'report.index.chip.monthsOther',
                { count: months.length },
              )}
            </span>
            {latestClosedMonth && latestClosedCoverage ? (
              <span className="ui-chip">
                {t('report.index.coverage', {
                  covered: latestClosedCoverage.coveredDays,
                  expected: latestClosedCoverage.expectedDays,
                })}
              </span>
            ) : null}
            {latestTrend !== null ? (
              <span
                className={`ui-chip ${latestTrend >= 0 ? 'text-[var(--primary)]' : 'text-[var(--warning)]'}`}
              >
                <span aria-hidden="true">{latestTrend >= 0 ? '▲' : '▼'}</span>
                <span className="sr-only">
                  {latestTrend >= 0
                    ? t('report.index.chip.trendUp')
                    : t('report.index.chip.trendDown')}
                </span>{' '}
                {formatRatioDelta(latestTrend)}
                {latestTrendLabel ? ` ${latestTrendLabel}` : ''}
              </span>
            ) : null}
          </>
        }
        actions={
          <>
            {latestClosedMonth ? (
              <TrackedLink
                href={appRoutes.reportMonth(latestClosedMonth)}
                ctaEvent={{
                  source: 'reports_hero',
                  ctaId: 'report_open',
                  destination: 'monthly_report',
                  entityType: 'report',
                  monthPresent: true,
                  sourceRole: 'hub',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
                className="ui-primary-button inline-flex items-center gap-2 text-base"
              >
                {t('report.index.closed.open')}: {formatMonthLabel(latestClosedMonth, locale)}
              </TrackedLink>
            ) : latestMonth ? (
              <TrackedLink
                href={appRoutes.reportMonth(latestMonth)}
                ctaEvent={{
                  source: 'reports_hero',
                  ctaId: 'report_open',
                  destination: 'monthly_report',
                  entityType: 'report',
                  monthPresent: true,
                  sourceRole: 'hub',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
                className="ui-primary-button inline-flex items-center gap-2 text-base"
              >
                {t('report.index.openLatest', {
                  month: formatMonthLabel(latestMonth, locale),
                })}
              </TrackedLink>
            ) : null}
            <TrackedLink
              href={appRoutes.statsViajes()}
              navigationEvent={{
                source: 'reports_hero',
                destination: 'dashboard_conclusions',
                sourceRole: 'hub',
                destinationRole: 'dashboard',
                transitionKind: 'to_dashboard',
              }}
              className="ui-inline-action"
            >
              {t('report.index.action.viewMonthlyEvolution')}
            </TrackedLink>
          </>
        }
      />

      {shouldShowDataStateNotice(reportsDataState) ? (
        <DataStateNotice
          state={reportsDataState}
          locale={locale}
          subject={t('report.index.dataState.subject')}
          description={t('report.index.dataState.description')}
          href={appRoutes.status()}
          actionLabel={t('report.index.dataState.action')}
        />
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
        <section className="ui-section-card" aria-labelledby="latest-closed-heading">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
            {t('report.index.closed.eyebrow')}
          </p>
          <h2 id="latest-closed-heading" className="mt-2 text-xl font-black text-[var(--foreground)]">
            {latestClosedMonth
              ? t('report.index.closed.title', {
                  month: formatMonthLabel(latestClosedMonth, locale),
                })
              : t('report.index.noData')}
          </h2>
          {latestClosedCoverage ? (
            <p className="mt-2 text-xs text-[var(--muted)]">
              {t('report.index.coverage', {
                covered: latestClosedCoverage.coveredDays,
                expected: latestClosedCoverage.expectedDays,
              })}{' '}
              ·{' '}
              {localizeCoverageLabel(latestClosedCoverage.label, locale)}
            </p>
          ) : null}

          {latestClosedMonth ? (
            <>
              <h3 className="mt-4 text-sm font-bold text-[var(--foreground)]">
                {t('report.index.closed.conclusions')}
              </h3>
              {closedConclusions.length > 0 ? (
                <ol className="mt-2 space-y-2 text-sm text-[var(--muted)]">
                  {closedConclusions.map((conclusion, index) => (
                    <li
                      key={`${conclusion}-${index}`}
                      className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-4 py-3"
                    >
                      <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--primary)]/15 text-[10px] font-bold text-[var(--primary)]">
                        {index + 1}
                      </span>
                      {conclusion}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-2 text-sm text-[var(--muted)]">
                  {t('report.index.closed.noConclusions')}
                </p>
              )}
              <TrackedLink
                href={appRoutes.reportMonth(latestClosedMonth)}
                ctaEvent={{
                  source: 'reports_archive',
                  ctaId: 'report_open',
                  destination: 'monthly_report',
                  entityType: 'report',
                  monthPresent: true,
                  sourceRole: 'hub',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
                className="ui-inline-action mt-4 inline-flex"
              >
                {t('report.index.closed.open')}
              </TrackedLink>
            </>
          ) : (
            <p className="mt-3 text-sm text-[var(--muted)]">{t('report.index.archive.empty')}</p>
          )}
        </section>

        {provisionalMonth ? (
          <section
            className="ui-section-card border-[var(--warning)]/50 bg-[var(--warning)]/5"
            aria-labelledby="provisional-report-heading"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {t('report.index.provisional.eyebrow')}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <h2 id="provisional-report-heading" className="text-xl font-black text-[var(--foreground)]">
                {t('report.index.provisional.title', {
                  month: formatMonthLabel(provisionalMonth, locale),
                })}
              </h2>
              <span className="ui-chip border-[var(--warning)]/50 text-[var(--warning)]">
                {t('report.index.provisional.badge')}
              </span>
            </div>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {t('report.index.provisional.body')}
            </p>
            {resolvedProvisionalCoverage ? (
              <p className="mt-2 text-xs font-semibold text-[var(--foreground)]">
                {t('report.index.provisional.coverage', {
                  label: localizeCoverageLabel(resolvedProvisionalCoverage.label, locale),
                  covered: resolvedProvisionalCoverage.coveredDays,
                  expected: resolvedProvisionalCoverage.expectedDays,
                })}
              </p>
            ) : null}
            <TrackedLink
              href={appRoutes.reportMonth(provisionalMonth)}
              ctaEvent={{
                source: 'reports_hero',
                ctaId: 'report_open',
                destination: 'monthly_report',
                entityType: 'report',
                monthPresent: true,
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
              className="ui-secondary-button mt-3 inline-flex"
            >
              {t('report.index.provisional.open')}
            </TrackedLink>
          </section>
        ) : null}
      </div>

      <section className="ui-section-card flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="text-xl font-black text-[var(--foreground)]">{t('report.index.press.title')}</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">{t('report.index.press.body')}</p>
        </div>
        <TrackedLink className="ui-primary-button" href={appRoutes.prensa()}>
          {t('report.index.press.action')}
        </TrackedLink>
      </section>

      <section className="ui-section-card">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-[var(--foreground)]">
              {t('report.index.list.title')}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t('report.index.list.intro', { system, city })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="reports-year-filter" className="text-xs font-semibold text-[var(--muted)]">
              {t('report.index.year.label')}
            </label>
            <select
              id="reports-year-filter"
              value={selectedYear ?? ''}
              onChange={(event) => updateYear(event.target.value)}
              className="min-h-11 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <option value="">{t('report.index.year.all')}</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        <article className="ui-section-card py-3">
          <p className="stat-label">{t('report.index.stat.latest')}</p>
          <p className="stat-value">
            {latestClosedMonth
              ? formatMonthLabel(latestClosedMonth, locale)
              : t('report.index.noData')}
          </p>
        </article>
        <article className="ui-section-card py-3">
          <p className="stat-label">{t('report.index.stat.published')}</p>
          <p className="stat-value">{months.length}</p>
        </article>
        <article className="ui-section-card py-3">
          <p className="stat-label">{t('report.index.stat.rangeLabel')}</p>
          <p className="text-sm font-semibold text-[var(--foreground)]">
            {months.length === 0
              ? t('report.index.noData')
              : `${formatMonthLabel(months[months.length - 1], locale)} – ${formatMonthLabel(months[0], locale)}`}
          </p>
        </article>
      </section>

      {evolutionYear ? (
        <ReportAnnualEvolution
          monthlyRows={monthlyRows}
          year={evolutionYear}
          currentMonth={currentMonth}
          locale={locale}
        />
      ) : null}

      <section className="ui-section-card" aria-labelledby="reports-archive-heading">
        <div className="mb-3">
          <h2 id="reports-archive-heading" className="text-xl font-black text-[var(--foreground)]">
            {t('report.index.archive.title')}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {selectedYear
              ? t('report.index.archive.filtered', {
                  count: filteredMonths.length,
                  year: selectedYear,
                })
              : t('report.index.list.intro', { system, city })}
          </p>
        </div>

        {filteredMonths.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">{t('report.index.archive.empty')}</p>
        ) : (
          <div className="space-y-3">
            {filteredMonths.map((month) => {
              const row = monthlyByKey.get(month);
              const referenceMonth = previousMonthKey(month);
              const referenceRow = referenceMonth
                ? monthlyByKey.get(referenceMonth)
                : undefined;
              const trend = archiveDemandTrendFor(
                month,
                row,
                referenceRow,
                currentMonth,
              );
              const monthLabel = formatMonthLabel(month, locale);
              const coverage = coverageForMonth(month);
              const isProvisional = Boolean(provisionalMonth && month === provisionalMonth);
              const monthDays = row ? monthDayCount(month) : 0;
              const dailyAverage = row && monthDays > 0 ? row.demandScore / monthDays : null;

              return (
                <TrackedLink
                  key={month}
                  href={appRoutes.reportMonth(month)}
                  ctaEvent={{
                    source: 'reports_archive',
                    ctaId: 'report_open',
                    destination: 'monthly_report',
                    entityType: 'report',
                    monthPresent: true,
                    sourceRole: 'hub',
                    destinationRole: 'hub',
                    transitionKind: 'within_public',
                  }}
                  className="ui-surface-block ui-surface-block-interactive flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--foreground)]">
                        {t('report.index.item.title', { month: monthLabel })}
                      </p>
                      {isProvisional ? (
                        <span className="ui-chip text-[10px]">
                          {t('report.index.provisional.badge')}
                        </span>
                      ) : null}
                    </div>
                    {row ? (
                      <>
                        <p className="mt-1 text-[11px] text-[var(--muted)]">
                          {t('report.index.archive.total', {
                            value: formatInteger(row.demandScore, locale),
                            unit: activityIndexUnits.total,
                          })}
                          {' · '}
                          {t('report.index.archive.daily', {
                            value: dailyAverage !== null
                              ? formatInteger(Math.round(dailyAverage), locale)
                              : '—',
                            unit: activityIndexUnits.perDay,
                          })}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                          {t('report.index.item.occupancyStations', {
                            occupancy: formatPercent(row.avgOccupancy),
                            stations: formatInteger(row.activeStations, locale),
                          })}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-[11px] text-[var(--muted)]">
                        {t('report.index.item.fallback')}
                      </p>
                    )}
                    {isProvisional && coverage ? (
                      <p className="mt-1 text-[11px] font-semibold text-[var(--primary)]">
                        {t('report.index.archive.provisional', {
                          covered: coverage.coveredDays,
                          expected: coverage.expectedDays,
                        })}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {trend !== null ? (
                      <span
                        className={`text-[11px] font-bold ${trend >= 0 ? 'text-[var(--primary)]' : 'text-[var(--warning)]'}`}
                      >
                        <span aria-hidden="true">{trend >= 0 ? '▲' : '▼'}</span>
                        <span className="sr-only">
                          {trend >= 0
                            ? t('report.index.chip.trendUp')
                            : t('report.index.chip.trendDown')}
                        </span>{' '}
                        {t('report.index.archive.trend', {
                          delta: formatRatioDelta(trend),
                        })}
                      </span>
                    ) : null}
                    <span className="text-xs font-bold text-[var(--primary)]">
                      {t('report.index.item.open')}
                    </span>
                  </div>
                </TrackedLink>
              );
            })}
          </div>
        )}
      </section>

      <RelatedContent
        title={t('report.index.press.title')}
        links={[
          {
            href: appRoutes.prensa(),
            label: t('report.index.press.action'),
            description: t('report.index.press.body'),
          },
          {
            href: appRoutes.statsViajes(),
            label: t('report.index.action.viewMonthlyEvolution'),
          },
          {
            href: appRoutes.status(),
            label: t('report.index.dataState.action'),
          },
        ]}
      />
    </PageShell>
  );
}
