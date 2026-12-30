import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { PageShell } from '@/components/layout/page-shell';
import { StationStatusBadge } from '@/components/ui/station-status';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { ShareButton } from '@/app/_components/ShareButton';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedAnchor } from '@/app/_components/TrackedAnchor';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import {
  buildDestinationFaq,
  destinationPath,
  destinationsPath,
  findDestinationBySlug,
  formatDestinationDistance,
  getDestinationMapUrl,
  hasAvailabilityData,
  hasStationAvailabilityData,
  isDestinationDataStateCurrent,
  listLocalizedDestinations,
  resolveDestinationSlug,
  type NearbyStation,
} from '@/lib/destinations';
import {
  formatDecimal,
  formatHourRange,
  formatInteger,
  formatPercent,
} from '@/lib/format';
import { isDestinationIndexable } from '@/lib/growth-indexability';
import {
  createDestinationTranslator,
  formatDestinationDateLabel,
  formatDestinationDateTimeLabel,
} from '@/lib/i18n/destinations';
import { localizeDestination } from '@/lib/i18n/destinations-editorial';
import { DEFAULT_LOCALE, localizePathname, type Locale } from '@/lib/i18n/locales';
import { localizedUrl } from '@/lib/i18n/seo';
import { useT } from '@/lib/i18n/use-locale';
import { appRoutes } from '@/lib/routes';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import { growthOgPath } from '@/lib/growth-og';
import { buildSeoHead } from '@/lib/seo-head';
import {
  getBrandName,
  getCityName,
  getDefaultSocialImagePath,
  getSystemName,
} from '@/lib/site';
import { toJsonLdScript } from '@/lib/structured-data';
import { getDestinationDetailData } from '@/server-functions/destinations';
import {
  resolveDestinationBestTimesDataState,
  resolveDestinationFreshnessState,
  resolveDestinationHistoryDataState,
} from '@/app/destinos/_components/destination-data-state';

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/destinos/$slug')({
  loader: async ({
    params,
    context,
  }: {
    params: { slug: string };
    context?: { locale?: Locale };
  }) => {
    const locale = context?.locale ?? DEFAULT_LOCALE;
    const rawSlug = params.slug ?? '';
    const resolved = resolveDestinationSlug(rawSlug);
    if (!resolved) {
      throw notFound();
    }
    if (rawSlug !== resolved.slug) {
      throw redirect({
        href: localizePathname(destinationPath(resolved.slug), locale),
        replace: true,
        statusCode: 308,
      });
    }
    const data = await getDestinationDetailData({
      data: { slug: resolved.slug, locale },
    });
    if (!data?.destination) {
      throw notFound();
    }
    return data;
  },
  head: ({ params, loaderData, match }) => {
    const locale = resolveRouteLocale(match);
    const t = createDestinationTranslator(locale);
    const slug = params.slug ?? '';
    const rawDestination =
      loaderData?.destination ?? resolveDestinationSlug(slug) ?? findDestinationBySlug(slug);
    const destination = rawDestination
      ? localizeDestination(rawDestination, locale)
      : null;
    const fallbackName = slug.replace(/-/g, ' ');
    const name = destination?.name ?? fallbackName;
    const brand = getBrandName();
    const title = destination
      ? t('destination.detail.seo.title', { name, brand })
      : t('destination.detail.seo.notFoundTitle', { name, brand });
    const dataIsCurrent = isDestinationDataStateCurrent(loaderData?.dataState);
    const indexable = Boolean(
      loaderData && destination && isDestinationIndexable(destination),
    );
    const description = destination
      ? dataIsCurrent
        ? t('destination.detail.seo.description.current', {
            description: destination.description,
            system: getSystemName(),
          })
        : t('destination.detail.seo.description.other', {
            description: destination.description,
            system: getSystemName(),
          })
      : t('destination.detail.seo.notFoundDescription', {
          name,
          city: getCityName(),
        });

    return buildSeoHead({
      title,
      description,
      path: destination ? destinationPath(destination.slug) : undefined,
      locale,
      robots: indexable ? undefined : 'noindex, follow',
      socialImagePath: destination
        ? growthOgPath('destination', destination.slug, locale)
        : getDefaultSocialImagePath(),
    });
  },
  errorComponent: DestinationErrorPage,
  notFoundComponent: DestinationNotFoundPage,
  component: DestinationPage,
});

