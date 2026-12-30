import { createFileRoute } from '@tanstack/react-router';
import { PageShell } from '@/components/layout/page-shell';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import {
  destinationPath,
  destinationsPath,
  formatDestinationDistance,
  isDestinationDataStateCurrent,
} from '@/lib/destinations';
import { formatInteger } from '@/lib/format';
import { isDestinationsHubIndexable } from '@/lib/growth-indexability';
import {
  createDestinationTranslator,
  formatDestinationDateTimeLabel,
} from '@/lib/i18n/destinations';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { localizedUrl } from '@/lib/i18n/seo';
import { useT } from '@/lib/i18n/use-locale';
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
import { getDestinationsIndexData } from '@/server-functions/destinations';
import { resolveDestinationFreshnessState } from '@/app/destinos/_components/destination-data-state';

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/destinos/')({
  loader: ({ context }: { context?: { locale?: Locale } }) =>
    getDestinationsIndexData({ data: { locale: context?.locale ?? DEFAULT_LOCALE } }),
  head: ({ loaderData, match }) => {
    const locale = resolveRouteLocale(match);
    const t = createDestinationTranslator(locale);
    const city = getCityName();
    const system = getSystemName();
    const brand = getBrandName();
    const indexable = Boolean(
      loaderData &&
        isDestinationsHubIndexable(loaderData.items.map((item) => item.destination)),
    );
    return buildSeoHead({
      title: t('destination.index.seo.title', { system, city, brand }),
      description: t('destination.index.seo.description', { system, city, brand }),
      path: destinationsPath(),
      locale,
      robots: indexable ? undefined : 'noindex, follow',
      socialImagePath: getDefaultSocialImagePath(),
    });
  },
  errorComponent: DestinationsErrorPage,
  component: DestinationsIndexPage,
});

