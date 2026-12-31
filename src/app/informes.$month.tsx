import { ActivityIndexHint } from '@/app/_components/ActivityIndexHint';
import { createFileRoute } from '@tanstack/react-router'
import { lazy, Suspense, useEffect } from 'react'
import { DataStateNotice } from '@/app/_components/DataStateNotice'
import { TrackedLink } from '@/app/_components/TrackedLink';
import { buildBreadcrumbStructuredData, createReportBreadcrumb, type BreadcrumbItem } from '@/lib/breadcrumbs'
import { shouldShowDataStateNotice } from '@/lib/data-state'
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales'
import {
  createReportTranslator,
  localizeComparisonPeriodLabel,
} from '@/lib/i18n/reports'
import { localizeStructuredData, localizedUrl } from '@/lib/i18n/seo'
import { useLocale } from '@/lib/i18n/use-locale'
import { formatMonthLabel } from '@/lib/months'
import { getBrandName, getCityName, getSystemName } from '@/lib/site'
import { appRoutes } from '@/lib/routes'
import { growthOgPath } from '@/lib/growth-og'
import { formatInteger, formatPercent, formatRatioDelta } from '@/lib/format'
import { PageShell } from '@/components/layout/page-shell'
import { InteriorHeader, RelatedContent } from '@/components/layout/interior'
import { EmptyStateCard } from '@/components/ui/empty-state-card'
import { getReportMonthPageData } from '@/server-functions/informes-month'
import {
  getDefaultSocialImagePath,
  getSiteUrl,
} from '@/lib/site'
import { RouteErrorReporter } from '@/lib/route-error-reporting'
import { buildObservatoryEvent } from '@/lib/analytics'
import { toJsonLdScript } from '@/lib/structured-data'
import { buildSeoHead } from '@/lib/seo-head'
import { getActivityIndexUnits } from '@/lib/product-copy'
import { ReportSummary } from '@/app/informes/_components/ReportSummary';
import { ReportDistricts } from '@/app/informes/_components/ReportDistricts';
import { ReportProblems } from '@/app/informes/_components/ReportProblems';
import { ReportAnomalies } from '@/app/informes/_components/ReportAnomalies';
import { ReportConclusions } from '@/app/informes/_components/ReportConclusions';
import { ReportExportBar } from '@/app/informes/_components/ReportExportBar';
import { ReportRedistribution } from '@/app/informes/_components/ReportRedistribution';
import { ReportDemandFlow } from '@/app/informes/_components/ReportDemandFlow';
import { ReportEvents } from '@/app/informes/_components/ReportEvents';
import { ReportSectionNav, type ReportSectionNavItem } from '@/app/informes/_components/ReportSectionNav';
import { ReportAdjacentMonths } from '@/app/informes/_components/ReportAdjacentMonths';
import { reportDailyAverage } from '@/app/informes/_components/report-model';

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

// recharts y d3 son pesados y solo se necesitan en esta pagina: cargarlos en
// un chunk aparte evita incluirlos en el bundle inicial del informe.
const loadReportCharts = () =>
  import('@/app/informes/_components/ReportCharts').then((module) => ({
    default: module.ReportCharts,
  }));
const ReportCharts = lazy(loadReportCharts);

// El chunk perezoso no sale como modulepreload en el HTML: sin esto, el
// navegador no empieza a bajar recharts (~120 KB gz) hasta hidratar la pagina.
// Pedirlo al evaluar el chunk de la ruta lo solapa con la hidratacion.
if (typeof window !== 'undefined') {
  void loadReportCharts();
}

type ReportMonthPageData = Awaited<ReturnType<typeof getReportMonthPageData>>;

/** El mes en curso es parcial y cambia durante el dia. */
export const REPORTS_LIVE_CACHE_CONTROL =
  'public, max-age=60, s-maxage=300, stale-while-revalidate=600';
/**
 * Un mes cerrado esta sellado. Cloudflare puede servirlo desde edge; si un
 * backfill lo invalida, el edge puede tardar como maximo una semana en
 * refrescarlo (o antes si la revalidacion en segundo plano tiene exito).
 */
export const REPORTS_CLOSED_CACHE_CONTROL =
  'public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800';