function DestinationNotFoundPage() {
  const { slug } = Route.useParams();
  const { locale } = useT();
  const t = createDestinationTranslator(locale);
  const readableSlug = slug.replace(/-/g, ' ');

  return (
    <PageShell>
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('destination.detail.notFound.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black text-[var(--foreground)]">
          {t('destination.detail.notFound.title')}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          {t('destination.detail.notFound.body', { slug: readableSlug })}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink
            className="ui-primary-button"
            href={destinationsPath()}
            ctaEvent={{
              source: 'destination_not_found',
              ctaId: 'back_to_destinations',
              destination: 'destinations',
              sourceRole: 'hub',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('destination.detail.notFound.back')}
          </TrackedLink>
          <TrackedLink
            className="ui-inline-action"
            href={appRoutes.biciradar()}
            ctaEvent={{
              source: 'destination_not_found',
              ctaId: 'open_biciradar',
              destination: 'biciradar',
              sourceRole: 'hub',
              destinationRole: 'utility',
              transitionKind: 'within_public',
            }}
          >
            {t('destination.action.openBiciradar')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

function DestinationErrorPage({ error }: { error: unknown }) {
  const { locale } = useT();
  const t = createDestinationTranslator(locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.destinations.detail" />
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('destination.detail.error.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black text-[var(--foreground)]">
          {t('destination.detail.error.title')}
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)]">
          {t('destination.detail.error.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink
            className="ui-primary-button"
            href={destinationsPath()}
            ctaEvent={{
              source: 'destination_error',
              ctaId: 'back_to_destinations',
              destination: 'destinations',
              sourceRole: 'hub',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('destination.detail.error.back')}
          </TrackedLink>
          <TrackedLink
            className="ui-inline-action"
            href={appRoutes.status()}
            ctaEvent={{
              source: 'destination_error',
              ctaId: 'view_status',
              destination: 'status',
              sourceRole: 'hub',
              destinationRole: 'utility',
              transitionKind: 'within_public',
            }}
          >
            {t('destination.detail.error.status')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

function formatStationValue(
  value: number | null | undefined,
  locale: Locale,
): string {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? formatInteger(value, locale)
    : '—';
}

function StationQuickFacts({
  station,
  locale,
}: {
  station: NearbyStation;
  locale: Locale;
}) {
  const t = createDestinationTranslator(locale);
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="ui-surface-block">
        <p className="stat-label">{t('destination.stat.bikes')}</p>
        <p className="stat-value">{formatStationValue(station.bikesAvailable, locale)}</p>
      </div>
      <div className="ui-surface-block">
        <p className="stat-label">{t('destination.stat.anchors')}</p>
        <p className="stat-value">{formatStationValue(station.anchorsFree, locale)}</p>
      </div>
      <div className="ui-surface-block">
        <p className="stat-label">{t('destination.stat.capacity')}</p>
        <p className="stat-value">{formatStationValue(station.capacity, locale)}</p>
      </div>
    </div>
  );
}

function DestinationPage() {
  const data = Route.useLoaderData();
  const { locale } = useT();
  const t = createDestinationTranslator(locale);
  const {
    availability,
    alternatives,
    bestTimes,
    comparison,
    history,
    nearbyStations,
    nearestStation,
    stationDataAvailable,
    dataState,
    recordedAt,
  } = data;
  const destination = localizeDestination(data.destination, locale);
  const city = getCityName();
  const system = getSystemName();
  const dataIsCurrent = isDestinationDataStateCurrent(dataState);
  const dataIsStale = dataState === 'stale' || dataState === 'provisional';
  const displayState = resolveDestinationFreshnessState(dataState);
  const stationDataUnavailable =
    !stationDataAvailable ||
    dataState === 'error' ||
    dataState === 'no_coverage' ||
    dataState === 'loading' ||
    dataState === 'empty' ||
    dataState === 'insufficient';
  const bestTimesDataState = resolveDestinationBestTimesDataState(
    bestTimes,
    nearbyStations.length
  );
  const historyDataState = resolveDestinationHistoryDataState(history);
  const hasStationContext = stationDataAvailable && !stationDataUnavailable;
  const availabilityDataAvailable = hasAvailabilityData(nearbyStations);
  const recordedAtLabel = recordedAt
    ? formatDestinationDateTimeLabel(recordedAt, locale)
    : null;
  const recordedAtSuffix = dataIsStale
    ? t('destination.recordedAt.suffix.stale')
    : dataIsCurrent
      ? ''
      : t('destination.recordedAt.suffix.other');
  const breadcrumbs = createRootBreadcrumbs(
    { label: t('destination.breadcrumb.index'), href: destinationsPath() },
    { label: destination.name, href: destinationPath(destination.slug) },
  ).map((item, index) =>
    index === 0 ? { ...item, label: t('destination.breadcrumb.home') } : item,
  );
  const faqItems = buildDestinationFaq({
    destination,
    nearbyStations,
    nearestStation,
    availability,
    bestTimes,
    stationDataAvailable,
    dataState,
    recordedAt,
    locale,
  });
  const mapUrl = getDestinationMapUrl(destination);
  const districtDetailHref = destination.districtSlug
    ? appRoutes.districtDetail(destination.districtSlug)
    : null;
  const otherDestinations = listLocalizedDestinations(locale).filter(
    (item) => item.slug !== destination.slug,
  );
  const stationById = new Map(nearbyStations.map((station) => [station.id, station]));
  const mostBikesStation = comparison.mostBikesStationId
    ? stationById.get(comparison.mostBikesStationId) ?? null
    : null;
  const mostAnchorsStation = comparison.mostAnchorsStationId
    ? stationById.get(comparison.mostAnchorsStationId) ?? null
    : null;
  const destinationUrl = localizedUrl(destinationPath(destination.slug), locale);
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Place',
        name: destination.name,
        description: destination.description,
        url: destinationUrl,
        geo: {
          '@type': 'GeoCoordinates',
          latitude: destination.lat,
          longitude: destination.lon,
        },
        address: {
          '@type': 'PostalAddress',
          addressLocality: city,
          addressRegion: locale === 'en' ? 'Aragon' : 'Aragón',
          addressCountry: 'ES',
        },
      },
      buildBreadcrumbStructuredData(breadcrumbs, locale),
      ...(faqItems.length > 0
        ? [
            {
              '@type': 'FAQPage',
              ...(locale === 'en' ? { inLanguage: locale } : {}),
              mainEntity: faqItems.map((item) => ({
                '@type': 'Question',
                name: item.question,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: item.answer,
                },
              })),
            },
          ]
        : []),
    ],
  };
  const staleDatePart = recordedAtLabel
    ? t('destination.dataState.staleNotice.datePart', { date: recordedAtLabel })
    : '';
  const staleNoticeDescription = t('destination.dataState.staleNotice.body', {
    datePart: staleDatePart,
  });
  const staleCardBody = recordedAtLabel
    ? t('destination.detail.stale.body.withDate', { date: recordedAtLabel })
    : t('destination.detail.stale.body.withoutDate');
  const comparisonIntro = t(
    nearbyStations.length === 1
      ? 'destination.detail.comparison.intro.one'
      : 'destination.detail.comparison.intro.other',
    {
      radius: destination.searchRadius,
      name: destination.name,
      count: formatInteger(nearbyStations.length, locale),
      nearest: nearestStation?.name ?? '—',
      distancePart: nearestStation
        ? t('destination.detail.comparison.distancePart', {
            distance: formatDestinationDistance(nearestStation.distanceMeters, locale),
          })
        : '',
    },
  );
  const bikesComparison =
    comparison.mostBikesStationId === null
      ? t('destination.detail.comparison.bikes.none')
      : comparison.mostBikes > 0
        ? t('destination.detail.comparison.bikes.some', {
            station: mostBikesStation?.name ?? '—',
            count: formatInteger(comparison.mostBikes, locale),
          })
        : t('destination.detail.comparison.bikes.zero');
  const anchorsComparison =
    comparison.mostAnchorsStationId === null
      ? t('destination.detail.comparison.anchors.none')
      : comparison.mostAnchors > 0
        ? t('destination.detail.comparison.anchors.some', {
            station: mostAnchorsStation?.name ?? '—',
            count: formatInteger(comparison.mostAnchors, locale),
          })
        : t('destination.detail.comparison.anchors.zero');
  const averageDistanceComparison = t('destination.detail.comparison.average', {
    distance: formatDestinationDistance(
      comparison.averageDistanceMeters ?? Number.NaN,
      locale,
    ),
  });
  const historyRange =
    history.firstDay && history.lastDay
      ? t('destination.detail.history.range', {
          start: formatDestinationDateLabel(history.firstDay, locale),
          end: formatDestinationDateLabel(history.lastDay, locale),
        })
      : '';

  return (
    <PageShell>
      <PublicPageViewTracker
        pageType="destination_detail"
        template="destination_detail"
        pageSlug={destination.slug}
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
        <div className="flex flex-wrap items-center gap-2">
          <span className="ui-chip">{destination.categoryLabel}</span>
          {destination.districtName ? (
            <span className="ui-chip">{destination.districtName}</span>
          ) : null}
          <span className="ui-chip">
            {t('destination.detail.hero.searchRadius', {
              radius: destination.searchRadius,
            })}
          </span>
        </div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('destination.detail.hero.eyebrow')}
        </p>
        <h1 className="text-2xl font-black leading-tight text-[var(--foreground)] sm:text-3xl md:text-4xl">
          {destination.name}
        </h1>
        <p className="text-sm leading-6 text-[var(--muted)] md:text-base">
          {destination.description}
        </p>
        <div className="flex flex-wrap gap-3">
          <TrackedLink
            className="ui-primary-button"
            href={appRoutes.biciradar()}
            ctaEvent={{
              source: 'destination_detail',
              ctaId: 'open_biciradar',
              destination: 'biciradar',
              sourceRole: 'detail',
              destinationRole: 'utility',
              transitionKind: 'within_public',
            }}
          >
            {t('destination.action.openBiciradar')}
          </TrackedLink>
          {districtDetailHref && destination.districtName ? (
            <TrackedLink
              className="ui-inline-action"
              href={districtDetailHref}
              ctaEvent={{
                source: 'destination_detail',
                ctaId: 'view_district',
                destination: 'district',
                sourceRole: 'detail',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
            >
              {t('destination.detail.viewDistrict', {
                district: destination.districtName,
              })}
            </TrackedLink>
          ) : null}
          <ShareButton
            title={destination.name}
            url={destinationUrl}
            text={t('destination.detail.share.text', {
              system,
              name: destination.name,
              city,
            })}
            source="destination_detail"
            locale={locale}
          />
        </div>
        {recordedAtLabel ? (
          <p className="text-xs text-[var(--muted)]">
            {t('destination.recordedAt', {
              date: recordedAtLabel,
              suffix: recordedAtSuffix,
            })}
          </p>
        ) : stationDataAvailable && !dataIsCurrent ? (
          <p className="text-xs text-[var(--muted)]">
            {t('destination.detail.noUpdateDate')}
          </p>
        ) : null}
      </header>

      {displayState === 'provisional' ? (
        <DataStateNotice
          state="provisional"
          subject={t('destination.dataState.subject')}
          description={staleNoticeDescription}
          href={appRoutes.status()}
          actionLabel={t('destination.dataState.action')}
          locale={locale}
          className="mb-4"
        />
      ) : displayState === 'partial' ? (
        <DataStateNotice
          state="partial"
          subject={t('destination.dataState.subject')}
          description={t('destination.dataState.partialNotice.body')}
          href={appRoutes.status()}
          actionLabel={t('destination.dataState.action')}
          locale={locale}
          className="mb-4"
        />
      ) : displayState === 'insufficient' ? (
        <DataStateNotice
          state="insufficient"
          subject={t('destination.dataState.subject')}
          href={appRoutes.status()}
          actionLabel={t('destination.dataState.action')}
          locale={locale}
          className="mb-4"
        />
      ) : null}

      <section className="space-y-4" aria-labelledby="destination-availability-heading">
        <h2 id="destination-availability-heading" className="sr-only">
          {dataIsCurrent
            ? t('destination.detail.availabilityHeading.current', {
                name: destination.name,
              })
            : t('destination.detail.availabilityHeading.other', {
                name: destination.name,
              })}
        </h2>
        {stationDataUnavailable ? (
          <div className="ui-section-card" role="status">
            <h3 className="text-xl font-black text-[var(--foreground)]">
              {t('destination.detail.unavailable.title')}
            </h3>
            <p className="text-sm leading-6 text-[var(--muted)]">
              {t('destination.detail.unavailable.body')}
            </p>
            <div className="flex flex-wrap gap-3">
              <TrackedLink
                className="ui-inline-action"
                href={appRoutes.status()}
                ctaEvent={{
                  source: 'destination_detail',
                  ctaId: 'view_status',
                  destination: 'status',
                  sourceRole: 'detail',
                  destinationRole: 'utility',
                  transitionKind: 'within_public',
                }}
              >
                {t('destination.viewSystemStatus')}
              </TrackedLink>
              <TrackedLink
                className="ui-inline-action"
                href={appRoutes.biciradar()}
                ctaEvent={{
                  source: 'destination_detail',
                  ctaId: 'open_biciradar',
                  destination: 'biciradar',
                  sourceRole: 'detail',
                  destinationRole: 'utility',
                  transitionKind: 'within_public',
                }}
              >
                {t('destination.action.openBiciradar')}
              </TrackedLink>
            </div>
          </div>
        ) : dataIsStale ? (
          <div className="ui-section-card" role="status">
            <h3 className="text-xl font-black text-[var(--foreground)]">
              {t('destination.detail.stale.title')}
            </h3>
            <p className="text-sm leading-6 text-[var(--muted)]">
              {staleCardBody}
            </p>
            <div className="flex flex-wrap gap-3">
              <TrackedLink
                className="ui-inline-action"
                href={appRoutes.status()}
                ctaEvent={{
                  source: 'destination_detail',
                  ctaId: 'view_status',
                  destination: 'status',
                  sourceRole: 'detail',
                  destinationRole: 'utility',
                  transitionKind: 'within_public',
                }}
              >
                {t('destination.viewSystemStatus')}
              </TrackedLink>
              <TrackedLink
                className="ui-inline-action"
                href={appRoutes.biciradar()}
                ctaEvent={{
                  source: 'destination_detail',
                  ctaId: 'open_biciradar',
                  destination: 'biciradar',
                  sourceRole: 'detail',
                  destinationRole: 'utility',
                  transitionKind: 'within_public',
                }}
              >
                {t('destination.action.openBiciradar')}
              </TrackedLink>
            </div>
          </div>
        ) : nearbyStations.length === 0 ? (
          <div className="ui-section-card" role="status">
            <h3 className="text-xl font-black text-[var(--foreground)]">
              {t('destination.detail.noNearby.title')}
            </h3>
            <p className="text-sm leading-6 text-[var(--muted)]">
              {t('destination.detail.noNearby.body', {
                system,
                radius: destination.searchRadius,
                name: destination.name,
              })}
            </p>
            <div className="flex flex-wrap gap-3">
              <TrackedLink
                className="ui-inline-action"
                href={appRoutes.biciradar()}
                ctaEvent={{
                  source: 'destination_detail',
                  ctaId: 'open_biciradar',
                  destination: 'biciradar',
                  sourceRole: 'detail',
                  destinationRole: 'utility',
                  transitionKind: 'within_public',
                }}
              >
                {t('destination.detail.noNearby.search')}
              </TrackedLink>
              <TrackedLink
                className="ui-inline-action"
                href={appRoutes.statsEstaciones()}
                ctaEvent={{
                  source: 'destination_detail',
                  ctaId: 'view_stations',
                  destination: 'stats_estaciones',
                  sourceRole: 'detail',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
              >
                {t('destination.detail.noNearby.directory')}
              </TrackedLink>
            </div>
          </div>
        ) : !availabilityDataAvailable || !dataIsCurrent ? (
          <div className="ui-section-card" role="status">
            <h3 className="text-xl font-black text-[var(--foreground)]">
              {t('destination.detail.insufficient.title')}
            </h3>
            <p className="text-sm leading-6 text-[var(--muted)]">
              {t('destination.detail.insufficient.body', { name: destination.name })}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <article className="ui-section-card">
                <p className="stat-label">{t('destination.stat.nearbyStations')}</p>
                <p className="stat-value">
                  {formatInteger(availability.stationCount, locale)}
                </p>
              </article>
              <article className="ui-section-card">
                <p className="stat-label">{t('destination.stat.bikes')}</p>
                <p className="stat-value">
                  {formatInteger(availability.bikesAvailable, locale)}
                </p>
              </article>
              <article className="ui-section-card">
                <p className="stat-label">{t('destination.stat.anchors')}</p>
                <p className="stat-value">
                  {formatInteger(availability.anchorsFree, locale)}
                </p>
              </article>
              <article className="ui-section-card">
                <p className="stat-label">{t('destination.stat.withBoth')}</p>
                <p className="stat-value">
                  {formatInteger(availability.stationsWithBoth, locale)}
                </p>
              </article>
            </div>

            {nearestStation ? (
              <section className="ui-section-card" aria-labelledby="destination-nearest-heading">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="stat-label">{t('destination.detail.nearest.label')}</p>
                    <h3
                      id="destination-nearest-heading"
                      className="mt-1 text-xl font-black leading-tight text-[var(--foreground)]"
                    >
                      {nearestStation.name}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      {t('destination.detail.nearest.distance', {
                        distance: formatDestinationDistance(
                          nearestStation.distanceMeters,
                          locale,
                        ),
                      })}
                    </p>
                  </div>
                  {hasStationAvailabilityData(nearestStation) ? (
                    <StationStatusBadge station={nearestStation} locale={locale} />
                  ) : null}
                </div>
                <StationQuickFacts station={nearestStation} locale={locale} />
                <div className="flex flex-wrap gap-3">
                  <TrackedLink
                    className="ui-inline-action"
                    href={appRoutes.stationDetail(nearestStation.id)}
                    entitySelectEvent={{
                      source: 'destination_nearest_station',
                      entityType: 'station',
                      module: 'destination_nearest_station',
                    }}
                  >
                    {t('destination.detail.nearest.link')}
                  </TrackedLink>
                </div>
              </section>
            ) : null}

            {alternatives.length > 0 ? (
              <section className="ui-section-card" aria-labelledby="destination-alternatives-heading">
                <h3
                  id="destination-alternatives-heading"
                  className="text-xl font-black text-[var(--foreground)]"
                >
                  {t('destination.detail.alternatives.title')}
                </h3>
                <p className="text-sm leading-6 text-[var(--muted)]">
                  {t('destination.detail.alternatives.intro')}
                </p>
                <div className="grid gap-3 md:grid-cols-3">
                  {alternatives.map((station) => (
                    <TrackedLink
                      key={station.id}
                      className="ui-metric-card block"
                      href={appRoutes.stationDetail(station.id)}
                      entitySelectEvent={{
                        source: 'destination_alternatives',
                        entityType: 'station',
                        module: 'destination_alternatives',
                      }}
                    >
                      <p className="font-semibold text-[var(--foreground)]">{station.name}</p>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {t('destination.detail.alternatives.item', {
                          distance: formatDestinationDistance(
                            station.distanceMeters,
                            locale,
                          ),
                          bikes: formatStationValue(station.bikesAvailable, locale),
                          anchors: formatStationValue(station.anchorsFree, locale),
                        })}
                      </p>
                      {hasStationAvailabilityData(station) ? (
                        <div className="mt-2">
                          <StationStatusBadge station={station} locale={locale} />
                        </div>
                      ) : null}
                    </TrackedLink>
                  ))}
                </div>
              </section>
            ) : null}

            <section className="ui-section-card" aria-labelledby="destination-comparison-heading">
              <h3
                id="destination-comparison-heading"
                className="text-xl font-black text-[var(--foreground)]"
              >
                {t('destination.detail.comparison.title')}
              </h3>
              <div className="space-y-2 text-sm leading-6 text-[var(--muted)]">
                <p>{comparisonIntro}</p>
                <p>
                  {bikesComparison} {anchorsComparison} {averageDistanceComparison}
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {nearbyStations.map((station) => (
                  <TrackedLink
                    key={station.id}
                    className="ui-surface-block ui-surface-block-interactive"
                    href={appRoutes.stationDetail(station.id)}
                    entitySelectEvent={{
                      source: 'destination_station_comparison',
                      entityType: 'station',
                      module: 'destination_station_comparison',
                    }}
                  >
                    <p className="text-sm font-semibold text-[var(--foreground)]">
                      {station.name}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                      {t('destination.detail.comparison.station', {
                        distance: formatDestinationDistance(
                          station.distanceMeters,
                          locale,
                        ),
                        bikes: formatStationValue(station.bikesAvailable, locale),
                        anchors: formatStationValue(station.anchorsFree, locale),
                        capacity: formatStationValue(station.capacity, locale),
                      })}
                    </p>
                  </TrackedLink>
                ))}
              </div>
            </section>
          </>
        )}
      </section>

      {hasStationContext && nearbyStations.length > 0 ? (
        <section className="ui-section-card" aria-labelledby="destination-best-times-heading">
          <h2
            id="destination-best-times-heading"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {t('destination.detail.bestTimes.title')}
          </h2>
          {bestTimesDataState === 'ok' ||
          bestTimesDataState === 'partial' ||
          bestTimesDataState === 'provisional' ? (
            <>
              {bestTimesDataState !== 'ok' ? (
                <DataStateNotice
                  className="mb-3"
                  compact
                  locale={locale}
                  state={bestTimesDataState}
                  subject={t('destination.detail.bestTimes.title')}
                />
              ) : null}
              <p className="text-sm leading-6 text-[var(--muted)]">
                {t('destination.detail.bestTimes.intro')}
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="ui-surface-block">
                  <p className="text-sm font-semibold text-[var(--foreground)]">
                    {t('destination.detail.bestTimes.bikesTitle')}
                  </p>
                  <ul className="mt-2 space-y-1 text-sm text-[var(--muted)]">
                    {bestTimes.bestForBikes.map((slot) => (
                      <li key={`bikes-${slot.hour}`}>
                        {t('destination.detail.bestTimes.bikesItem', {
                          hours: formatHourRange(slot.hour),
                          avg: formatDecimal(slot.avgBikes, locale),
                        })}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="ui-surface-block">
                  <p className="text-sm font-semibold text-[var(--foreground)]">
                    {t('destination.detail.bestTimes.anchorsTitle')}
                  </p>
                  <ul className="mt-2 space-y-1 text-sm text-[var(--muted)]">
                    {bestTimes.bestForAnchors.map((slot) => (
                      <li key={`anchors-${slot.hour}`}>
                        {t('destination.detail.bestTimes.anchorsItem', {
                          hours: formatHourRange(slot.hour),
                          avg: formatDecimal(slot.avgAnchors, locale),
                        })}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          ) : bestTimesDataState === 'insufficient' ? (
            <DataStateNotice
              className="mt-4"
              compact
              locale={locale}
              state="insufficient"
              subject={t('destination.detail.bestTimes.title')}
            />
          ) : (
            <p className="text-sm leading-6 text-[var(--muted)]">
              {t('destination.detail.bestTimes.empty', { name: destination.name })}
            </p>
          )}
        </section>
      ) : null}

      {hasStationContext && nearbyStations.length > 0 ? (
        <section className="ui-section-card" aria-labelledby="destination-history-heading">
          <h2
            id="destination-history-heading"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {t('destination.detail.history.title')}
          </h2>
          {historyDataState === 'ok' ||
          historyDataState === 'partial' ||
          historyDataState === 'provisional' ? (
            <>
              {historyDataState !== 'ok' ? (
                <DataStateNotice
                  className="mb-3"
                  compact
                  locale={locale}
                  state={historyDataState}
                  subject={t('destination.detail.history.title')}
                />
              ) : null}
              <p className="text-sm leading-6 text-[var(--muted)]">
                {t(
                  history.days === 1
                    ? 'destination.detail.history.intro.one'
                    : 'destination.detail.history.intro.other',
                  {
                    days: formatInteger(history.days, locale),
                    range: historyRange,
                  },
                )}
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="ui-surface-block">
                  <p className="stat-label">{t('destination.detail.history.demand')}</p>
                  <p className="stat-value">
                    {formatDecimal(history.averageDailyDemand, locale)}
                  </p>
                </div>
                <div className="ui-surface-block">
                  <p className="stat-label">{t('destination.detail.history.occupancy')}</p>
                  <p className="stat-value">{formatPercent(history.averageOccupancy)}</p>
                </div>
                <div className="ui-surface-block">
                  <p className="stat-label">{t('destination.detail.history.days')}</p>
                  <p className="stat-value">{formatInteger(history.days, locale)}</p>
                </div>
                <div className="ui-surface-block">
                  <p className="stat-label">{t('destination.detail.history.samples')}</p>
                  <p className="stat-value">{formatInteger(history.sampleCount, locale)}</p>
                </div>
              </div>
            </>
          ) : historyDataState === 'insufficient' ? (
            <DataStateNotice
              className="mt-4"
              compact
              locale={locale}
              state="insufficient"
              subject={t('destination.detail.history.title')}
            />
          ) : (
            <p className="text-sm leading-6 text-[var(--muted)]">
              {t('destination.detail.history.empty', { name: destination.name })}
            </p>
          )}
        </section>
      ) : null}

      <section className="ui-section-card" aria-labelledby="destination-map-heading">
        <h2
          id="destination-map-heading"
          className="text-xl font-black text-[var(--foreground)]"
        >
          {t('destination.detail.map.title')}
        </h2>
        <p className="text-sm leading-6 text-[var(--muted)]">
          {t('destination.detail.map.intro', { name: destination.name })}
        </p>
        <div className="flex flex-wrap gap-3">
          <TrackedAnchor
            className="ui-inline-action"
            href={mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            ctaEvent={{
              source: 'destination_detail',
              ctaId: 'open_osm_map',
              destination: 'openstreetmap',
              isExternal: true,
              sourceRole: 'detail',
              destinationRole: 'utility',
              transitionKind: 'external',
            }}
          >
            {t('destination.detail.map.open')}
          </TrackedAnchor>
          <TrackedLink
            className="ui-primary-button"
            href={appRoutes.biciradar()}
            ctaEvent={{
              source: 'destination_detail',
              ctaId: 'open_biciradar',
              destination: 'biciradar',
              sourceRole: 'detail',
              destinationRole: 'utility',
              transitionKind: 'within_public',
            }}
          >
            {t('destination.action.openBiciradar')}
          </TrackedLink>
        </div>
        <p className="text-xs leading-5 text-[var(--muted)]">
          {t('destination.detail.map.coordinates', {
            lat: destination.lat.toFixed(5),
            lon: destination.lon.toFixed(5),
            sourceNote: destination.sourceNote,
          })}
        </p>
      </section>

      <section className="ui-section-card" aria-labelledby="destination-faq-heading">
        <h2
          id="destination-faq-heading"
          className="text-xl font-black text-[var(--foreground)]"
        >
          {t('destination.detail.faq.title', { name: destination.name })}
        </h2>
        <div className="grid gap-3">
          {faqItems.map((item) => (
            <details key={item.question} className="ui-surface-block">
              <summary className="cursor-pointer text-sm font-semibold text-[var(--foreground)]">
                {item.question}
              </summary>
              <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      {otherDestinations.length > 0 ? (
        <section className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('destination.detail.other.title')}
          </h2>
          <div className="flex flex-wrap gap-2">
            {otherDestinations.map((item) => (
              <TrackedLink
                key={item.slug}
                className="ui-inline-action"
                href={destinationPath(item.slug)}
                ctaEvent={{
                  source: 'destination_detail',
                  ctaId: 'other_destination',
                  destination: 'destination_detail',
                  sourceRole: 'detail',
                  destinationRole: 'detail',
                  transitionKind: 'within_public',
                }}
              >
                {item.name}
              </TrackedLink>
            ))}
          </div>
        </section>
      ) : null}
    </PageShell>
  );
}
