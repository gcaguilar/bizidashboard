import { createFileRoute, notFound } from '@tanstack/react-router';
import { PageShell } from '@/components/layout/page-shell';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { ShareButton } from '@/app/_components/ShareButton';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import { truncateText } from '@/lib/insights/copy';
import { resolveInsightEventLink } from '@/lib/insights/event-links';
import {
  describeInsightVariationLocalized,
  formatCoverageSummaryLocalized,
  formatInsightDateTimeLabel,
  formatInsightDayLocalized,
  formatInsightMetricValueLocalized,
  formatInsightPeriodLocalized,
  formatInsightVariationLocalized,
  getInsightUnitLabel,
  localizeInsightChart,
  localizeInsightRelatedLabel,
  localizeInsightWindowLabel,
  createInsightTranslator,
  translateInsight,
} from '@/lib/insights/ui-copy';
import type {
  Insight,
  InsightChart,
  InsightMetricUnit,
} from '@/lib/insights/types';
import {
  getInsightTypeLabel,
  localizeInsight,
} from '@/lib/i18n/insights';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { localizedUrl } from '@/lib/i18n/seo';
import { useT } from '@/lib/i18n/use-locale';
import { formatInteger } from '@/lib/format';
import { getHttpErrorStatus } from '@/lib/http-error';
import { appRoutes } from '@/lib/routes';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import { buildSeoHead } from '@/lib/seo-head';
import { growthOgPath } from '@/lib/growth-og';
import {
  getBrandName,
  getCityName,
  getDefaultSocialImagePath,
  getSystemName,
} from '@/lib/site';
import { toJsonLdScript } from '@/lib/structured-data';
import { getInsightDetailData } from '@/server-functions/insights';
import { resolveInsightDataState } from '@/app/descubre/insight-data-state';

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/descubre/$year/$month/$slug')({
  loader: async ({
    params,
    context,
  }: {
    params: { year: string; month: string; slug: string };
    context?: { locale?: Locale };
  }) => {
    const locale = context?.locale ?? DEFAULT_LOCALE;
    const data = await getInsightDetailData({
      data: {
        year: params.year,
        month: params.month,
        slug: params.slug,
        locale,
      },
    });
    if (!data?.insight) {
      throw notFound({
        data: {
          description: translateInsight(locale, 'insight.detail.notFound.body', {
            slug: params.slug ?? '',
            month: `${params.year ?? ''}-${params.month ?? ''}`,
          }),
        },
      });
    }
    return data;
  },
  head: ({ params, loaderData, match }) => {
    const locale = resolveRouteLocale(match);
    const insight = loaderData?.insight;
    const path = appRoutes.insight(
      params.year ?? '',
      params.month ?? '',
      params.slug ?? ''
    );
    const brand = getBrandName();
    const city = getCityName();
    if (!insight) {
      return buildSeoHead({
        title: translateInsight(locale, 'insight.meta.seo.detail.notFoundTitle', {
          brand,
        }),
        description: translateInsight(
          locale,
          'insight.meta.seo.detail.notFoundDescription',
          { city }
        ),
        path,
        locale,
        robots: 'noindex, follow',
        socialImagePath: getDefaultSocialImagePath(),
      });
    }
    const localized = localizeInsight(insight, locale);
    const description = truncateText(localized.summary, 155);
    return buildSeoHead({
      title: `${truncateText(localized.title, 78)} | ${brand}`,
      description,
      path,
      locale,
      socialTitle: localized.title,
      socialDescription: description,
      robots: insight.indexable ? undefined : 'noindex, follow',
      socialImagePath: growthOgPath(
        'insight',
        `${params.year ?? ''}/${params.month ?? ''}/${insight.slug}`,
        locale,
      ),
      ogType: 'article',
      extraMeta: [
        { property: 'article:published_time', content: insight.publishedAt },
        { property: 'article:modified_time', content: insight.updatedAt },
        { property: 'article:section', content: localized.typeLabel },
      ],
    });
  },
  errorComponent: InsightDetailErrorPage,
  notFoundComponent: InsightDetailNotFoundPage,
  component: InsightDetailPage,
});

