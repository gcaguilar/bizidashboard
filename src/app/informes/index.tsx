import { createFileRoute } from '@tanstack/react-router';
import { buildSeoHead } from '@/lib/seo-head';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import { shouldShowDataStateNotice } from '@/lib/data-state';
import { formatRatioDelta, formatInteger, formatPercent } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  createReportTranslator,
  localizeCoverageLabel,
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
  loader: () => getReportsIndexPageData(),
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
  const {
    months,
    monthMap,
    latestMonth,
    latestPeriodCoverage,
    latestTrend,
    latestComparisonLabel,
    currentMonth,
    reportsDataState,
  } = Route.useLoaderData();
  const locale = useLocale();
  const t = createReportTranslator(locale);
  const monthlyRows = new Map(Object.entries(monthMap));
  const activityIndexUnits = getActivityIndexUnits(locale);
  const latestTrendLabel =
    latestComparisonLabel === 'mismos días del mes anterior'
      ? t('report.index.trend.vsSameDays')
      : t('report.index.trend.vsPreviousMonth');
  const system = getSystemName();
  const city = getCityName();
  const breadcrumbs = buildReportsIndexBreadcrumbs(locale);
  const structuredData = buildReportsIndexStructuredData({
    months,
    locale,
    breadcrumbs,
  });

  // Para las filas del archivo comparamos solo meses ya cerrados: el mes en
  // curso es parcial y su total crudo no es comparable con un mes completo.
  // Normalizamos por dias para que no dependa de tener 28, 30 o 31 dias.
  function demandTrendFor(month: string): number | null {
    if (!currentMonth || month >= currentMonth) {
      return null;
    }

    const referenceMonth = previousMonthKey(month);
    const row = monthlyRows.get(month);
    const referenceRow = referenceMonth ? monthlyRows.get(referenceMonth) : undefined;
    const monthDays = monthDayCount(month);
    const referenceDays = referenceMonth ? monthDayCount(referenceMonth) : 0;

    if (!row || !referenceRow || monthDays <= 0 || referenceDays <= 0 || referenceRow.demandScore <= 0) {
      return null;
    }

    const monthRate = row.demandScore / monthDays;
    const referenceRate = referenceRow.demandScore / referenceDays;

    if (referenceRate <= 0) {
      return null;
    }

    return (monthRate - referenceRate) / referenceRate;
  }

  return (
    <PageShell>
      <PublicPageViewTracker pageType="report_archive" template="reports_index" pageSlug="informes" />

      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }} />

      <div className="mx-auto mb-4 w-full max-w-[1280px]">
        <SiteBreadcrumbs items={breadcrumbs} />
      </div>

      <header className="ui-page-hero">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-4xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {t('report.index.hero.eyebrow')}
            </p>
            <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
              {t('report.index.hero.title', { system, city })}
            </h1>
            <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
              {t('report.index.hero.intro')}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          {latestMonth ? (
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
              className="ui-primary-button inline-flex w-fit items-center gap-2 text-base"
            >
              {locale === DEFAULT_LOCALE
                ? `Abrir último informe: ${formatMonthLabel(latestMonth, locale)}`
                : t('report.index.openLatest', {
                    month: formatMonthLabel(latestMonth, locale),
                  })}
            </TrackedLink>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
            <span className="ui-chip">
              {t(
                months.length === 1
                  ? 'report.index.chip.monthsOne'
                  : 'report.index.chip.monthsOther',
                { count: months.length },
              )}
            </span>
            {latestPeriodCoverage ? (
              <span className="ui-chip">
                {t('report.index.chip.coverage', {
                  label: localizeCoverageLabel(latestPeriodCoverage.label, locale),
                  covered: latestPeriodCoverage.coveredDays,
                  expected: latestPeriodCoverage.expectedDays,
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
                {formatRatioDelta(latestTrend)} {latestTrendLabel}
              </span>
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
          </div>
        </div>
      </header>

      <section className="ui-section-card flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="text-xl font-black">{t('report.index.press.title')}</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {t('report.index.press.body')}
          </p>
        </div>
        <TrackedLink className="ui-primary-button" href={appRoutes.prensa()}>
          {t('report.index.press.action')}
        </TrackedLink>
      </section>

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

      <section className="grid gap-3 md:grid-cols-3">
        <article className="ui-section-card py-3">
          <p className="stat-label">
            {locale === DEFAULT_LOCALE ? 'Último mes con informe' : t('report.index.stat.latest')}
          </p>
          <p className="stat-value">
            {latestMonth
              ? formatMonthLabel(latestMonth, locale)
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

      <section className="ui-section-card">
        <div className="mb-3">
          <h2 className="text-xl font-black text-[var(--foreground)]">{t('report.index.list.title')}</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {locale === DEFAULT_LOCALE ? (
              <>
                Aquí puedes consultar el histórico de {system} {city} mes a mes. Cada informe resume un periodo concreto y te lleva a sus barrios, estaciones y rankings.
              </>
            ) : (
              t('report.index.list.intro', { system, city })
            )}
          </p>
        </div>

        <div className="space-y-3">
          {months.map((month) => {
            const row = monthlyRows.get(month);
            const trend = demandTrendFor(month);
            const monthLabel = formatMonthLabel(month, locale);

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
                <div>
                  <p className="text-sm font-semibold text-[var(--foreground)]">
                    {t('report.index.item.title', { month: monthLabel })}
                  </p>
                  <p className="text-[11px] text-[var(--muted)]">
                    {row
                      ? t('report.index.item.metrics', {
                          index: formatInteger(row.demandScore, locale),
                          units: activityIndexUnits.total,
                          occupancy: formatPercent(row.avgOccupancy),
                          stations: formatInteger(row.activeStations, locale),
                        })
                      : t('report.index.item.fallback')}
                  </p>
                  {month === latestMonth && latestPeriodCoverage ? (
                    <p className="mt-1 text-[11px] font-semibold text-[var(--primary)]">
                      {t('report.index.chip.coverage', {
                        label: localizeCoverageLabel(latestPeriodCoverage.label, locale),
                        covered: latestPeriodCoverage.coveredDays,
                        expected: latestPeriodCoverage.expectedDays,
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
                      {formatRatioDelta(trend)}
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
      </section>
    </PageShell>
  );
}