export const Route = createFileRoute('/informes/$month')({
  loader: async ({
    params,
    context,
  }: {
    params: { month: string };
    context?: { locale?: Locale };
  }): Promise<ReportMonthPageData> =>
    getReportMonthPageData({
      data: {
        month: params.month,
        locale: context?.locale ?? DEFAULT_LOCALE,
      },
    }),
  head: (opts) => {
    const locale = resolveRouteLocale(opts.match)
    const t = createReportTranslator(locale)
    const month = opts.params.month ?? ''
    const monthPath = appRoutes.reportMonth(month)
    const monthLabel = formatMonthLabel(month, locale)
    const title = t('report.month.seo.title', {
      month: monthLabel,
      brand: getBrandName(),
    })
    const description = t('report.month.seo.description', {
      system: getSystemName(),
      city: getCityName(),
      month: monthLabel,
    })
    const socialImagePath = /^\d{4}-\d{2}$/.test(month)
      ? growthOgPath('report', month, locale)
      : getDefaultSocialImagePath()
    return buildSeoHead({
      title,
      description,
      path: monthPath,
      locale,
      ogType: 'article',
      robots: opts.loaderData?.monthRow
        ? 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1'
        : 'noindex, follow',
      socialImagePath,
      extraMeta: [
        { property: 'article:published_time', content: `${month}-01T00:00:00.000Z` },
        {
          property: 'article:modified_time',
          content: opts.loaderData?.report?.generatedAt ?? `${month}-01T00:00:00.000Z`,
        },
      ],
    })
  },
  errorComponent: InformesMonthErrorPage,
  component: InformesMonthPage,
  // `headers` va al final a proposito: declararlo antes del loader hace que
  // TypeScript pierda la inferencia de `loaderData` en `head` y `useLoaderData`.
  headers: ({ params }) => {
    const month = params.month ?? '';
    const currentMonth = new Date().toISOString().slice(0, 7);

    return {
      'Cache-Control':
        month < currentMonth ? REPORTS_CLOSED_CACHE_CONTROL : REPORTS_LIVE_CACHE_CONTROL,
    };
  },
})

function InformesMonthErrorPage({ error }: { error: unknown }) {
  const locale = useLocale()
  const t = createReportTranslator(locale)
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.reports.month" />
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('report.month.error.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          {t('report.month.error.title')}
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
          {t('report.month.error.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink href={appRoutes.reports()} className="ui-primary-button">
            {t('report.month.error.back')}
          </TrackedLink>
          <TrackedLink href={appRoutes.status()} className="ui-inline-action">
            {t('report.month.error.status')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  )
}

function ReportChartsFallback({ locale }: { locale: Locale }) {
  const t = createReportTranslator(locale)
  return (
    <section id="tendencias" className="ui-section-card scroll-mt-24" aria-busy="true">
      <p className="text-sm text-[var(--muted)]">{t('report.month.charts.loading')}</p>
    </section>
  );
}

export function buildReportMonthBreadcrumbs(month: string, locale: Locale) {
  const t = createReportTranslator(locale)
  const monthLabel = formatMonthLabel(month, locale)
  return createReportBreadcrumb(monthLabel, appRoutes.reportMonth(month)).map(
    (item, index) =>
      index === 0
        ? { ...item, label: t('report.breadcrumb.home') }
        : index === 1
          ? { ...item, label: t('report.breadcrumb.reports') }
          : item,
  )
}

export function buildReportMonthStructuredData(input: {
  month: string
  monthLabel: string
  generatedAt: string
  breadcrumbs: BreadcrumbItem[]
  locale: Locale
}) {
  const { month, monthLabel, generatedAt, breadcrumbs, locale } = input
  const t = createReportTranslator(locale)
  const rawStructuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs),
      {
        '@type': 'Article',
        headline: t('report.month.ld.headline', {
          system: getSystemName(),
          city: getCityName(),
          month: monthLabel,
        }),
        description: t('report.month.ld.description', {
          system: getSystemName(),
          city: getCityName(),
          month: monthLabel,
        }),
        inLanguage: locale === DEFAULT_LOCALE ? 'es-ES' : 'en',
        mainEntityOfPage: localizedUrl(appRoutes.reportMonth(month), locale),
        datePublished: `${month}-01T00:00:00.000Z`,
        dateModified: generatedAt,
        author: {
          '@type': 'Organization',
          name: getBrandName(),
          url: getSiteUrl(),
          sameAs: [
            'https://github.com/gcaguilar/bizidashboard',
            'https://www.linkedin.com/in/guillermocastella/',
          ],
        },
        publisher: { '@id': `${getSiteUrl()}/#organization` },
      },
    ],
  }
  return localizeStructuredData(rawStructuredData, locale)
}

