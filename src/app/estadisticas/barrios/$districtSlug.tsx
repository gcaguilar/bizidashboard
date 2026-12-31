import { ActivityIndexHint } from '@/app/_components/ActivityIndexHint';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { ShareButton } from '@/app/_components/ShareButton';
import { TrackedLink } from '@/app/_components/TrackedLink';
import {
  DistrictIndicatorsSection,
  DistrictMonthlyEvolutionSection,
  DistrictReliabilitySection,
} from '@/app/estadisticas/barrios/_components/DistrictInsightsSections';
import { DistrictMapSection } from '@/app/estadisticas/barrios/_components/DistrictMapSection';
import {
  DistrictDifficultiesSection,
  DistrictHoursSection,
  DistrictMonthSelector,
} from '@/app/estadisticas/barrios/_components/DistrictDetailSections';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import { shouldShowDataStateNotice } from '@/lib/data-state';
import { formatDecimal, formatInteger } from '@/lib/format';
import { appRoutes } from '@/lib/routes';
import { destinationPath, findDestinationsForDistrict } from '@/lib/destinations';
import { resolveDistrictComparisonPair } from '@/lib/district-comparison';
import { growthOgPath } from '@/lib/growth-og';
import { buildDistrictStructuredData } from '@/lib/seo-districts-structured-data';
import { getSiteUrl, getBrandName, getCityName, getSystemName } from '@/lib/site';
import { toJsonLdScript } from '@/lib/structured-data';
import { getPublicDistrictPageData } from '@/server-functions/seo-details';
import { PageShell } from '@/components/layout/page-shell';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import { DEFAULT_LOCALE, localizePath, type Locale } from '@/lib/i18n/locales';
import { localizeStructuredData, localizedUrl } from '@/lib/i18n/seo';
import {
  createDistrictTranslator,
  formatDistrictDateTimeLabel,
} from '@/lib/i18n/districts';
import { getActivityIndexUnits } from '@/lib/product-copy';
import { useT } from '@/lib/i18n/use-locale';
import { buildSeoHead } from '@/lib/seo-head';
import {
  buildDistrictMapStationRows,
  resolveSelectedDistrictMonth,
} from '@/lib/district-directory';

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

function parseMonthSearch(search: Record<string, unknown>): { month?: string } {
  return typeof search.month === 'string' && /^\d{4}-(?:0[1-9]|1[0-2])$/.test(search.month)
    ? { month: search.month }
    : {};
}

export const Route = createFileRoute('/estadisticas/barrios/$districtSlug')({
  validateSearch: (search: Record<string, unknown>): { month?: string } =>
    parseMonthSearch(search),
  loader: async ({
    params,
    context,
  }: {
    params: { districtSlug: string };
    context?: { locale?: Locale };
  }) => {
    const data = await getPublicDistrictPageData({
      data: {
        slug: params.districtSlug,
        locale: context?.locale ?? DEFAULT_LOCALE,
      },
    });
    // Un barrio desconocido no debe responder 200: 404 real para crawlers.
    if (!data.district) throw notFound();
    return data;
  },
  head: ({ params, loaderData, match }) => {
    const locale = resolveRouteLocale(match);
    const t = createDistrictTranslator(locale);
    const slug = params.districtSlug ?? '';
    const districtPath = appRoutes.districtDetail(slug);
    const readableSlug = slug.replace(/-/g, ' ');
    const districtName = loaderData?.district?.name ?? readableSlug;
    const title = t('district.detail.seo.title', {
      system: getSystemName(),
      name: districtName,
      city: getCityName(),
      brand: getBrandName(),
    });
    const description = t('district.detail.seo.description', {
      system: getSystemName(),
      name: districtName,
      city: getCityName(),
    });
    const socialImagePath = growthOgPath('district', slug, locale);
    return buildSeoHead({
      title,
      description,
      path: districtPath,
      locale,
      robots: loaderData?.district ? undefined : 'noindex, follow',
      socialImagePath,
    });
  },
  errorComponent: DistrictErrorPage,
  notFoundComponent: DistrictNotFoundPage,
  component: DistrictPage,
});

function formatReadableDistrictSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function DistrictNotFoundPage() {
  const { districtSlug } = Route.useParams();
  const { locale } = useT();
  return <DistrictNotFoundState slug={districtSlug} locale={locale} />;
}

export function DistrictNotFoundState({
  slug,
  locale = DEFAULT_LOCALE,
}: {
  slug: string;
  locale?: Locale;
}) {
  const t = createDistrictTranslator(locale);
  const label = formatReadableDistrictSlug(slug);
  return (
    <PageShell>
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('district.detail.notFound.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black text-[var(--foreground)]">
          {t('district.detail.notFound.title', { name: label })}
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)]">
          {t('district.detail.notFound.body', { city: getCityName() })}
        </p>
        <TrackedLink className="ui-inline-action mt-4" href={appRoutes.statsBarrios()} ctaEvent={{ source: 'district_not_found', ctaId: 'back_to_districts', destination: 'stats_barrios', sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }}>{t('district.detail.notFound.back')}</TrackedLink>
      </section>
    </PageShell>
  );
}

