import type { ReactNode } from 'react';
import { PageShell } from '@/components/layout/page-shell';
import {
  InteriorHeader,
  RelatedContent,
  type RelatedContentLink,
} from '@/components/layout/interior';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { ShareButton } from '@/app/_components/ShareButton';
import { TrackedLink } from '@/app/_components/TrackedLink';
import {
  buildBreadcrumbStructuredData,
  createRootBreadcrumbs,
} from '@/lib/breadcrumbs';
import { getInsightTypeLabel, localizeInsight } from '@/lib/i18n/insights';
import { localizedUrl } from '@/lib/i18n/seo';
import { useT } from '@/lib/i18n/use-locale';
import { isValidMonthKey } from '@/lib/months';
import {
  createInsightTranslator,
  describeInsightVariationLocalized,
  formatInsightDateTimeLabel,
  formatInsightMetricValueLocalized,
  formatInsightPeriodLocalized,
  formatInsightVariationLocalized,
  getInsightUnitLabel,
  localizeInsightChart,
  localizeInsightRelatedLabel,
  localizeInsightWindowLabel,
} from '@/lib/insights/ui-copy';
import { resolveInsightEventLink } from '@/lib/insights/event-links';
import type { Insight } from '@/lib/insights/types';
import { appRoutes } from '@/lib/routes';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import { getHttpErrorStatus } from '@/lib/http-error';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { toJsonLdScript } from '@/lib/structured-data';
import type { InsightDetailData } from '@/server-functions/insights';
import { insightPeriodMonth } from './insight-filters';
import { InsightChartView, sanitizeInsightChart } from './insight-chart';
import { formatInsightCoverageCitizen } from './insight-format';
import { resolveInsightDataState } from './insight-data-state';

export type InsightDetailViewData = InsightDetailData;