export function buildReportSectionNavItems(locale: Locale): ReportSectionNavItem[] {
  const t = createReportTranslator(locale)
  return [
    { id: 'resumen', label: t('report.month.toc.summary') },
    { id: 'tendencias', label: t('report.month.toc.trends') },
    { id: 'flujo-diario', label: t('report.month.toc.demandFlow') },
    { id: 'barrios', label: t('report.month.toc.districts') },
    { id: 'problemas', label: t('report.month.toc.problems') },
    { id: 'redistribucion', label: t('report.month.toc.redistribution') },
    { id: 'anomalias', label: t('report.month.toc.anomalies') },
    { id: 'conclusiones', label: t('report.month.toc.conclusions') },
    { id: 'eventos', label: t('report.month.toc.events') },
    { id: 'descargar', label: t('report.month.toc.export') },
  ]
}

function InformesMonthPage() {
  const {
    month,
    monthRow,
    report,
    nearbyMonths,
    adjacentMonths,
    dataState,
    coverageState,
    events,
    unavailable,
  } = Route.useLoaderData()
  const locale = useLocale()
  const t = createReportTranslator(locale)
  const activityIndexUnits = getActivityIndexUnits(locale)
  const monthLabel = formatMonthLabel(month, locale)
  const breadcrumbs = buildReportMonthBreadcrumbs(month, locale)
  const adjacent = adjacentMonths ?? { previous: null, next: null };
  const navItems = buildReportSectionNavItems(locale);
  const comparisonPeriod = localizeComparisonPeriodLabel(report.comparison.periodLabel, locale);
  const dailyAverage = reportDailyAverage(
    report.headline.demandScore,
    report.coverage.coveredDays,
  );

  // Los graficos son un chunk perezoso. La pagina espera a que ReportCharts
  // avise de que ya esta montado (o a un margen de seguridad si el informe no
  // tiene graficos) antes de marcar la hidratacion que usa el render de PDF.
  const hasCharts =
    report.trends.monthly.length > 0 ||
    report.trends.hourly.length > 0 ||
    report.heatmap.length > 0

  useEffect(() => {
    let cancelled = false

    const markHydrated = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!cancelled) {
            document.documentElement.dataset.reportHydrated = 'true'
          }
        })
      })
    }

    const onChartsReady = () => markHydrated()

    // Si los graficos ya se montaron antes de este efecto (el hijo ejecuta su
    // efecto primero), el evento ya paso: el flag evita perderlo.
    if (document.documentElement.dataset.reportChartsReady === 'true') {
      markHydrated()
    } else {
      window.addEventListener('report-charts-ready', onChartsReady, { once: true })
    }

    const fallbackTimer = window.setTimeout(markHydrated, hasCharts ? 5000 : 0)

    return () => {
      cancelled = true
      window.clearTimeout(fallbackTimer)
      window.removeEventListener('report-charts-ready', onChartsReady)
      delete document.documentElement.dataset.reportHydrated
    }
  }, [hasCharts])

  const structuredData = monthRow
    ? buildReportMonthStructuredData({
        month,
        monthLabel,
        generatedAt: report.generatedAt,
        breadcrumbs,
        locale,
      })
    : null

  const relatedLinks = [
    ...nearbyMonths.slice(0, 2).map((relatedMonth) => ({
      href: appRoutes.reportMonth(relatedMonth),
      label: formatMonthLabel(relatedMonth, locale),
      description: t('report.index.item.title', {
        month: formatMonthLabel(relatedMonth, locale),
      }),
    })),
    {
      href: appRoutes.reports(),
      label: t('report.month.action.backArchive'),
    },
    {
      href: appRoutes.prensa(),
      label: t('report.index.press.action'),
    },
  ];

  return (
    <PageShell data-report-print data-report-export-root>
      {structuredData ? (
        <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }} />
      ) : null}
      <div className="ui-print-hide">
        <InteriorHeader
          title={t('report.month.hero.title', { month: monthLabel })}
          description={<>{t('report.month.hero.intro')}</>}
          breadcrumbs={breadcrumbs.map((item) => ({
            label: item.label,
            href: item.href ?? undefined,
          }))}
          meta={
            <>
              {report.comparison.isComparable ? (
                <span className="ui-chip">
                  {comparisonPeriod}
                </span>
              ) : null}
              {!report.coverage.isClosed ? (
                <span className="ui-chip border-[var(--warning)]/50 text-[var(--warning)]">
                  {t('report.index.provisional.badge')}
                </span>
              ) : null}
            </>
          }
        />
      </div>
      {shouldShowDataStateNotice(dataState) ? (
        <DataStateNotice
          state={dataState}
          locale={locale}
          subject={t('report.month.dataState.subject')}
          description={t('report.month.dataState.description')}
          href={appRoutes.status()}
          actionLabel={t('report.month.dataState.action')}
        />
      ) : null}
      {monthRow ? (
        <>
          <ReportAdjacentMonths
            previous={adjacent.previous}
            next={adjacent.next}
            locale={locale}
          />

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px] lg:items-start">
            <ReportSectionNav items={navItems} locale={locale} />
            <div className="min-w-0 space-y-4 lg:order-1">
              <ReportSummary
                id="resumen"
                report={report}
                locale={locale}
                coverageState={coverageState}
              />

              <section className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
                <article className="ui-section-card">
                  <p className="stat-label">
                    {locale === DEFAULT_LOCALE ? 'Índice de actividad' : t('report.month.stat.activityIndex')}{' '}
                    <ActivityIndexHint />
                  </p>
                  <p className="stat-value">{formatInteger(report.headline.demandScore, locale)}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {t('report.month.stat.total')} · {activityIndexUnits.total}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[var(--foreground)]">
                    {t('report.month.stat.dailyAverage')}:{' '}
                    {dailyAverage !== null
                      ? t('report.month.stat.perDay', {
                          value: formatInteger(Math.round(dailyAverage), locale),
                          unit: activityIndexUnits.perDay,
                        })
                      : t('report.month.stat.noComparison')}
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {report.headline.demandDeltaRatio !== null
                      ? t('report.month.stat.comparisonPeriod', {
                          delta: formatRatioDelta(report.headline.demandDeltaRatio),
                          period: comparisonPeriod,
                        })
                      : t('report.month.stat.noComparison')}
                  </p>
                </article>
                <article className="ui-section-card">
                  <p className="stat-label">{t('report.month.stat.occupancy')}</p>
                  <p className="stat-value">{formatPercent(report.headline.avgOccupancy)}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {report.headline.occupancyDeltaRatio !== null
                      ? t('report.month.stat.comparisonPeriod', {
                          delta: formatRatioDelta(report.headline.occupancyDeltaRatio),
                          period: comparisonPeriod,
                        })
                      : t('report.month.stat.noComparison')}
                  </p>
                </article>
                <article className="ui-section-card">
                  <p className="stat-label">{t('report.month.stat.activeStations')}</p>
                  <p className="stat-value">{formatInteger(report.headline.activeStations, locale)}</p>
                </article>
                <article className="ui-section-card">
                  <p className="stat-label">{t('report.month.stat.days')}</p>
                  <p className="stat-value">{report.coverage.coveredDays}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {t('report.month.stat.daysOf', { expected: report.coverage.expectedDays })}
                  </p>
                </article>
                <article className="ui-section-card">
                  <p className="stat-label">{t('report.month.stat.peakHour')}</p>
                  <p className="stat-value">
                    {report.headline.peakHour !== null ? `${String(report.headline.peakHour).padStart(2, '0')}:00` : '—'}
                  </p>
                </article>
                <article className="ui-section-card">
                  <p className="stat-label">{t('report.month.stat.anomalies')}</p>
                  <p className="stat-value">{report.anomalies.length}</p>
                  <p className="text-xs text-[var(--muted)]">{t('report.month.stat.anomaliesNote')}</p>
                </article>
              </section>

              <Suspense fallback={<ReportChartsFallback locale={locale} />}>
                <ReportCharts id="tendencias" report={report} locale={locale} />
              </Suspense>

              <ReportDemandFlow
                id="flujo-diario"
                dailyDemand={report.trends.daily}
                windowLabel={monthLabel}
                requestedDays={report.coverage.expectedDays}
                locale={locale}
              />

              <ReportDistricts id="barrios" report={report} locale={locale} />

              <ReportProblems id="problemas" report={report} locale={locale} />

              <ReportRedistribution id="redistribucion" report={report} locale={locale} />

              <ReportAnomalies id="anomalias" report={report} locale={locale} />

              <ReportConclusions id="conclusiones" report={report} locale={locale} />

              <ReportEvents
                id="eventos"
                events={events}
                unavailable={unavailable}
                locale={locale}
              />

              <ReportExportBar
                month={month}
                locale={locale}
                report={report}
                available={Boolean(monthRow) && report.hasReport && report.coverage.coveredDays > 0}
                shareUrl={localizedUrl(appRoutes.reportMonth(month), locale)}
                shareText={t('report.month.share.text', {
                  system: getSystemName(),
                  city: getCityName(),
                  month: monthLabel,
                })}
              />

              <section className="grid gap-4 lg:grid-cols-3 ui-print-hide">
                <article className="ui-section-card lg:col-span-2">
                  <h2 className="text-xl font-black text-[var(--foreground)]">
                    {t('report.month.action.exploreTitle')}
                  </h2>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <TrackedLink href={appRoutes.dashboardConclusions({ month })} ctaEvent={{ source: 'report_month', ctaId: 'open_dashboard', destination: 'dashboard_conclusions', entityType: 'report', monthPresent: true, sourceRole: 'hub', destinationRole: 'dashboard', transitionKind: 'to_dashboard' }} className="ui-primary-button">
                      {t('report.month.action.analyzeMonth')}
                    </TrackedLink>
                    <TrackedLink href={appRoutes.statsViajes()} ctaEvent={{ source: 'report_month', ctaId: 'view_series', destination: 'stats_viajes', sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }} className="ui-inline-action">
                      {locale === DEFAULT_LOCALE ? 'Ver la serie mensual' : t('report.month.action.viewSeries')}
                    </TrackedLink>
                    <TrackedLink href={appRoutes.statsBarrios()} ctaEvent={{ source: 'report_month', ctaId: 'view_districts', destination: 'stats_barrios', sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }} className="ui-inline-action">
                      {t('report.month.action.compareDistricts')}
                    </TrackedLink>
                    <TrackedLink href={appRoutes.reports()} trackingEvent={buildObservatoryEvent('report_opened', { surface: 'public', routeKey: 'monthly_report', source: 'report_month_archive' })} className="ui-inline-action">
                      {t('report.month.action.backArchive')}
                    </TrackedLink>
                  </div>
                </article>
                <article className="ui-section-card">
                  <h2 className="text-xl font-black text-[var(--foreground)]">
                    {t('report.month.other.title')}
                  </h2>
                  {nearbyMonths.length === 0 ? (
                    <p className="mt-3 text-sm text-[var(--muted)]">{t('report.month.other.empty')}</p>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {nearbyMonths.map((relatedMonth) => (
                        <TrackedLink key={relatedMonth} href={appRoutes.reportMonth(relatedMonth)} ctaEvent={{ source: 'report_month', ctaId: 'nearby_month', destination: 'monthly_report', entityType: 'report', monthPresent: true, sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }} className="ui-inline-action">
                          {formatMonthLabel(relatedMonth, locale)}
                        </TrackedLink>
                      ))}
                    </div>
                  )}
                </article>
              </section>

              <RelatedContent
                title={t('report.month.related.title')}
                links={relatedLinks}
              />
            </div>
          </div>
        </>
      ) : (
        <EmptyStateCard
          title={t('report.month.empty.title')}
          description={t('report.month.empty.description')}
        />
      )}
    </PageShell>
  )
}
