import type { ReactNode } from 'react';
import { PageShell } from '@/components/layout/page-shell';
import {
  InteriorHeader,
  RelatedContent,
} from '@/components/layout/interior';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { TrackedLink } from '@/app/_components/TrackedLink';
import {
  getInsightTypeDescription,
  getInsightTypeLabel,
  localizeInsight,
} from '@/lib/i18n/insights';
import type { Locale } from '@/lib/i18n/locales';
import { localizedUrl } from '@/lib/i18n/seo';
import { useT } from '@/lib/i18n/use-locale';
import { formatMonthLabel } from '@/lib/months';
import {
  createInsightTranslator,
  formatInsightDateTimeLabel,
  formatInsightMetricValueLocalized,
  formatInsightPeriodLocalized,
  formatInsightVariationLocalized,
  localizeInsightChart,
} from '@/lib/insights/ui-copy';
import type { Insight } from '@/lib/insights/types';
import { appRoutes } from '@/lib/routes';
import { buildItemListStructuredData, toJsonLdScript } from '@/lib/structured-data';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import { getCityName, getSystemName } from '@/lib/site';
import type { InsightsIndexData } from '@/server-functions/insights';
import {
  buildInsightsIndexHref,
  countInsightsByCategory,
  excludeFeaturedInsight,
  filterInsightList,
  getInsightCategory,
  getInsightPeriodMonths,
  INSIGHT_CATEGORIES,
  insightPeriodMonth,
  orderDiverseInsightList,
  selectFeaturedInsight,
  type InsightCategory,
} from './insight-filters';
import { InsightChartPreview } from './insight-chart';
import { formatInsightCoverageCitizen } from './insight-format';
import { resolveInsightDataState } from './insight-data-state';

export type InsightsIndexViewData = InsightsIndexData & {
  selectedCategory?: InsightCategory | null;
  selectedPeriod?: string | null;
};

function insightHref(insight: Insight, monthKey: string): string {
  const fallback = insightPeriodMonth(insight) ?? monthKey;
  const [year = '', month = ''] = fallback.split('-');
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
  const chart = localizeInsightChart(insight, locale);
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
        {formatInsightCoverageCitizen(insight.coverage, locale)}
      </p>
      {chart ? <InsightChartPreview chart={chart} locale={locale} /> : null}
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
  const chart = localizeInsightChart(insight, locale);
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
      <div
        className={
          chart
            ? 'mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:items-start'
            : undefined
        }
      >
        <div>
          <h2
            id="insight-featured-heading"
            className="text-2xl font-black leading-tight text-[var(--foreground)] md:text-3xl"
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
            {formatInsightCoverageCitizen(insight.coverage, locale)}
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
        </div>
        {chart ? (
          <div className="min-w-0">
            <InsightChartPreview chart={chart} locale={locale} />
          </div>
        ) : null}
      </div>
    </section>
  );
}

function FilterGroup({
  ariaLabel,
  title,
  body,
  children,
}: {
  ariaLabel: string;
  title: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <nav className="ui-section-card" aria-label={ariaLabel}>
      <h2 className="text-lg font-black text-[var(--foreground)]">{title}</h2>
      <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{body}</p>
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </nav>
  );
}