function countInclusiveDays(
  startIso: string | null | undefined,
  endIso: string | null | undefined
): number | null {
  if (!startIso || !endIso) return null;
  const start = Date.parse(`${startIso.slice(0, 10)}T00:00:00.000Z`);
  const end = Date.parse(`${endIso.slice(0, 10)}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return null;
  }
  return Math.round((end - start) / 86_400_000) + 1;
}

function entityPath(insight: Insight): string | null {
  if (insight.entityType === 'station' && insight.entityId.trim()) {
    return appRoutes.stationDetail(insight.entityId);
  }
  if (insight.entityType === 'district') {
    const slug = (insight.districtSlug ?? insight.entityId).trim();
    return slug ? appRoutes.districtDetail(slug) : null;
  }
  return null;
}

function insightDetailHref(
  insight: Insight,
  fallbackMonthKey: string
): string {
  const monthKey = insightPeriodMonth(insight) ?? fallbackMonthKey;
  const [year = '', month = ''] = monthKey.split('-');
  return appRoutes.insight(year, month, insight.slug);
}

function FactCard({
  label,
  children,
  footer,
}: {
  label: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <article className="ui-section-card">
      <p className="stat-label">{label}</p>
      {children}
      {footer ? (
        <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{footer}</p>
      ) : null}
    </article>
  );
}

export function InsightDetailView({ data }: { data: InsightDetailViewData }) {
  const { insight, monthKey, relatedInsights, generatedAt } = data;
  const { locale } = useT();
  const t = createInsightTranslator(locale);
  const city = getCityName();
  const system = getSystemName();
  const localized = localizeInsight(insight, locale);
  const chart = localizeInsightChart(insight, locale);
  const safeChart = sanitizeInsightChart(chart);
  const windowLabel = localizeInsightWindowLabel(insight, locale);
  const canonicalPath = appRoutes.insight(
    insightPeriodMonth(insight)?.slice(0, 4) ?? monthKey.slice(0, 4),
    insightPeriodMonth(insight)?.slice(5, 7) ?? monthKey.slice(5, 7),
    insight.slug
  );
  const detailUrl = localizedUrl(canonicalPath, locale);
  const periodLabel = formatInsightPeriodLocalized(insight, locale);
  const comparisonPeriodLabel =
    insight.comparisonStart && insight.comparisonEnd
      ? formatInsightPeriodLocalized(
          {
            periodStart: insight.comparisonStart,
            periodEnd: insight.comparisonEnd,
          },
          locale
        )
      : null;
  const comparisonDays = countInclusiveDays(
    insight.comparisonStart,
    insight.comparisonEnd
  );
  const expectedDays =
    insight.coverage.expectedDays > 0
      ? insight.coverage.expectedDays
      : countInclusiveDays(insight.periodStart, insight.periodEnd) ?? 0;
  const breadcrumbs = createRootBreadcrumbs(
    { label: t('insight.breadcrumb.index'), href: appRoutes.insights() },
    {
      label: `${localized.typeLabel}: ${insight.entityName}`,
      href: canonicalPath,
    }
  ).map((item, index) =>
    index === 0 ? { ...item, label: t('insight.breadcrumb.home') } : item
  );
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs, locale),
      {
        '@type': 'Article',
        headline: localized.title,
        description: localized.typeDescription,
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

  const entityLinks: RelatedContentLink[] = [];
  const selfEntityPath = entityPath(insight);
  if (selfEntityPath) {
    entityLinks.push({
      href: selfEntityPath,
      label:
        insight.entityType === 'station'
          ? t('insight.detail.stationPage', { name: insight.entityName })
          : t('insight.detail.districtPage', { name: insight.entityName }),
    });
  }
  const eventLink = resolveInsightEventLink(insight);
  if (eventLink?.href) {
    entityLinks.push({
      href: eventLink.href,
      label: t('insight.detail.eventPage', { title: eventLink.title }),
    });
  }
  if (isValidMonthKey(monthKey)) {
    entityLinks.push({
      href: appRoutes.reportMonth(monthKey),
      label: t('insight.detail.reportPage', { monthKey }),
    });
  }
  for (const related of insight.related) {
    let href: string | null = null;
    if (related.kind === 'station' && related.id.trim()) {
      href = appRoutes.stationDetail(related.id);
    } else if (related.kind === 'district' && related.id.trim()) {
      href = appRoutes.districtDetail(related.id);
    } else if (related.kind === 'report' && isValidMonthKey(related.id)) {
      href = appRoutes.reportMonth(related.id);
    }
    if (href && !entityLinks.some((entry) => entry.href === href)) {
      entityLinks.push({
        href,
        label: localizeInsightRelatedLabel(related, locale),
      });
    }
  }

  const relatedInsightLinks: RelatedContentLink[] = relatedInsights
    .filter((related) => related.id !== insight.id && related.slug !== insight.slug)
    .map((related) => ({
      href: insightDetailHref(related, monthKey),
      label: localizeInsight(related, locale).title,
      description: `${getInsightTypeLabel(locale, related.type)} · ${formatInsightPeriodLocalized(
        related,
        locale
      )}`,
    }));

  const shareTitle = localized.title;
  const shareText = `${localized.title}. ${formatInsightMetricValueLocalized(
    insight.value,
    insight.unit,
    locale
  )} · ${system} ${city}`;
  const insightDataState = resolveInsightDataState(insight);
  const incompleteCoverage = insightDataState !== 'ok';
  const referenceValueLabel =
    insight.baselineValue === null || insight.baselineValue === undefined
      ? t('insight.format.noReference')
      : formatInsightMetricValueLocalized(
          insight.baselineValue,
          insight.unit,
          locale
        );
  const periodComparisonBody =
    comparisonPeriodLabel && comparisonDays
      ? t('insight.detail.periodComparison.body', {
          expectedDays,
          coveredDays: insight.coverage.coveredDays,
          comparisonDays,
        })
      : t('insight.detail.periodComparison.noReference', {
          expectedDays,
          coveredDays: insight.coverage.coveredDays,
        });

  const sourceLinks: Array<{ href: string; label: string }> = [];
  if (isValidMonthKey(monthKey)) {
    sourceLinks.push({
      href: appRoutes.reportMonth(monthKey),
      label: t('insight.detail.sources.report', { monthKey }),
    });
  }
  sourceLinks.push(
    {
      href: appRoutes.methodology(),
      label: t('insight.detail.sources.methodology'),
    },
    {
      href: appRoutes.status(),
      label: t('insight.detail.sources.status'),
    },
    {
      href: appRoutes.statsHub(),
      label: t('insight.detail.sources.stats'),
    }
  );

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
        dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }}
      />

      <InteriorHeader
        breadcrumbs={breadcrumbs.map((item) => ({
          label: item.label,
          href: item.href ?? undefined,
        }))}
        title={localized.title}
        description={<p>{localized.summary}</p>}
        meta={
          <>
            <span className="ui-chip">{localized.typeLabel}</span>
            <span className="ui-chip">
              {insight.entityType === 'network'
                ? t('insight.entity.network', { city })
                : insight.entityName}
            </span>
            <span className="ui-chip">{periodLabel}</span>
            <span
              className="ui-chip"
              data-state={insight.indexable ? 'success' : 'warning'}
            >
              {localized.coverageLabel}
            </span>
            <span>
              {t('insight.index.hero.updated', {
                date: formatInsightDateTimeLabel(
                  insight.updatedAt || insight.generatedAt,
                  locale
                ),
              })}
            </span>
          </>
        }
        actions={
          <>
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
          </>
        }
      />

      {incompleteCoverage ? (
        <DataStateNotice
          className="mb-4"
          locale={locale}
          state={insightDataState}
          subject={localized.title}
          title={t('insight.detail.provisional.title')}
          description={t('insight.detail.provisional.body')}
        />
      ) : null}

      <section
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        aria-label={t('insight.detail.figures.aria')}
      >
        <FactCard
          label={t('insight.detail.data')}
          footer={t('insight.detail.figurePeriod', {
            period: periodLabel,
            days: expectedDays,
          })}
        >
          <p className="stat-value">
            {formatInsightMetricValueLocalized(insight.value, insight.unit, locale)}
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {t('insight.detail.unit', {
              unit: getInsightUnitLabel(locale, insight.unit),
            })}
          </p>
        </FactCard>
        <FactCard
          label={t('insight.detail.variation')}
          footer={t('insight.detail.variationDenominator', {
            value: referenceValueLabel,
          })}
        >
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
        </FactCard>
        <FactCard
          label={t('insight.detail.reference')}
          footer={
            comparisonPeriodLabel
              ? comparisonDays
                ? t('insight.detail.referencePeriodDays', {
                    period: comparisonPeriodLabel,
                    days: comparisonDays,
                  })
                : t('insight.detail.referencePeriod', {
                    period: comparisonPeriodLabel,
                  })
              : t('insight.format.noReference')
          }
        >
          <p className="stat-value">{referenceValueLabel}</p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {insight.variationKind === 'ratio'
              ? t('insight.detail.relativeChange')
              : insight.variationKind === 'percentage_points'
                ? t('insight.detail.percentagePoints')
                : t('insight.detail.absoluteDifference')}
          </p>
        </FactCard>
        <FactCard label={t('insight.detail.period')}>
          <p className="text-base font-black text-[var(--foreground)]">
            {periodLabel}
          </p>
          <p className="mt-2 text-xs leading-5 text-[var(--muted)]">
            {periodComparisonBody}
          </p>
        </FactCard>
      </section>

      {safeChart ? <InsightChartView chart={safeChart} locale={locale} /> : null}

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
          </div>
        </article>
        <article className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('insight.detail.methodology')}
          </h2>
          <div className="mt-3 space-y-3 text-sm leading-6 text-[var(--muted)]">
            <p>{formatInsightCoverageCitizen(insight.coverage, locale)}</p>
            <p>{localized.methodology}</p>
            <p className="text-xs leading-5 text-[var(--muted)]">
              {t('insight.detail.versions', {
                methodology: insight.methodologyVersion,
                data: insight.dataVersion,
              })}
            </p>
          </div>
        </article>
      </section>

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">
          {t('insight.detail.limits.title')}
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--muted)]">
          <li>{t('insight.detail.limits.causality')}</li>
          <li>{t('insight.detail.limits.trips')}</li>
          <li>{t('insight.detail.limits.missing')}</li>
          <li>{t('insight.detail.limits.coverage')}</li>
        </ul>
      </section>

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
          {isValidMonthKey(monthKey) ? (
            <TrackedLink
              className="ui-primary-button"
              href={appRoutes.reportMonth(monthKey)}
            >
              {t('insight.detail.openReport', { monthKey })}
            </TrackedLink>
          ) : null}
          <TrackedLink className="ui-inline-action" href={appRoutes.statsHub()}>
            {t('insight.action.exploreStats')}
          </TrackedLink>
        </div>
      </section>

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">
          {t('insight.detail.sources.title')}
        </h2>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          {t('insight.detail.sources.body', { system, city })}
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {sourceLinks.map((source) => (
            <li key={source.href}>
              <TrackedLink className="ui-inline-action" href={source.href}>
                {source.label}
              </TrackedLink>
            </li>
          ))}
        </ul>
      </section>

      <RelatedContent
        title={t('insight.detail.relatedEntities')}
        links={entityLinks}
      />
      <RelatedContent
        title={t('insight.detail.relatedInsights')}
        links={relatedInsightLinks}
      />
    </PageShell>
  );
}

export function InsightDetailNotFoundView({
  year,
  month,
  slug,
}: {
  year: string;
  month: string;
  slug: string;
}) {
  const { locale } = useT();
  const t = createInsightTranslator(locale);
  return (
    <PageShell>
      <InteriorHeader
        breadcrumbs={[
          { label: t('insight.breadcrumb.home'), href: appRoutes.home() },
          { label: t('insight.breadcrumb.index'), href: appRoutes.insights() },
        ]}
        title={t('insight.detail.notFound.title')}
        description={
          <p>
            {t('insight.detail.notFound.body', {
              slug,
              month: `${year}-${month}`,
            })}
          </p>
        }
        actions={
          <>
            <TrackedLink className="ui-primary-button" href={appRoutes.insights()}>
              {t('insight.action.viewAll')}
            </TrackedLink>
            <TrackedLink className="ui-inline-action" href={appRoutes.reports()}>
              {t('insight.action.viewReports')}
            </TrackedLink>
          </>
        }
      />
    </PageShell>
  );
}

export function InsightDetailErrorView({ error }: { error: unknown }) {
  const status = getHttpErrorStatus(error);
  const temporary = status === 503;
  const { locale } = useT();
  const t = createInsightTranslator(locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.insights.detail" />
      <InteriorHeader
        title={
          temporary
            ? t('insight.detail.error.title.temporary')
            : t('insight.detail.error.title.generic')
        }
        description={
          <p>
            {temporary
              ? t('insight.detail.error.body.temporary')
              : t('insight.detail.error.body.generic')}
          </p>
        }
        actions={
          <>
            <TrackedLink className="ui-primary-button" href={appRoutes.insights()}>
              {t('insight.detail.error.back')}
            </TrackedLink>
            <TrackedLink className="ui-inline-action" href={appRoutes.status()}>
              {t('insight.action.viewStatus')}
            </TrackedLink>
          </>
        }
      />
    </PageShell>
  );
}