function InsightDetailNotFoundPage() {
  const { year, month, slug } = Route.useParams();
  const { locale } = useT();
  const t = createInsightTranslator(locale);
  return (
    <PageShell>
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('insight.detail.notFound.eyebrow')}
        </p>
        <h1 className="text-3xl font-black leading-tight text-[var(--foreground)]">
          {t('insight.detail.notFound.title')}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          {t('insight.detail.notFound.body', {
            slug,
            month: `${year}-${month}`,
          })}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink className="ui-primary-button" href={appRoutes.insights()}>
            {t('insight.action.viewAll')}
          </TrackedLink>
          <TrackedLink className="ui-inline-action" href={appRoutes.reports()}>
            {t('insight.action.viewReports')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

function InsightDetailErrorPage({ error }: { error: unknown }) {
  const status = getHttpErrorStatus(error);
  const temporary = status === 503;
  const { locale } = useT();
  const t = createInsightTranslator(locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.insights.detail" />
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {temporary
            ? t('insight.detail.error.eyebrow.temporary')
            : t('insight.detail.error.eyebrow.generic')}
        </p>
        <h1 className="text-3xl font-black leading-tight text-[var(--foreground)]">
          {temporary
            ? t('insight.detail.error.title.temporary')
            : t('insight.detail.error.title.generic')}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          {temporary
            ? t('insight.detail.error.body.temporary')
            : t('insight.detail.error.body.generic')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink className="ui-primary-button" href={appRoutes.insights()}>
            {t('insight.detail.error.back')}
          </TrackedLink>
          <TrackedLink className="ui-inline-action" href={appRoutes.status()}>
            {t('insight.action.viewStatus')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

function shortValue(
  value: number,
  unit: InsightMetricUnit | undefined,
  locale: Locale
): string {
  if (!Number.isFinite(value)) return '—';
  if (unit === 'ratio') return `${Math.round(value * 100)}%`;
  if (unit === 'minutes' || unit === 'hour') {
    return formatInteger(Math.round(value), locale);
  }
  const abs = Math.abs(value);
  if (abs >= 100) return formatInteger(Math.round(value), locale);
  return Number.isInteger(value) ? formatInteger(value, locale) : value.toFixed(1);
}

function InsightChartView({
  chart,
  locale,
}: {
  chart: InsightChart;
  locale: Locale;
}) {
  const t = createInsightTranslator(locale);
  const width = 640;
  const height = 248;
  const margin = { top: 20, right: 18, bottom: 46, left: 48 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const points = chart.points;
  const allValues = points.flatMap((point) => [
    point.value,
    ...(point.baseline === null || point.baseline === undefined ? [] : [point.baseline]),
  ]);
  const rawMax = Math.max(...allValues, 0);
  const rawMin = Math.min(...allValues, 0);
  const yMax = rawMax > 0 ? rawMax * 1.08 : 1;
  const yMin = rawMin < 0 ? rawMin * 1.1 : 0;
  const span = yMax - yMin || 1;
  const bottomY = margin.top + innerHeight;
  const yFor = (value: number) =>
    margin.top + innerHeight - ((value - yMin) / span) * innerHeight;
  const hasBaseline = points.some(
    (point) => point.baseline !== null && point.baseline !== undefined
  );
  const xCenterFor = (index: number) => {
    if (points.length <= 1) return margin.left + innerWidth / 2;
    return margin.left + (index / (points.length - 1)) * innerWidth;
  };
  const slotWidth = points.length > 0 ? innerWidth / points.length : innerWidth;
  const showLabel = (index: number) => {
    if (points.length <= 12) return true;
    if (index === 0 || index === points.length - 1) return true;
    return index % Math.ceil(points.length / 6) === 0;
  };
  const ticks = [yMin, yMin + span / 2, yMax];

  return (
    <figure className="ui-section-card">
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-lg font-black text-[var(--foreground)]">
          {chart.title}
        </span>
        {hasBaseline ? (
          <span className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted)]">
            <span className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="inline-block h-2 w-3 rounded-sm bg-[var(--primary)]"
              />
              {t('insight.chart.current')}
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="inline-block h-2 w-3 rounded-sm bg-[var(--muted)] opacity-60"
              />
              {t('insight.chart.reference')}
            </span>
          </span>
        ) : null}
      </figcaption>
      <svg
        role="img"
        aria-label={t('insight.chart.aria', {
          title: chart.title,
          count: points.length,
        })}
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        preserveAspectRatio="xMidYMid meet"
      >
        {ticks.map((tick) => {
          const y = yFor(tick);
          return (
            <g key={`tick-${tick}`}>
              <line
                x1={margin.left}
                x2={width - margin.right}
                y1={y}
                y2={y}
                stroke="var(--border)"
                strokeWidth="1"
              />
              <text
                x={margin.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--muted)"
              >
                {shortValue(tick, chart.unit, locale)}
              </text>
            </g>
          );
        })}

        {chart.kind === 'bar'
          ? points.map((point, index) => {
              const center = margin.left + slotWidth * (index + 0.5);
              const valueHeight = Math.max(1, bottomY - yFor(point.value));
              const baselineHeight =
                point.baseline === null || point.baseline === undefined
                  ? 0
                  : Math.max(1, bottomY - yFor(point.baseline));
              if (hasBaseline) {
                const barWidth = Math.max(4, slotWidth * 0.3);
                return (
                  <g key={`${point.label}-${index}`}>
                    <rect
                      x={center - barWidth - 1}
                      y={yFor(point.value)}
                      width={barWidth}
                      height={valueHeight}
                      rx="2"
                      fill="var(--primary)"
                    />
                    {point.baseline !== null && point.baseline !== undefined ? (
                      <rect
                        x={center + 1}
                        y={yFor(point.baseline)}
                        width={barWidth}
                        height={baselineHeight}
                        rx="2"
                        fill="var(--muted)"
                        opacity="0.55"
                      />
                    ) : null}
                  </g>
                );
              }
              const barWidth = Math.max(4, Math.min(46, slotWidth * 0.62));
              return (
                <rect
                  key={`${point.label}-${index}`}
                  x={center - barWidth / 2}
                  y={yFor(point.value)}
                  width={barWidth}
                  height={valueHeight}
                  rx="2"
                  fill="var(--primary)"
                />
              );
            })
          : null}

        {chart.kind === 'line'
          ? (() => {
              const valuePoints = points
                .map(
                  (point, index) =>
                    `${xCenterFor(index)},${yFor(point.value)}`
                )
                .join(' ');
              const baselinePoints = hasBaseline
                ? points
                    .map((point, index) =>
                      point.baseline === null || point.baseline === undefined
                        ? null
                        : `${xCenterFor(index)},${yFor(point.baseline)}`
                    )
                    .filter(Boolean)
                    .join(' ')
                : '';
              return (
                <g>
                  {baselinePoints ? (
                    <polyline
                      points={baselinePoints}
                      fill="none"
                      stroke="var(--muted)"
                      strokeWidth="2"
                      strokeDasharray="5 5"
                      opacity="0.65"
                    />
                  ) : null}
                  <polyline
                    points={valuePoints}
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth="2.5"
                  />
                  {points.length <= 31
                    ? points.map((point, index) => (
                        <circle
                          key={`${point.label}-${index}`}
                          cx={xCenterFor(index)}
                          cy={yFor(point.value)}
                          r="2.6"
                          fill="var(--primary)"
                        />
                      ))
                    : null}
                </g>
              );
            })()
          : null}

        {points.map((point, index) => {
          if (!showLabel(index)) return null;
          const x =
            chart.kind === 'bar'
              ? margin.left + slotWidth * (index + 0.5)
              : xCenterFor(index);
          return (
            <text
              key={`label-${point.label}-${index}`}
              x={x}
              y={height - 16}
              textAnchor="middle"
              fontSize="10.5"
              fill="var(--muted)"
            >
              {point.label}
            </text>
          );
        })}
      </svg>
      <p className="mt-2 text-xs leading-5 text-[var(--muted)]">
        {t('insight.chart.caption')}
      </p>
    </figure>
  );
}

function entityPath(insight: Insight): string | null {
  if (insight.entityType === 'station') return appRoutes.stationDetail(insight.entityId);
  if (insight.entityType === 'district') {
    return appRoutes.districtDetail(insight.districtSlug ?? insight.entityId);
  }
  return null;
}

function InsightDetailPage() {
  const { insight, monthKey, relatedInsights, generatedAt } = Route.useLoaderData();
  const { locale } = useT();
  const t = createInsightTranslator(locale);
  const city = getCityName();
  const system = getSystemName();
  const params = Route.useParams();
  const localized = localizeInsight(insight, locale);
  const chart = localizeInsightChart(insight, locale);
  const windowLabel = localizeInsightWindowLabel(insight, locale);
  const canonicalPath = appRoutes.insight(params.year, params.month, params.slug);
  const detailUrl = localizedUrl(canonicalPath, locale);
  const periodLabel = formatInsightPeriodLocalized(insight, locale);
  const breadcrumbs = createRootBreadcrumbs(
    { label: t('insight.breadcrumb.index'), href: appRoutes.insights() },
    {
      label: `${localized.typeLabel}: ${insight.entityName}`,
      href: canonicalPath,
    }
  ).map((item, index) =>
    index === 0 ? { ...item, label: t('insight.breadcrumb.home') } : item
  );
  const chartStructuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs, locale),
      {
        '@type': 'Article',
        headline: localized.title,
        description: localized.summary,
        url: detailUrl,
        mainEntityOfPage: detailUrl,
        datePublished: insight.publishedAt,
        dateModified: insight.updatedAt,
        inLanguage: locale,
        articleSection: localized.typeLabel,
        author: { '@type': 'Organization', name: getBrandName() },
        publisher: { '@type': 'Organization', name: getBrandName() },
      },
    ],
  };
  const selfEntityPath = entityPath(insight);
  const eventLink = resolveInsightEventLink(insight);
  const entityLinks: Array<{
    href: string;
    label: string;
    entityType?: 'station' | 'district' | 'report';
  }> = [];
  if (selfEntityPath) {
    entityLinks.push({
      href: selfEntityPath,
      label:
        insight.entityType === 'station'
          ? t('insight.detail.stationPage', { name: insight.entityName })
          : t('insight.detail.districtPage', { name: insight.entityName }),
      entityType: insight.entityType === 'station' ? 'station' : 'district',
    });
  }
  if (eventLink) {
    entityLinks.push({
      href: eventLink.href,
      label: t('insight.detail.eventPage', { title: eventLink.title }),
    });
  }
  if (/^\d{4}-(0[1-9]|1[0-2])$/u.test(monthKey)) {
    entityLinks.push({
      href: appRoutes.reportMonth(monthKey),
      label: t('insight.detail.reportPage', { monthKey }),
      entityType: 'report',
    });
  }
  for (const related of insight.related) {
    let href: string | null = null;
    if (related.kind === 'station') href = appRoutes.stationDetail(related.id);
    else if (related.kind === 'district') href = appRoutes.districtDetail(related.id);
    else if (related.kind === 'report' && /^\d{4}-(0[1-9]|1[0-2])$/u.test(related.id)) {
      href = appRoutes.reportMonth(related.id);
    }
    if (href && !entityLinks.some((entry) => entry.href === href)) {
      entityLinks.push({
        href,
        label: localizeInsightRelatedLabel(related, locale),
        entityType: related.kind,
      });
    }
  }
  const shareTitle = localized.title;
  const shareText = `${localized.title}. ${formatInsightMetricValueLocalized(
    insight.value,
    insight.unit,
    locale
  )} · ${system} ${city}`;
  const insightDataState = resolveInsightDataState(insight);
  const incompleteCoverage = insightDataState !== 'ok';

  return (
    <PageShell>
      <PublicPageViewTracker
        pageType="insight_detail"
        template="insight_detail"
        pageSlug={insight.slug}
        entityId={insight.id}
      />
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: toJsonLdScript(chartStructuredData) }}
      />
      <div className="mx-auto w-full max-w-[1280px]">
        <SiteBreadcrumbs items={breadcrumbs} />
      </div>

      <header className="ui-page-hero">
        <div className="flex flex-wrap items-center gap-2">
          <span className="ui-chip">{localized.typeLabel}</span>
          <span className="ui-chip">
            {insight.entityType === 'network'
              ? t('insight.entity.network', { city })
              : insight.entityName}
          </span>
          <span className="ui-chip">{periodLabel}</span>
          <span className="ui-chip" data-state={insight.indexable ? 'success' : 'warning'}>
            {localized.coverageLabel}
          </span>
        </div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('insight.detail.eyebrow', { monthKey })}
        </p>
        <h1 className="text-2xl font-black leading-tight text-[var(--foreground)] sm:text-3xl md:text-4xl">
          {localized.title}
        </h1>
        <p className="text-sm leading-6 text-[var(--muted)] md:text-base">
          {localized.summary}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <ShareButton
            url={detailUrl}
            title={shareTitle}
            text={shareText}
            source="insight_detail"
            locale={locale}
            entityType={
              insight.entityType === 'station'
                ? 'station'
                : insight.entityType === 'district'
                  ? 'district'
                  : undefined
            }
          />
          <TrackedLink className="ui-inline-action" href={appRoutes.insights()}>
            {t('insight.detail.all')}
          </TrackedLink>
          <span className="text-xs text-[var(--muted)]">
            {t('insight.index.hero.updated', {
              date: formatInsightDateTimeLabel(
                insight.updatedAt || insight.generatedAt,
                locale
              ),
            })}
          </span>
        </div>
      </header>

      {incompleteCoverage ? (
        <DataStateNotice
          className="mb-4"
          locale={locale}
          state={insightDataState}
          subject={localized.title}
          title={t('insight.detail.provisional.title')}
          description={`${t('insight.detail.provisional.body')} ${formatCoverageSummaryLocalized(insight.coverage, locale)}`}
        />
      ) : null}

      <section
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        aria-label={t('insight.detail.data')}
      >
        <article className="ui-section-card">
          <p className="stat-label">{t('insight.detail.data')}</p>
          <p className="stat-value">
            {formatInsightMetricValueLocalized(
              insight.value,
              insight.unit,
              locale
            )}
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {t('insight.detail.unit', {
              unit: getInsightUnitLabel(locale, insight.unit),
            })}
          </p>
        </article>
        <article className="ui-section-card">
          <p className="stat-label">{t('insight.detail.variation')}</p>
          <p className="stat-value">
            {formatInsightVariationLocalized(
              {
                variation: insight.variation,
                variationKind: insight.variationKind,
                unit: insight.unit,
              },
              locale
            )}
          </p>
          <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
            {describeInsightVariationLocalized(
              {
                variation: insight.variation,
                variationKind: insight.variationKind,
                unit: insight.unit,
              },
              locale
            )}
          </p>
        </article>
        <article className="ui-section-card">
          <p className="stat-label">{t('insight.detail.reference')}</p>
          <p className="stat-value">
            {insight.baselineValue === null
              ? '—'
              : formatInsightMetricValueLocalized(
                  insight.baselineValue,
                  insight.unit,
                  locale
                )}
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {insight.variationKind === 'ratio'
              ? t('insight.detail.relativeChange')
              : insight.variationKind === 'percentage_points'
                ? t('insight.detail.percentagePoints')
                : t('insight.detail.absoluteDifference')}
          </p>
        </article>
        <article className="ui-section-card">
          <p className="stat-label">{t('insight.detail.period')}</p>
          <p className="text-base font-black text-[var(--foreground)]">{periodLabel}</p>
          <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
            {formatCoverageSummaryLocalized(insight.coverage, locale)}
          </p>
        </article>
      </section>

      {chart ? <InsightChartView chart={chart} locale={locale} /> : null}

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('insight.detail.interpretation')}
          </h2>
          <div className="mt-3 space-y-3 text-sm leading-6 text-[var(--muted)]">
            <p>{localized.interpretation}</p>
            {windowLabel ? (
              <p className="ui-surface-block text-xs leading-5">{windowLabel}</p>
            ) : null}
            <p>{localized.summary}</p>
          </div>
        </article>
        <article className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('insight.detail.methodology')}
          </h2>
          <div className="mt-3 space-y-3 text-sm leading-6 text-[var(--muted)]">
            <p>{formatCoverageSummaryLocalized(insight.coverage, locale)}</p>
            <p>{localized.methodology}</p>
            <dl className="grid gap-2 sm:grid-cols-2">
              <div className="ui-surface-block">
                <dt className="stat-label">{t('insight.detail.periodStart')}</dt>
                <dd className="text-sm font-semibold text-[var(--foreground)]">
                  {formatInsightDayLocalized(insight.periodStart.slice(0, 10), locale)}
                </dd>
              </div>
              <div className="ui-surface-block">
                <dt className="stat-label">{t('insight.detail.periodEnd')}</dt>
                <dd className="text-sm font-semibold text-[var(--foreground)]">
                  {formatInsightDayLocalized(insight.periodEnd.slice(0, 10), locale)}
                </dd>
              </div>
              {insight.comparisonStart && insight.comparisonEnd ? (
                <div className="ui-surface-block sm:col-span-2">
                  <dt className="stat-label">{t('insight.detail.comparisonPeriod')}</dt>
                  <dd className="text-sm font-semibold text-[var(--foreground)]">
                    {t('insight.detail.dateRange', {
                      start: formatInsightDayLocalized(
                        insight.comparisonStart.slice(0, 10),
                        locale
                      ),
                      end: formatInsightDayLocalized(
                        insight.comparisonEnd.slice(0, 10),
                        locale
                      ),
                    })}
                  </dd>
                </div>
              ) : null}
            </dl>
            <p className="text-xs leading-5 text-[var(--muted)]">
              {t('insight.detail.versions', {
                methodology: insight.methodologyVersion,
                data: insight.dataVersion,
              })}
            </p>
          </div>
        </article>
      </section>

      {entityLinks.length > 0 ? (
        <section className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('insight.detail.relatedEntities')}
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {entityLinks.map((entry) => (
              <TrackedLink
                key={entry.href}
                className="ui-inline-action"
                href={entry.href}
                {...(entry.entityType
                  ? {
                      entitySelectEvent: {
                        source: 'insight_detail',
                        entityType: entry.entityType,
                        module: 'insight_related',
                      },
                    }
                  : {})}
              >
                {entry.label}
              </TrackedLink>
            ))}
          </div>
        </section>
      ) : null}

      {relatedInsights.length > 0 ? (
        <section className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('insight.detail.relatedInsights')}
          </h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {relatedInsights.map((related) => (
              <TrackedLink
                key={related.id}
                className="ui-surface-block ui-surface-block-interactive block"
                href={appRoutes.insight(
                  monthKey.slice(0, 4),
                  monthKey.slice(5, 7),
                  related.slug
                )}
                ctaEvent={{
                  source: 'insight_detail_related',
                  ctaId: 'open_related_insight',
                  destination: related.type,
                  sourceRole: 'detail',
                  destinationRole: 'detail',
                  transitionKind: 'within_public',
                }}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                  {getInsightTypeLabel(locale, related.type)}
                </p>
                <p className="mt-1 text-sm font-semibold text-[var(--foreground)]">
                  {localizeInsight(related, locale).title}
                </p>
              </TrackedLink>
            ))}
          </div>
        </section>
      ) : null}

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">
          {t('insight.detail.networkContext.title')}
        </h2>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          {t('insight.detail.networkContext.body', { monthKey, system, city })}
        </p>
        <p className="mt-2 text-xs leading-5 text-[var(--muted)]">
          {t('insight.detail.networkContext.generated', {
            date: formatInsightDateTimeLabel(generatedAt, locale),
          })}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink className="ui-primary-button" href={appRoutes.reportMonth(monthKey)}>
            {t('insight.detail.openReport', { monthKey })}
          </TrackedLink>
          <TrackedLink className="ui-inline-action" href={appRoutes.insights()}>
            {t('insight.action.viewAll')}
          </TrackedLink>
          <TrackedLink className="ui-inline-action" href={appRoutes.statsHub()}>
            {t('insight.action.exploreStats')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}