export function InsightsIndexView({ data }: { data: InsightsIndexViewData }) {
  const { locale } = useT();
  const t = createInsightTranslator(locale);
  const city = getCityName();
  const system = getSystemName();
  const insights = data.insights ?? [];
  const catalog = data.catalog;
  const facets = data.facets ?? [];
  const selectedType = data.selectedType ?? null;
  const selectedCategory = data.selectedCategory ?? null;
  const selectedPeriod = data.selectedPeriod ?? null;
  const monthKey = data.monthKey ?? catalog?.targetMonthKey ?? '';
  const generatedAt = data.generatedAt ?? catalog?.generatedAt ?? '';
  const degraded = Boolean(data.degraded);
  const hasAnyInsights = Boolean(data.hasAnyInsights);
  const fullCatalogInsights = catalog?.insights ?? insights;

  const breadcrumbs = createRootBreadcrumbs({
    label: t('insight.breadcrumb.index'),
    href: appRoutes.insights(),
  }).map((item, index) =>
    index === 0 ? { ...item, label: t('insight.breadcrumb.home') } : item
  );

  const visibleInsights = filterInsightList(insights, {
    type: selectedType,
    category: selectedCategory,
    period: selectedPeriod,
  });
  const featured = hasAnyInsights
    ? selectFeaturedInsight(visibleInsights, data.featured)
    : null;
  const listInsights = orderDiverseInsightList(
    excludeFeaturedInsight(visibleInsights, featured)
  );

  const itemListEntries = visibleInsights.map((insight) => ({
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
  const categoryCounts = countInsightsByCategory(fullCatalogInsights);
  const availableCategories = INSIGHT_CATEGORIES.filter(
    (category) => categoryCounts[category] > 0
  );
  const periods = getInsightPeriodMonths(fullCatalogInsights);
  const periodCounts = new Map<string, number>();
  for (const insight of fullCatalogInsights) {
    const month = insightPeriodMonth(insight);
    if (!month) continue;
    periodCounts.set(month, (periodCounts.get(month) ?? 0) + 1);
  }

  const relatedLinks = [
    {
      href: appRoutes.statsHub(),
      label: t('insight.index.related.stats'),
      description: t('insight.index.related.statsDescription'),
    },
    {
      href: appRoutes.methodology(),
      label: t('insight.index.related.methodology'),
      description: t('insight.index.related.methodologyDescription'),
    },
    {
      href: appRoutes.reports(),
      label: t('insight.index.related.reports'),
      description: t('insight.index.related.reportsDescription'),
    },
    {
      href: appRoutes.status(),
      label: t('insight.index.related.status'),
      description: t('insight.index.related.statusDescription'),
    },
  ];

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

      <InteriorHeader
        breadcrumbs={breadcrumbs.map((item) => ({
          label: item.label,
          href: item.href ?? undefined,
        }))}
        title={t('insight.index.hero.title', { system, city })}
        description={
          <>
            <p>{t('insight.index.hero.eyebrow')}</p>
            <p className="mt-2">{t('insight.index.hero.intro')}</p>
          </>
        }
        meta={
          <>
            <span className="ui-chip">
              {t('insight.index.hero.period', { monthKey })}
            </span>
            <span>{t('insight.index.hero.updated', {
              date: formatInsightDateTimeLabel(generatedAt, locale),
            })}</span>
          </>
        }
        actions={
          <>
            <TrackedLink className="ui-inline-action" href={appRoutes.reports()}>
              {t('insight.action.viewReports')}
            </TrackedLink>
            <TrackedLink className="ui-inline-action" href={appRoutes.methodology()}>
              {t('insight.action.methodology')}
            </TrackedLink>
            <TrackedLink className="ui-inline-action" href={appRoutes.status()}>
              {t('insight.action.viewStatus')}
            </TrackedLink>
          </>
        }
      />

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
            <FilterGroup
              ariaLabel={t('insight.index.filters.aria')}
              title={t('insight.index.filters.title')}
              body={t('insight.index.filters.body')}
            >
              <TrackedLink
                className={`ui-chip ${selectedType ? '' : 'ring-2 ring-[var(--primary)]'}`}
                href={buildInsightsIndexHref({
                  category: selectedCategory,
                  period: selectedPeriod,
                })}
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
                {t('insight.index.filters.all', { total: catalog?.stats.total ?? insights.length })}
              </TrackedLink>
              {availableFacets.map((facet) => (
                <TrackedLink
                  key={facet.type}
                  className={`ui-chip ${
                    selectedType === facet.type ? 'ring-2 ring-[var(--primary)]' : ''
                  }`}
                  href={buildInsightsIndexHref({
                    type: facet.type,
                    category: selectedCategory,
                    period: selectedPeriod,
                  })}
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
            </FilterGroup>
          ) : null}

          {availableCategories.length > 0 ? (
            <FilterGroup
              ariaLabel={t('insight.index.categories.aria')}
              title={t('insight.index.categories.title')}
              body={t('insight.index.categories.body')}
            >
              <TrackedLink
                className={`ui-chip ${
                  selectedCategory ? '' : 'ring-2 ring-[var(--primary)]'
                }`}
                href={buildInsightsIndexHref({
                  type: selectedType,
                  period: selectedPeriod,
                })}
                aria-current={selectedCategory ? undefined : 'page'}
                ctaEvent={{
                  source: 'insights_index_categories',
                  ctaId: 'filter_all_categories',
                  destination: 'all',
                  sourceRole: 'hub',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
              >
                {t('insight.index.categories.all', { total: fullCatalogInsights.length })}
              </TrackedLink>
              {availableCategories.map((category) => (
                <TrackedLink
                  key={category}
                  className={`ui-chip ${
                    selectedCategory === category ? 'ring-2 ring-[var(--primary)]' : ''
                  }`}
                  href={buildInsightsIndexHref({
                    type: selectedType,
                    category,
                    period: selectedPeriod,
                  })}
                  aria-current={selectedCategory === category ? 'page' : undefined}
                  title={t(`insight.category.${category}.description`)}
                  ctaEvent={{
                    source: 'insights_index_categories',
                    ctaId: 'filter_category',
                    destination: `category_${getInsightCategory(
                      category === 'estaciones'
                        ? 'station_improvement'
                        : category === 'barrios'
                          ? 'district_improvement'
                          : category === 'calendario'
                            ? 'event_impact'
                            : 'activity_record'
                    )}`,
                    sourceRole: 'hub',
                    destinationRole: 'hub',
                    transitionKind: 'within_public',
                  }}
                >
                  {t(`insight.category.${category}`)} ({categoryCounts[category]})
                </TrackedLink>
              ))}
            </FilterGroup>
          ) : null}

          {periods.length > 0 ? (
            <FilterGroup
              ariaLabel={t('insight.index.periods.aria')}
              title={t('insight.index.periods.title')}
              body={t('insight.index.periods.body')}
            >
              <TrackedLink
                className={`ui-chip ${
                  selectedPeriod ? '' : 'ring-2 ring-[var(--primary)]'
                }`}
                href={buildInsightsIndexHref({
                  type: selectedType,
                  category: selectedCategory,
                })}
                aria-current={selectedPeriod ? undefined : 'page'}
                ctaEvent={{
                  source: 'insights_index_periods',
                  ctaId: 'filter_all_periods',
                  destination: 'all',
                  sourceRole: 'hub',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
              >
                {t('insight.index.periods.all')}
              </TrackedLink>
              {periods.map((period) => (
                <TrackedLink
                  key={period}
                  className={`ui-chip ${
                    selectedPeriod === period ? 'ring-2 ring-[var(--primary)]' : ''
                  }`}
                  href={buildInsightsIndexHref({
                    type: selectedType,
                    category: selectedCategory,
                    period,
                  })}
                  aria-current={selectedPeriod === period ? 'page' : undefined}
                  ctaEvent={{
                    source: 'insights_index_periods',
                    ctaId: 'filter_period',
                    destination: 'period_filter',
                    sourceRole: 'hub',
                    destinationRole: 'hub',
                    transitionKind: 'within_public',
                  }}
                >
                  {formatMonthLabel(period, locale)} ({periodCounts.get(period) ?? 0})
                </TrackedLink>
              ))}
            </FilterGroup>
          ) : null}

          {visibleInsights.length === 0 ? (
            <section className="ui-section-card" role="status">
              <h2 className="text-xl font-black text-[var(--foreground)]">
                {t('insight.index.filteredEmpty.title', { monthKey })}
              </h2>
              <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                {t('insight.index.filteredEmpty.body')}
              </p>
              <div className="mt-4">
                <TrackedLink
                  className="ui-inline-action"
                  href={buildInsightsIndexHref()}
                >
                  {t('insight.action.viewAll')}
                </TrackedLink>
              </div>
            </section>
          ) : listInsights.length > 0 ? (
            <section aria-labelledby="insight-list-heading">
              <div className="mb-3">
                <h2
                  id="insight-list-heading"
                  className="text-xl font-black text-[var(--foreground)]"
                >
                  {t('insight.index.list.title')}
                </h2>
                <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                  {t('insight.index.list.body', { total: listInsights.length })}
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {listInsights.map((insight) => (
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
          ) : null}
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

      <RelatedContent
        title={t('insight.index.related.title')}
        links={relatedLinks}
      />
    </PageShell>
  );
}
