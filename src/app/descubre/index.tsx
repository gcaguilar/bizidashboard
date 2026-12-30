import { createFileRoute } from '@tanstack/react-router';
import { PageShell } from '@/components/layout/page-shell';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import {
  getInsightTypeDescription,
  getInsightTypeLabel,
  localizeInsight,
} from '@/lib/i18n/insights';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { localizedUrl } from '@/lib/i18n/seo';
import { useT } from '@/lib/i18n/use-locale';
import {
  createInsightTranslator,
  formatCoverageSummaryLocalized,
  formatInsightDateTimeLabel,
  formatInsightMetricValueLocalized,
  formatInsightPeriodLocalized,
  formatInsightVariationLocalized,
} from '@/lib/insights/ui-copy';
import {
  INSIGHT_TYPES,
  isInsightType,
  type Insight,
  type InsightType,
} from '@/lib/insights/types';
import { appRoutes } from '@/lib/routes';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import { buildSeoHead } from '@/lib/seo-head';
import {
  getBrandName,
  getCityName,
  getDefaultSocialImagePath,
  getSystemName,
} from '@/lib/site';
import { buildItemListStructuredData, toJsonLdScript } from '@/lib/structured-data';
import { getInsightsIndexData } from '@/server-functions/insights';
import { resolveInsightDataState } from '@/app/descubre/insight-data-state';

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/descubre/')({
  validateSearch: (search: Record<string, unknown>): { tipo?: InsightType } => ({
    tipo: isInsightType(search.tipo) ? search.tipo : undefined,
  }),
  loaderDeps: ({ search }) => ({ type: search.tipo ?? null }),
  loader: ({
    deps,
    context,
  }: {
    deps: { type: InsightType | null };
    context?: { locale?: Locale };
  }) =>
    getInsightsIndexData({
      data: {
        type: deps.type ?? undefined,
        locale: context?.locale ?? DEFAULT_LOCALE,
      },
    }),
  head: ({ loaderData, match }) => {
    const locale = resolveRouteLocale(match);
    const t = createInsightTranslator(locale);
    const city = getCityName();
    const system = getSystemName();
    const brand = getBrandName();
    const filtered = Boolean(loaderData?.selectedType);
    const degraded = Boolean(loaderData?.degraded);
    const hasIndexableInsights = Boolean(loaderData?.featured?.indexable);
    const baseTitle = t('insight.meta.seo.index.baseTitle', {
      system,
      city,
      brand,
    });
    const selectedType = loaderData?.selectedType;
    const title = selectedType
      ? t('insight.meta.seo.index.filterTitle', {
          type: getInsightTypeLabel(locale, selectedType),
          system,
          city,
          brand,
        })
      : baseTitle;
    const description = selectedType
      ? t('insight.meta.seo.index.filterDescription', {
          description: getInsightTypeDescription(locale, selectedType),
          system,
          city,
        })
      : t('insight.meta.seo.index.description', { system, city });
    return buildSeoHead({
      title,
      description,
      path: appRoutes.insights(),
      locale,
      robots:
        filtered || degraded || !hasIndexableInsights
          ? 'noindex, follow'
          : undefined,
      socialImagePath: getDefaultSocialImagePath(),
    });
  },
  errorComponent: InsightsIndexErrorPage,
  component: InsightsIndexPage,
});