function DistrictErrorPage({ error }: { error: unknown }) {
  const { locale } = useT();
  return <DistrictErrorState error={error} locale={locale} />;
}

export function DistrictErrorState({
  error,
  locale = DEFAULT_LOCALE,
}: {
  error: unknown;
  locale?: Locale;
}) {
  const t = createDistrictTranslator(locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.stats.district" />
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('district.detail.error.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black text-[var(--foreground)]">
          {t('district.detail.error.title')}
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)]">
          {t('district.detail.error.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink className="ui-primary-button" href={appRoutes.statsBarrios()}>
            {t('district.detail.error.primary')}
          </TrackedLink>
          <TrackedLink className="ui-inline-action" href={appRoutes.status()}>
            {t('district.detail.error.secondary')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

type DistrictPageData = ReturnType<typeof getPublicDistrictPageData> extends Promise<infer T>
  ? T
  : never;

function DistrictPage() {
  const data = Route.useLoaderData();
  const { locale } = useT();
  const search = Route.useSearch();
  const { districtSlug } = Route.useParams();
  if (!data.district) {
    return <DistrictNotFoundState slug={districtSlug} locale={locale} />;
  }
  return (
    <DistrictDetailContent
      data={data}
      locale={locale}
      selectedMonth={search.month ?? null}
    />
  );
}

export function DistrictDetailContent({
  data,
  locale = DEFAULT_LOCALE,
  selectedMonth: selectedMonthParam = null,
}: {
  data: DistrictPageData;
  locale?: Locale;
  selectedMonth?: string | null;
}) {
  const { district, districts, analytics, dataState, generatedAt, recordedAt } = data;
  const t = createDistrictTranslator(locale);
  const units = getActivityIndexUnits(locale);

  if (!district) {
    return <DistrictNotFoundState slug="" locale={locale} />;
  }

  const siblings = districts.filter((row) => row.slug !== district.slug).slice(0, 4);
  const siblingComparisons = siblings.flatMap((sibling) => {
    const pair = resolveDistrictComparisonPair(district.slug, sibling.slug);
    return pair
      ? [{ sibling, href: appRoutes.districtCompare(pair.left, pair.right) }]
      : [];
  });
  const districtDestinations = findDestinationsForDistrict(district.slug);
  const cityAverageTurnover =
    districts.length > 0
      ? districts.reduce((sum, row) => sum + row.avgTurnover, 0) / districts.length
      : 0;
  const cityAverageAvailabilityRisk =
    districts.length > 0
      ? districts.reduce((sum, row) => sum + row.avgAvailabilityRisk, 0) / districts.length
      : 0;
  const siteUrl = getSiteUrl();
  const isStale = dataState === 'stale';
  const isCurrent = dataState === 'ok' || dataState === 'partial';
  const snapshotAt = recordedAt ?? generatedAt;
  const snapshotLabel = snapshotAt ? formatDistrictDateTimeLabel(snapshotAt, locale) : null;
  const generatedLabel = generatedAt ? formatDistrictDateTimeLabel(generatedAt, locale) : null;
  const districtStructuredData = buildDistrictStructuredData({ district, siteUrl, locale });
  const breadcrumbs = createRootBreadcrumbs(
    { label: t('district.breadcrumb.stats'), href: appRoutes.statsHub() },
    { label: t('district.breadcrumb.districts'), href: appRoutes.statsBarrios() },
    { label: district.name, href: appRoutes.districtDetail(district.slug) },
  ).map((item, index) =>
    index === 0 ? { ...item, label: t('district.breadcrumb.home') } : item,
  );
  const headerBreadcrumbs = breadcrumbs.map((item) => ({
    label: item.label,
    href: item.href ?? undefined,
  }));
  const structuredData = localizeStructuredData(
    {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbStructuredData(breadcrumbs),
        ...districtStructuredData['@graph'],
      ],
    },
    locale,
  );
  const canonicalPath = appRoutes.districtDetail(district.slug);
  const mapRows = district.stations
    ? buildDistrictMapStationRows([district])
    : [];
  const selectedMonth = resolveSelectedDistrictMonth(
    analytics?.monthly.points ?? [],
    selectedMonthParam,
  );
  const compareInteractiveHref = localizePath(
    `${appRoutes.compare()}?dimension=districts&left=${encodeURIComponent(
      district.slug,
    )}&right=city-average`,
    locale,
  );
  const relatedLinks = [
    {
      href: `${appRoutes.compare()}?dimension=districts&left=${encodeURIComponent(
        district.slug,
      )}&right=city-average`,
      label: t('district.detail.related.compareCity', { name: district.name }),
      description: t('district.detail.related.compareCityDesc'),
    },
    ...(siblingComparisons[0]
      ? [
          {
            href: siblingComparisons[0].href,
            label: t('district.detail.related.compareSibling', {
              name: district.name,
              other: siblingComparisons[0].sibling.name,
            }),
            description: t('district.detail.related.compareSiblingDesc'),
          },
        ]
      : []),
    {
      href: appRoutes.advancedMap(),
      label: t('district.detail.related.map'),
      description: t('district.detail.related.mapDesc'),
    },
    {
      href: appRoutes.methodology(),
      label: t('district.detail.related.methodology'),
      description: t('district.detail.related.methodologyDesc'),
    },
  ];

  return (
    <PageShell>
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }}
      />
      <InteriorHeader
        title={t('district.detail.hero.title', { name: district.name })}
        description={
          <p>{t('district.detail.hero.intro', { city: getCityName() })}</p>
        }
        breadcrumbs={headerBreadcrumbs}
        meta={
          <>
            <span className="ui-chip">{t('district.detail.hero.eyebrow')}</span>
            {snapshotLabel ? (
              <span className="ui-chip">
                {isStale
                  ? t('district.detail.snapshot.stale')
                  : t('district.detail.snapshot')}
                {': '}
                {snapshotLabel}
              </span>
            ) : null}
            {generatedLabel ? (
              <span className="ui-chip">
                {t('district.detail.generatedAt', { date: generatedLabel })}
              </span>
            ) : null}
          </>
        }
        actions={
          <>
            <ShareButton
              title={t('district.detail.share.title', {
                name: district.name,
                system: getSystemName(),
                city: getCityName(),
              })}
              url={localizedUrl(canonicalPath, locale)}
              text={t('district.detail.share.text', {
                name: district.name,
                system: getSystemName(),
                city: getCityName(),
              })}
              source="district_detail"
              entityType="district"
              locale={locale}
            />
            <TrackedLink
              className="ui-inline-action"
              href={compareInteractiveHref}
              ctaEvent={{
                source: 'district_detail',
                ctaId: 'open_compare',
                destination: 'district_comparison',
                sourceRole: 'detail',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
            >
              {t('district.compare.openInteractive')}
            </TrackedLink>
            <TrackedLink
              className="ui-inline-action"
              href={localizePath(appRoutes.advancedMap(), locale)}
              ctaEvent={{
                source: 'district_detail',
                ctaId: 'view_map',
                destination: 'stats_map',
                sourceRole: 'detail',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
            >
              {t('district.detail.how.map')}
            </TrackedLink>
          </>
        }
      />

      {shouldShowDataStateNotice(dataState) ? (
        <DataStateNotice
          state={dataState}
          locale={locale}
          subject={t('district.dataState.subject.detail')}
          description={
            isStale
              ? t('district.detail.dataState.staleDescription')
              : dataState === 'partial'
                ? t('district.detail.dataState.partialDescription')
                : undefined
          }
          href={appRoutes.status()}
          actionLabel={t('district.dataState.action')}
        />
      ) : null}

      <section className="grid gap-4 md:grid-cols-4">
        <article className="ui-section-card"><p className="stat-label">{t('district.detail.stat.stations')}</p><p className="stat-value">{formatInteger(district.stationCount, locale)}</p></article>
        <article className="ui-section-card"><p className="stat-label">{isCurrent ? t('district.detail.stat.bikes.current') : t('district.detail.stat.bikes.stale')}</p><p className="stat-value">{formatInteger(district.bikesAvailable, locale)}</p></article>
        <article className="ui-section-card"><p className="stat-label">{isCurrent ? t('district.detail.stat.anchors.current') : t('district.detail.stat.anchors.stale')}</p><p className="stat-value">{formatInteger(district.anchorsFree, locale)}</p></article>
        <article className="ui-section-card"><p className="stat-label">{t('district.detail.stat.activity')} <ActivityIndexHint /></p><p className="stat-value">{formatDecimal(district.avgTurnover, locale)}</p><p className="text-xs text-[var(--muted)]">{units.perDay}</p></article>
      </section>

      <section className="ui-section-card" aria-labelledby="district-summary-heading">
        <h2 id="district-summary-heading" className="text-xl font-black text-[var(--foreground)]">
          {t('district.detail.summary.title')}
        </h2>
        <div className="mt-4 space-y-3 text-sm leading-6 text-[var(--muted)]">
          {isCurrent ? (
            <p>
              {t('district.detail.summary.current', {
                name: district.name,
                stations: formatInteger(district.stationCount, locale),
                bikes: formatInteger(district.bikesAvailable, locale),
                anchors: formatInteger(district.anchorsFree, locale),
              })}
            </p>
          ) : (
            <p>
              {t('district.detail.summary.stale', {
                datePart: snapshotLabel ? ` (${snapshotLabel})` : '',
                name: district.name,
                stations: formatInteger(district.stationCount, locale),
                bikes: formatInteger(district.bikesAvailable, locale),
                anchors: formatInteger(district.anchorsFree, locale),
              })}
            </p>
          )}
          <p>
            {t('district.detail.summary.comparison', {
              activity: formatDecimal(district.avgTurnover, locale),
              cityActivity: formatDecimal(cityAverageTurnover, locale),
              risk: formatDecimal(district.avgAvailabilityRisk, locale),
              cityRisk: formatDecimal(cityAverageAvailabilityRisk, locale),
            })}
          </p>
        </div>
      </section>

      {district.stations ? (
        <DistrictMapSection
          rows={mapRows}
          title={t('district.detail.map.title', { name: district.name })}
          description={t('district.detail.map.description')}
          unavailableMessage={t('district.detail.map.unavailable')}
          locale={locale}
        />
      ) : null}

      <DistrictDifficultiesSection row={district} locale={locale} />

      {analytics && analytics.slug === district.slug ? (
        <>
          <DistrictIndicatorsSection model={analytics} locale={locale} />
          <DistrictMonthSelector
            months={analytics.monthly.points}
            selectedMonth={selectedMonth}
            basePath={canonicalPath}
            locale={locale}
          />
          <DistrictMonthlyEvolutionSection
            monthly={analytics.monthly}
            districtName={district.name}
            locale={locale}
            selectedMonth={selectedMonth}
          />
          <DistrictReliabilitySection reliability={analytics.reliability} locale={locale} />
          <DistrictHoursSection
            model={analytics.hourlyProfile}
            districtName={district.name}
            locale={locale}
          />
        </>
      ) : (
        <section className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('district.detail.analytics.unavailable.title')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
            {t('district.detail.analytics.unavailable.body')}
          </p>
        </section>
      )}

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">
          {t('district.detail.stations.title')}
        </h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {district.topStations.map((station) => (
            <TrackedLink
              key={station.stationId}
              className="ui-metric-card block"
              href={appRoutes.stationDetail(station.stationId)}
              entitySelectEvent={{
                source: 'district_stations',
                entityType: 'station',
                module: 'district_stations',
              }}
            >
              <p className="font-semibold text-[var(--foreground)]">{station.stationName}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {t('district.detail.stations.item', {
                  bikes: formatInteger(station.bikesAvailable, locale),
                  anchors: formatInteger(station.anchorsFree, locale),
                })}
              </p>
            </TrackedLink>
          ))}
        </div>
      </section>

      {districtDestinations.length > 0 ? (
        <section className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('district.detail.destinations.title', { name: district.name })}
          </h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {t('district.detail.destinations.intro')}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {districtDestinations.map((destination) => (
              <TrackedLink
                key={destination.slug}
                className="ui-inline-action"
                href={destinationPath(destination.slug)}
                ctaEvent={{
                  source: 'district_destinations',
                  ctaId: 'open_destination',
                  destination: 'destination_detail',
                  sourceRole: 'hub',
                  destinationRole: 'detail',
                  transitionKind: 'within_public',
                }}
              >
                {destination.name}
              </TrackedLink>
            ))}
          </div>
        </section>
      ) : null}

      {siblingComparisons.length > 0 ? (
        <section className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('district.detail.siblings.title')}
          </h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {t('district.detail.siblings.intro', { name: district.name })}
          </p>
          <div className="mt-4 space-y-3">
            {siblingComparisons.map(({ sibling, href }) => (
              <div key={sibling.slug} className="flex flex-wrap items-center gap-2">
                <TrackedLink
                  className="ui-inline-action"
                  href={appRoutes.districtDetail(sibling.slug)}
                  ctaEvent={{
                    source: 'district_detail',
                    ctaId: 'sibling_district',
                    destination: 'district_detail',
                    sourceRole: 'hub',
                    destinationRole: 'hub',
                    transitionKind: 'within_public',
                  }}
                >
                  {sibling.name}
                </TrackedLink>
                <TrackedLink
                  className="ui-inline-action"
                  href={href}
                  ctaEvent={{
                    source: 'district_detail',
                    ctaId: 'compare_district',
                    destination: 'district_comparison',
                    sourceRole: 'detail',
                    destinationRole: 'hub',
                    transitionKind: 'within_public',
                  }}
                >
                  {t('district.detail.siblings.compare', { name: district.name })}
                </TrackedLink>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <RelatedContent
        title={t('district.detail.related.title', { name: district.name })}
        links={relatedLinks}
      />
    </PageShell>
  );
}
