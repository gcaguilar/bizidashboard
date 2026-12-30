import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { ActivityIndexHint } from '@/app/_components/ActivityIndexHint';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { ShareButton } from '@/app/_components/ShareButton';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { CompareMetricColumns } from '@/app/comparar/_components/CompareMetricColumns';
import { PageShell } from '@/components/layout/page-shell';
import {
  buildBreadcrumbStructuredData,
  createRootBreadcrumbs,
} from '@/lib/breadcrumbs';
import {
  DISTRICT_COMPARISON_DAILY_DAYS,
  DISTRICT_COMPARISON_HOURLY_DAYS,
  resolveDistrictComparisonPair,
} from '@/lib/district-comparison';
import { shouldShowDataStateNotice } from '@/lib/data-state';
import { formatInteger } from '@/lib/format';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import { appRoutes } from '@/lib/routes';
import { buildSeoHead } from '@/lib/seo-head';
import {
  getBrandName,
  getCityName,
  getDefaultSocialImagePath,
  getSystemName,
} from '@/lib/site';
import { toJsonLdScript } from '@/lib/structured-data';
import { getDistrictComparisonPageData } from '@/server-functions/district-comparison';
import { DEFAULT_LOCALE, localizePathname, type Locale } from '@/lib/i18n/locales';
import { localizedUrl } from '@/lib/i18n/seo';
import {
  createDistrictTranslator,
  formatDistrictDateLabel,
  formatDistrictDateTimeLabel,
} from '@/lib/i18n/districts';
import { useT } from '@/lib/i18n/use-locale';

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/comparar_/barrios/$a/$b')({
  loader: async ({
    params,
    context,
  }: {
    params: { a: string; b: string };
    context?: { locale?: Locale };
  }) => {
    const locale = context?.locale ?? DEFAULT_LOCALE;
    const pair = resolveDistrictComparisonPair(params.a, params.b);
    if (!pair) {
      throw notFound();
    }

    if (params.a !== pair.left || params.b !== pair.right) {
      throw redirect({
        href: localizePathname(
          appRoutes.districtCompare(pair.left, pair.right),
          locale,
        ),
        statusCode: 308,
        replace: true,
      });
    }

    const data = await getDistrictComparisonPageData({
      data: { a: pair.left, b: pair.right, locale },
    });
    if (!data?.comparison) {
      throw notFound();
    }

    return data;
  },
  head: ({ params, loaderData, match }) => {
    const locale = resolveRouteLocale(match);
    const t = createDistrictTranslator(locale);
    const pair = resolveDistrictComparisonPair(params.a ?? '', params.b ?? '');
    const canonicalPath = pair
      ? appRoutes.districtCompare(pair.left, pair.right)
      : appRoutes.compare();
    const comparison = loaderData?.comparison ?? null;
    const leftName =
      comparison?.left.name ??
      pair?.left.replace(/-/g, ' ') ??
      t('district.compare.placeholderDistrict');
    const rightName =
      comparison?.right.name ??
      pair?.right.replace(/-/g, ' ') ??
      t('district.compare.placeholderDistrict');

    return buildSeoHead({
      title: t('district.compare.seo.title', {
        left: leftName,
        right: rightName,
        brand: getBrandName(),
      }),
      description: t('district.compare.seo.description', {
        system: getSystemName(),
        left: leftName,
        right: rightName,
        city: getCityName(),
      }),
      path: canonicalPath,
      locale,
      robots: 'noindex, follow',
      socialImagePath: getDefaultSocialImagePath(),
    });
  },
  notFoundComponent: DistrictComparisonNotFoundPage,
  errorComponent: DistrictComparisonErrorPage,
  component: DistrictComparisonPage,
});

function DistrictComparisonNotFoundPage() {
  const { locale } = useT();
  return <DistrictComparisonNotFoundContent locale={locale} />;
}