function InsightsIndexErrorPage({ error }: { error: unknown }) {
  const { locale } = useT();
  const t = createInsightTranslator(locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.insights.index" />
      <section className="ui-page-hero">
        <h1 className="text-3xl font-black text-[var(--foreground)]">
          {t('insight.index.error.title')}
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)]">
          {t('insight.index.error.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink className="ui-primary-button" href={appRoutes.reports()}>
            {t('insight.action.viewReports')}
          </TrackedLink>
          <TrackedLink className="ui-inline-action" href={appRoutes.status()}>
            {t('insight.action.viewStatus')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

function insightHref(insight: Insight, monthKey: string): string {
  const [year = '', month = ''] = monthKey.split('-');
  return appRoutes.insight(year, month, insight.slug);
}

function entityLabel(insight: Insight, city: string, locale: Locale): string {
  if (insight.entityType === 'network') {
    return createInsightTranslator(locale)('insight.entity.network', { city });
  }
  return insight.entityName;
}

function InsightCard({
  insight,
  monthKey,
  city,
  locale,
}: {
  insight: Insight;
  monthKey: string;
  city: string;
  locale: Locale;
}) {
  const t = createInsightTranslator(locale);
  const copy = localizeInsight(insight, locale);
  const dataState = resolveInsightDataState(insight);
  return (
    <article className="ui-section-card flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="ui-chip">{copy.typeLabel}</span>
        <span className="ui-chip">{entityLabel(insight, city, locale)}</span>
        {!insight.coverage.isComplete ? (
          <span className="ui-chip" data-state="warning">
            {copy.coverageLabel}
          </span>
        ) : null}
      </div>
      {dataState !== 'ok' ? (
        <DataStateNotice
          compact
          locale={locale}
          state={dataState}
          subject={copy.title}
        />
      ) : null}
      <h3 className="text-lg font-black leading-tight text-[var(--foreground)]">
        {copy.title}
      </h3>
      <p className="text-sm leading-6 text-[var(--muted)]">{copy.summary}</p>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div className="ui-surface-block">
          <dt className="stat-label">{t('insight.card.data')}</dt>
          <dd className="stat-value">
            {formatInsightMetricValueLocalized(insight.value, insight.unit, locale)}
          </dd>
        </div>
        <div className="ui-surface-block">
          <dt className="stat-label">{t('insight.card.variation')}</dt>
          <dd className="text-sm font-semibold text-[var(--foreground)]">
            {formatInsightVariationLocalized(
              {
                variation: insight.variation,
                variationKind: insight.variationKind,
                unit: insight.unit,
              },
              locale
            )}
          </dd>
        </div>
      </dl>
      <p className="text-xs leading-5 text-[var(--muted)]">
        {t('insight.card.periodPrefix')}{' '}
        {formatInsightPeriodLocalized(insight, locale)} · {copy.coverageLabel} ·{' '}
        {formatCoverageSummaryLocalized(insight.coverage, locale)}
      </p>
      <div className="mt-auto">
        <TrackedLink
          className="ui-inline-action"
          href={insightHref(insight, monthKey)}
          ctaEvent={{
            source: 'insights_index',
            ctaId: 'open_insight',
            destination: insight.type,
            sourceRole: 'hub',
            destinationRole: 'detail',
            transitionKind: 'within_public',
          }}
        >
          {t('insight.card.open')}
        </TrackedLink>
      </div>
    </article>
  );
}

function FeaturedInsight({
  insight,
  monthKey,
  city,
  locale,
}: {
  insight: Insight;
  monthKey: string;
  city: string;
  locale: Locale;
}) {
  const t = createInsightTranslator(locale);
  const copy = localizeInsight(insight, locale);
  const dataState = resolveInsightDataState(insight);
  return (
    <section className="ui-section-card" aria-labelledby="insight-featured-heading">
      <div className="flex flex-wrap items-center gap-2">
        <span className="ui-chip">{t('insight.card.featuredBadge')}</span>
        <span className="ui-chip">{copy.typeLabel}</span>
        <span className="ui-chip">{entityLabel(insight, city, locale)}</span>
      </div>
      {dataState !== 'ok' ? (
        <DataStateNotice
          className="mt-3"
          compact
          locale={locale}
          state={dataState}
          subject={copy.title}
        />
      ) : null}
      <h2
        id="insight-featured-heading"
        className="mt-3 text-2xl font-black leading-tight text-[var(--foreground)] md:text-3xl"
      >
        {copy.title}
      </h2>
      <p className="mt-3 text-sm leading-6 text-[var(--muted)] md:text-base">
        {copy.summary}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="ui-surface-block">
          <p className="stat-label">{t('insight.card.featuredData')}</p>
          <p className="stat-value">
            {formatInsightMetricValueLocalized(insight.value, insight.unit, locale)}
          </p>
        </div>
        <div className="ui-surface-block">
          <p className="stat-label">{t('insight.card.variation')}</p>
          <p className="text-base font-semibold text-[var(--foreground)]">
            {formatInsightVariationLocalized(
              {
                variation: insight.variation,
                variationKind: insight.variationKind,
                unit: insight.unit,
              },
              locale
            )}
          </p>
        </div>
        <div className="ui-surface-block">
          <p className="stat-label">{t('insight.card.period')}</p>
          <p className="text-base font-semibold text-[var(--foreground)]">
            {formatInsightPeriodLocalized(insight, locale)}
          </p>
        </div>
      </div>
      <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
        {formatCoverageSummaryLocalized(insight.coverage, locale)}
      </p>
      <div className="mt-4">
        <TrackedLink
          className="ui-primary-button"
          href={insightHref(insight, monthKey)}
          ctaEvent={{
            source: 'insights_index_featured',
            ctaId: 'open_featured_insight',
            destination: insight.type,
            sourceRole: 'hub',
            destinationRole: 'detail',
            transitionKind: 'within_public',
          }}
        >
          {t('insight.card.openFeatured')}
        </TrackedLink>
      </div>
    </section>
  );
}

function InsightsIndexPage() {
  const data = Route.useLoaderData();
  const { locale } = useT();
  const t = createInsightTranslator(locale);
  const city = getCityName();
  const system = getSystemName();
  const {
    insights,
    featured,
    facets,
    selectedType,
    monthKey,
    generatedAt,
    degraded,
    hasAnyInsights,
  } = data;
  const catalog = data.catalog;
  const breadcrumbs = createRootBreadcrumbs({
    label: t('insight.breadcrumb.index'),
    href: appRoutes.insights(),
  }).map((item, index) =>
    index === 0 ? { ...item, label: t('insight.breadcrumb.home') } : item
  );
  const groupedTypes = selectedType
    ? [selectedType]
    : INSIGHT_TYPES.filter((type) =>
        insights.some((insight) => insight.type === type)
      );
  const itemListEntries = insights.map((insight) => ({
    name: localizeInsight(insight, locale).title,
    url: localizedUrl(insightHref(insight, monthKey), locale),
  }));
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs, locale),
      {
        '@type': 'CollectionPage',
        name: t('insight.index.ld.name', { system, city }),
        description: t('insight.index.ld.description', { system, city }),
        url: localizedUrl(appRoutes.insights(), locale),
        inLanguage: locale,
      },
      ...(itemListEntries.length > 0
        ? [
            buildItemListStructuredData(
              t('insight.index.ld.name', { system, city }),
              itemListEntries
            ),
          ]
        : []),
    ],
  };
  const availableFacets = facets.filter((facet) => facet.count > 0);

  return (
    <PageShell>
      <PublicPageViewTracker
        pageType="insight_index"
        template="insights_index"
        pageSlug="descubre"
      />
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }}
      />
      <div className="mx-auto w-full max-w-[1280px]">
        <SiteBreadcrumbs items={breadcrumbs} />
      </div>

      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('insight.index.hero.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          {t('insight.index.hero.title', { system, city })}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)] md:text-base">
          {t('insight.index.hero.intro')}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="ui-chip">
            {t('insight.index.hero.period', { monthKey })}
          </span>
          <span className="text-xs text-[var(--muted)]">
            {t('insight.index.hero.updated', {
              date: formatInsightDateTimeLabel(generatedAt, locale),
            })}
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink className="ui-inline-action" href={appRoutes.reports()}>
            {t('insight.action.viewReports')}
          </TrackedLink>
          <TrackedLink className="ui-inline-action" href={appRoutes.methodology()}>
            {t('insight.action.methodology')}
          </TrackedLink>
          <TrackedLink className="ui-inline-action" href={appRoutes.status()}>
            {t('insight.action.viewStatus')}
          </TrackedLink>
        </div>
      </header>

      {degraded ? (
        <section className="ui-section-card" role="status">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('insight.index.degraded.title')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
            {t('insight.index.degraded.body')}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <TrackedLink className="ui-inline-action" href={appRoutes.status()}>
              {t('insight.action.viewStatus')}
            </TrackedLink>
            <TrackedLink className="ui-inline-action" href={appRoutes.reports()}>
              {t('insight.index.degraded.reports')}
            </TrackedLink>
          </div>
        </section>
      ) : !hasAnyInsights ? (
        <section className="ui-section-card" role="status">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('insight.index.empty.title')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
            {t('insight.index.empty.body', { monthKey })}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <TrackedLink className="ui-inline-action" href={appRoutes.reports()}>
              {t('insight.action.consultReports')}
            </TrackedLink>
            <TrackedLink className="ui-inline-action" href={appRoutes.statsEstaciones()}>
              {t('insight.action.viewStations')}
            </TrackedLink>
          </div>
        </section>
      ) : (
        <>
          {featured ? (
            <FeaturedInsight
              insight={featured}
              monthKey={monthKey}
              city={city}
              locale={locale}
            />
          ) : null}

          {availableFacets.length > 0 ? (
            <nav
              className="ui-section-card"
              aria-label={t('insight.index.filters.aria')}
            >
              <h2 className="text-lg font-black text-[var(--foreground)]">
                {t('insight.index.filters.title')}
              </h2>
              <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                {t('insight.index.filters.body')}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <TrackedLink
                  className={`ui-chip ${selectedType ? '' : 'ring-2 ring-[var(--primary)]'}`}
                  href={appRoutes.insights()}
                  aria-current={selectedType ? undefined : 'page'}
                  ctaEvent={{
                    source: 'insights_index_filters',
                    ctaId: 'filter_all_types',
                    destination: 'all',
                    sourceRole: 'hub',
                    destinationRole: 'hub',
                    transitionKind: 'within_public',
                  }}
                >
                  {t('insight.index.filters.all', { total: catalog.stats.total })}
                </TrackedLink>
                {availableFacets.map((facet) => (
                  <TrackedLink
                    key={facet.type}
                    className={`ui-chip ${
                      selectedType === facet.type ? 'ring-2 ring-[var(--primary)]' : ''
                    }`}
                    href={appRoutes.insights({ type: facet.type })}
                    aria-current={selectedType === facet.type ? 'page' : undefined}
                    title={getInsightTypeDescription(locale, facet.type)}
                    ctaEvent={{
                      source: 'insights_index_filters',
                      ctaId: 'filter_type',
                      destination: facet.type,
                      sourceRole: 'hub',
                      destinationRole: 'hub',
                      transitionKind: 'within_public',
                    }}
                  >
                    {getInsightTypeLabel(locale, facet.type)} ({facet.count})
                  </TrackedLink>
                ))}
              </div>
            </nav>
          ) : null}

          {insights.length === 0 ? (
            <section className="ui-section-card" role="status">
              <h2 className="text-xl font-black text-[var(--foreground)]">
                {t('insight.index.filteredEmpty.title', { monthKey })}
              </h2>
              <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                {t('insight.index.filteredEmpty.body')}
              </p>
              <div className="mt-4">
                <TrackedLink className="ui-inline-action" href={appRoutes.insights()}>
                  {t('insight.action.viewAll')}
                </TrackedLink>
              </div>
            </section>
          ) : (
            <div className="flex flex-col gap-6">
              {groupedTypes.map((type) => {
                const items = insights.filter((insight) => insight.type === type);
                if (items.length === 0) return null;
                return (
                  <section key={type} aria-labelledby={`insight-group-${type}`}>
                    <div className="mb-3">
                      <h2
                        id={`insight-group-${type}`}
                        className="text-xl font-black text-[var(--foreground)]"
                      >
                        {getInsightTypeLabel(locale, type)}
                      </h2>
                      <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                        {getInsightTypeDescription(locale, type)}
                      </p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {items.map((insight) => (
                        <InsightCard
                          key={insight.id}
                          insight={insight}
                          monthKey={monthKey}
                          city={city}
                          locale={locale}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">
          {t('insight.index.guide.title')}
        </h2>
        <div className="mt-3 space-y-3 text-sm leading-6 text-[var(--muted)]">
          <p>{t('insight.index.guide.p1')}</p>
          <p>{t('insight.index.guide.p2')}</p>
          <p>{t('insight.index.guide.p3')}</p>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink className="ui-inline-action" href={appRoutes.reports()}>
            {t('insight.action.viewReports')}
          </TrackedLink>
          <TrackedLink className="ui-inline-action" href={appRoutes.statsHub()}>
            {t('insight.action.exploreStats')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}