function DestinationsErrorPage({ error }: { error: unknown }) {
  const { locale } = useT();
  const t = createDestinationTranslator(locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.destinations.index" />
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('destination.index.error.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black text-[var(--foreground)]">
          {t('destination.index.error.title')}
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)]">
          {t('destination.index.error.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink
            className="ui-primary-button"
            href={appRoutes.biciradar()}
            ctaEvent={{
              source: 'destinations_error',
              ctaId: 'open_biciradar',
              destination: 'biciradar',
              sourceRole: 'hub',
              destinationRole: 'utility',
              transitionKind: 'within_public',
            }}
          >
            {t('destination.index.error.primary')}
          </TrackedLink>
          <TrackedLink
            className="ui-inline-action"
            href={appRoutes.statsEstaciones()}
            ctaEvent={{
              source: 'destinations_error',
              ctaId: 'view_stations',
              destination: 'stats_estaciones',
              sourceRole: 'hub',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('destination.index.error.secondary')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

function DestinationsIndexPage() {
  const data = Route.useLoaderData();
  const { locale } = useT();
  const t = createDestinationTranslator(locale);
  const city = getCityName();
  const system = getSystemName();
  const dataIsCurrent = isDestinationDataStateCurrent(data.dataState);
  const dataIsStale =
    data.dataState === 'stale' || data.dataState === 'provisional';
  const displayState = resolveDestinationFreshnessState(data.dataState);
  const stationDataUnavailable =
    !data.stationDataAvailable ||
    data.dataState === 'error' ||
    data.dataState === 'no_coverage' ||
    data.dataState === 'loading' ||
    data.dataState === 'empty' ||
    data.dataState === 'insufficient';
  const recordedAtSuffix = data.recordedAt
    ? dataIsStale
      ? t('destination.recordedAt.suffix.stale')
      : dataIsCurrent
        ? ''
        : t('destination.recordedAt.suffix.other')
    : '';
  const breadcrumbs = createRootBreadcrumbs({
    label: t('destination.breadcrumb.index'),
    href: destinationsPath(),
  }).map((item, index) =>
    index === 0 ? { ...item, label: t('destination.breadcrumb.home') } : item,
  );
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs, locale),
      {
        '@type': 'CollectionPage',
        name: t('destination.index.ld.name', { system, city }),
        description: dataIsCurrent
          ? t('destination.index.ld.description.current', { system, city })
          : dataIsStale
            ? t('destination.index.ld.description.stale', { system, city })
            : t('destination.index.ld.description.other', { system, city }),
        url: localizedUrl(destinationsPath(), locale),
        inLanguage: locale,
      },
      buildItemListStructuredData(
        t('destination.index.ld.name', { system, city }),
        data.items.map((item) => ({
          name: item.destination.name,
          url: localizedUrl(destinationPath(item.destination.slug), locale),
        })),
      ),
    ],
  };

  return (
    <PageShell>
      <PublicPageViewTracker
        pageType="destination_hub"
        template="destinations_index"
        pageSlug="destinos"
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
          {t('destination.index.hero.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          {t('destination.index.hero.title', { system, city })}
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
          {dataIsCurrent
            ? t('destination.index.hero.intro.current', { system })
            : t('destination.index.hero.intro.other', { system })}
        </p>
        <div className="flex flex-wrap gap-3">
          <TrackedLink
            className="ui-primary-button"
            href={appRoutes.biciradar()}
            ctaEvent={{
              source: 'destinations_index',
              ctaId: 'open_biciradar',
              destination: 'biciradar',
              sourceRole: 'hub',
              destinationRole: 'utility',
              transitionKind: 'within_public',
            }}
          >
            {t('destination.action.openBiciradar')}
          </TrackedLink>
          <TrackedLink
            className="ui-inline-action"
            href={appRoutes.statsEstaciones()}
            ctaEvent={{
              source: 'destinations_index',
              ctaId: 'view_stations',
              destination: 'stats_estaciones',
              sourceRole: 'hub',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('destination.index.viewAllStations')}
          </TrackedLink>
        </div>
      </header>

      {data.recordedAt ? (
        <p className="mb-3 text-xs text-[var(--muted)]">
          {t('destination.recordedAt', {
            date: formatDestinationDateTimeLabel(data.recordedAt, locale),
            suffix: recordedAtSuffix,
          })}
        </p>
      ) : null}

      {displayState === 'provisional' ? (
        <DataStateNotice
          state="provisional"
          subject={t('destination.dataState.subject')}
          description={t('destination.dataState.staleNotice.body', { datePart: '' })}
          href={appRoutes.status()}
          actionLabel={t('destination.dataState.action')}
          locale={locale}
          className="mb-4"
        />
      ) : null}

      {displayState === 'partial' ? (
        <DataStateNotice
          state="partial"
          subject={t('destination.dataState.subject')}
          description={t('destination.dataState.partialNotice.body')}
          href={appRoutes.status()}
          actionLabel={t('destination.dataState.action')}
          locale={locale}
          className="mb-4"
        />
      ) : null}

      {displayState === 'insufficient' ? (
        <DataStateNotice
          state="insufficient"
          subject={t('destination.dataState.subject')}
          href={appRoutes.status()}
          actionLabel={t('destination.dataState.action')}
          locale={locale}
          className="mb-4"
        />
      ) : null}

      {stationDataUnavailable ? (
        <section className="ui-section-card" role="status">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('destination.index.unavailable.title')}
          </h2>
          <p className="text-sm leading-6 text-[var(--muted)]">
            {t('destination.index.unavailable.body')}
          </p>
          <div>
            <TrackedLink
              className="ui-inline-action"
              href={appRoutes.status()}
              ctaEvent={{
                source: 'destinations_index',
                ctaId: 'view_status',
                destination: 'status',
                sourceRole: 'hub',
                destinationRole: 'utility',
                transitionKind: 'within_public',
              }}
            >
              {t('destination.viewSystemStatus')}
            </TrackedLink>
          </div>
        </section>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2">
        {data.items.map((item) => {
          const { destination, availability, nearestStation, recordedAt, dataState } = item;
          const itemIsStale = dataState === 'stale' || dataState === 'provisional';
          const itemIsCurrent = isDestinationDataStateCurrent(dataState);
          const itemUnavailable =
            stationDataUnavailable ||
            dataState === 'error' ||
            dataState === 'no_coverage' ||
            dataState === 'loading' ||
            dataState === 'empty' ||
            dataState === 'insufficient';
          const staleReference = nearestStation
            ? t('destination.index.card.stale.reference', {
                stationName: nearestStation.name,
                distance: formatDestinationDistance(nearestStation.distanceMeters, locale),
              })
            : '';
          const staleDateLabel = recordedAt
            ? formatDestinationDateTimeLabel(recordedAt, locale)
            : t('destination.index.card.stale.invalidDate');
          return (
            <article key={destination.slug} className="ui-section-card">
              <div className="flex flex-wrap items-center gap-2">
                <span className="ui-chip">{destination.categoryLabel}</span>
                {destination.districtName ? (
                  <span className="ui-chip">{destination.districtName}</span>
                ) : null}
              </div>
              <div>
                <h2 className="text-xl font-black leading-tight text-[var(--foreground)]">
                  {destination.name}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                  {destination.description}
                </p>
              </div>
              {itemIsStale && !stationDataUnavailable ? (
                <div className="ui-surface-block">
                  <p className="text-sm font-semibold text-[var(--foreground)]">
                    {t('destination.index.card.stale.title')}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                    {t('destination.index.card.stale.body', {
                      reference: staleReference,
                      date: staleDateLabel,
                    })}
                  </p>
                </div>
              ) : itemUnavailable || !itemIsCurrent ? (
                <p className="ui-surface-block text-xs leading-5 text-[var(--muted)]">
                  {t('destination.index.card.unavailable')}
                </p>
              ) : nearestStation ? (
                <div className="ui-surface-block">
                  <p className="text-sm font-semibold text-[var(--foreground)]">
                    {nearestStation.name}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                    {t(
                      availability.stationCount === 1
                        ? 'destination.index.card.summary.one'
                        : 'destination.index.card.summary.other',
                      {
                        distance: formatDestinationDistance(
                          nearestStation.distanceMeters,
                          locale,
                        ),
                        count: formatInteger(availability.stationCount, locale),
                        radius: destination.searchRadius,
                        bikes: formatInteger(availability.bikesAvailable, locale),
                        anchors: formatInteger(availability.anchorsFree, locale),
                      },
                    )}
                  </p>
                </div>
              ) : (
                <p className="ui-surface-block text-xs leading-5 text-[var(--muted)]">
                  {t('destination.index.card.noStations', {
                    radius: destination.searchRadius,
                  })}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <TrackedLink
                  className="ui-inline-action"
                  href={destinationPath(destination.slug)}
                  ctaEvent={{
                    source: 'destinations_index',
                    ctaId: 'open_destination',
                    destination: 'destination_detail',
                    sourceRole: 'hub',
                    destinationRole: 'detail',
                    transitionKind: 'within_public',
                  }}
                >
                  {t('destination.index.card.detailLink', { name: destination.name })}
                </TrackedLink>
              </div>
            </article>
          );
        })}
      </section>

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">
          {t('destination.index.guide.title')}
        </h2>
        <div className="space-y-3 text-sm leading-6 text-[var(--muted)]">
          <p>{t('destination.index.guide.p1', { system })}</p>
          <p>{t('destination.index.guide.p2')}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <TrackedLink
            className="ui-inline-action"
            href={appRoutes.statsEstaciones()}
            ctaEvent={{
              source: 'destinations_index',
              ctaId: 'browse_stations',
              destination: 'stats_estaciones',
              sourceRole: 'hub',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('destination.index.guide.explore')}
          </TrackedLink>
          <TrackedLink
            className="ui-inline-action"
            href={appRoutes.statsBarrios()}
            ctaEvent={{
              source: 'destinations_index',
              ctaId: 'browse_districts',
              destination: 'stats_barrios',
              sourceRole: 'hub',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('destination.index.guide.districts')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}