export function DistrictComparisonNotFoundContent({
  locale = DEFAULT_LOCALE,
}: {
  locale?: Locale;
}) {
  const t = createDistrictTranslator(locale);
  return (
    <PageShell>
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('district.compare.notFound.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)]">
          {t('district.compare.notFound.title')}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          {t('district.compare.notFound.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink className="ui-primary-button" href={appRoutes.statsBarrios()}>
            {t('district.compare.notFound.primary')}
          </TrackedLink>
          <TrackedLink className="ui-inline-action" href={appRoutes.compare()}>
            {t('district.compare.notFound.secondary')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

function DistrictComparisonErrorPage({ error }: { error: unknown }) {
  const { locale } = useT();
  return <DistrictComparisonErrorContent error={error} locale={locale} />;
}

export function DistrictComparisonErrorContent({
  error,
  locale = DEFAULT_LOCALE,
}: {
  error: unknown;
  locale?: Locale;
}) {
  const t = createDistrictTranslator(locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.compare.district" />
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('district.compare.error.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)]">
          {t('district.compare.error.title')}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          {t('district.compare.error.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink className="ui-primary-button" href={appRoutes.compare()}>
            {t('district.compare.error.primary')}
          </TrackedLink>
          <TrackedLink className="ui-inline-action" href={appRoutes.status()}>
            {t('district.compare.error.secondary')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

type DistrictComparisonPageData = Awaited<
  ReturnType<typeof getDistrictComparisonPageData>
>;

function DistrictComparisonPage() {
  const data = Route.useLoaderData();
  const { locale } = useT();
  return <DistrictComparisonContent data={data} locale={locale} />;
}

export function DistrictComparisonContent({
  data,
  locale = DEFAULT_LOCALE,
}: {
  data: DistrictComparisonPageData;
  locale?: Locale;
}) {
  const t = createDistrictTranslator(locale);
  const { comparison, dataState } = data;
  const { left, right, periods, metrics, limitations, generatedAt } = comparison;
  const canonicalPath = appRoutes.districtCompare(left.slug, right.slug);
  const compareInteractiveHref = appRoutes.compare({
    dimension: 'districts',
    left: left.slug,
    right: right.slug,
  });
  const breadcrumbs = createRootBreadcrumbs(
    { label: t('district.breadcrumb.compare'), href: appRoutes.compare() },
    {
      label: t('district.compare.breadcrumb.pair', {
        left: left.name,
        right: right.name,
      }),
      href: canonicalPath,
    },
  ).map((item, index) =>
    index === 0 ? { ...item, label: t('district.breadcrumb.home') } : item,
  );
  const pageTitle = t('district.compare.hero.title', {
    left: left.name,
    right: right.name,
  });
  const shareText = t('district.compare.share.text', {
    system: getSystemName(),
    left: left.name,
    right: right.name,
    city: getCityName(),
  });
  const structureData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs, locale),
      {
        '@type': 'WebPage',
        name: pageTitle,
        description: shareText,
        url: localizedUrl(canonicalPath, locale),
        inLanguage: locale,
      },
    ],
  };
  const rankingPeriodLabel = periods.ranking?.start && periods.ranking?.end
    ? `${formatDistrictDateLabel(periods.ranking.start, locale)} – ${formatDistrictDateLabel(periods.ranking.end, locale)}`
    : t('district.compare.undated');
  const peakHours = t('district.compare.peakHoursLabel');

  return (
    <PageShell>
      <PublicPageViewTracker
        routeKey="compare"
        pageType="compare_district"
        template="compare_district"
      />
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: toJsonLdScript(structureData) }}
      />
      <div className="mx-auto mb-4 w-full max-w-[1280px]">
        <SiteBreadcrumbs items={breadcrumbs} />
      </div>
      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('district.compare.hero.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          {pageTitle}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)] md:text-base">
          {t('district.compare.hero.intro', { city: getCityName() })}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
          <span className="ui-chip">
            {t('district.compare.snapshot', {
              date: generatedAt
                ? formatDistrictDateTimeLabel(generatedAt, locale)
                : t('district.format.noDate'),
            })}
          </span>
          <span className="ui-chip">
            {t('district.compare.ranking', { period: rankingPeriodLabel })}
          </span>
          <span className="ui-chip">
            {t('district.compare.hourlyChip', {
              days: DISTRICT_COMPARISON_HOURLY_DAYS,
            })}
          </span>
          <span className="ui-chip">
            {t('district.compare.dailyChip', {
              days: DISTRICT_COMPARISON_DAILY_DAYS,
            })}
          </span>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <ShareButton
            title={pageTitle}
            url={localizedUrl(canonicalPath, locale)}
            text={shareText}
            source="comparison_hub"
            entityType="district"
            locale={locale}
          />
          <TrackedLink
            className="ui-inline-action"
            href={compareInteractiveHref}
            ctaEvent={{
              source: 'district_comparison',
              ctaId: 'open_compare_hub',
              destination: 'compare',
              sourceRole: 'hub',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('district.compare.openInteractive')}
          </TrackedLink>
        </div>
      </header>

      {shouldShowDataStateNotice(dataState) ? (
        <DataStateNotice
          state={dataState}
          locale={locale}
          subject={t('district.dataState.subject.comparison')}
          description={t('district.dataState.partialDescription')}
          href={appRoutes.status()}
          actionLabel={t('district.dataState.action')}
        />
      ) : null}

      <CompareMetricColumns left={left.option} right={right.option} />

      <section className="ui-section-card">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('district.compare.methods.heading')}
          </h2>
          <ActivityIndexHint />
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <article className="ui-metric-card">
            <p className="stat-label">{t('district.compare.methods.current.title')}</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t('district.compare.methods.current.body', {
                datePart: generatedAt
                  ? t('district.compare.methods.current.datePart', {
                      date: formatDistrictDateTimeLabel(generatedAt, locale),
                    })
                  : '',
              })}
            </p>
          </article>
          <article className="ui-metric-card">
            <p className="stat-label">{t('district.compare.methods.ranking.title')}</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t('district.compare.methods.ranking.body', {
                period: rankingPeriodLabel,
              })}
            </p>
          </article>
          <article className="ui-metric-card">
            <p className="stat-label">{t('district.compare.methods.problems.title')}</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t('district.compare.methods.problems.body', {
                days: DISTRICT_COMPARISON_HOURLY_DAYS,
                peakHours,
              })}
            </p>
          </article>
          <article className="ui-metric-card">
            <p className="stat-label">{t('district.compare.methods.daily.title')}</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t('district.compare.methods.daily.body', {
                days: DISTRICT_COMPARISON_DAILY_DAYS,
              })}
            </p>
          </article>
        </div>
      </section>

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">
          {t('district.compare.differences.title')}
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {t('district.compare.differences.intro')}
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {metrics.map((metric) => (
            <article key={metric.key} className="ui-metric-card">
              <p className="stat-label">{metric.label}</p>
              <div className="mt-2 grid gap-1 text-sm text-[var(--foreground)] sm:grid-cols-2">
                <p>
                  <span className="font-semibold">{left.name}:</span> {metric.leftDisplay}
                </p>
                <p>
                  <span className="font-semibold">{right.name}:</span> {metric.rightDisplay}
                </p>
              </div>
              <p className="mt-2 text-xs font-semibold text-[var(--primary)]">
                {t('district.compare.difference', { value: metric.differenceDisplay })}
              </p>
              <p className="mt-1 text-xs text-[var(--muted)]">{metric.hint}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">
          {t('district.compare.limitations.title')}
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--muted)]">
          {limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
        <TrackedLink className="ui-inline-action mt-4" href={appRoutes.methodology()}>
          {t('district.compare.methodology')}
        </TrackedLink>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {[left, right].map((side) => (
          <article key={side.slug} className="ui-section-card">
            <h2 className="text-xl font-black text-[var(--foreground)]">{side.name}</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t('district.compare.side.summary', {
                stations: formatInteger(side.indicators.stationCount, locale),
                capacity: formatInteger(side.indicators.capacity, locale),
                covered: formatInteger(side.indicators.hourlyStationCount, locale),
                total: formatInteger(side.indicators.stationCount, locale),
              })}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <TrackedLink className="ui-inline-action" href={side.href}>
                {t('district.compare.side.viewSheet', { name: side.name })}
              </TrackedLink>
            </div>
            {side.topStations.length > 0 ? (
              <div className="mt-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                  {t('district.compare.side.topStations')}
                </p>
                <ul className="mt-2 space-y-1 text-sm">
                  {side.topStations.slice(0, 3).map((station) => (
                    <li key={station.stationId}>
                      <TrackedLink
                        className="ui-inline-action"
                        href={appRoutes.stationDetail(station.stationId)}
                      >
                        {station.stationName}
                      </TrackedLink>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </article>
        ))}
      </section>
    </PageShell>
  );
}
