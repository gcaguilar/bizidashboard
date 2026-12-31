import { createFileRoute, notFound } from '@tanstack/react-router'
import { PageShell } from '@/components/layout/page-shell'
import { InteriorHeader, RelatedContent } from '@/components/layout/interior'
import { StationFavoriteButton } from '@/components/StationFavoriteButton'
import { TrackedAnchor } from '@/app/_components/TrackedAnchor'
import { TrackedLink } from '@/app/_components/TrackedLink'
import { ShareButton } from '@/app/_components/ShareButton'
import { StationCurrentStatus } from '@/app/estadisticas/estaciones/_components/StationCurrentStatus'
import { StationPredictionCard } from '@/app/estadisticas/estaciones/_components/StationPredictionCard'
import { StationLocalMap } from '@/app/estadisticas/estaciones/_components/StationLocalMap'
import { StationAlternatives } from '@/app/estadisticas/estaciones/_components/StationAlternatives'
import { StationBestTime } from '@/app/estadisticas/estaciones/_components/StationBestTime'
import { StationReliabilityCard } from '@/app/estadisticas/estaciones/_components/StationReliabilityCard'
import { StationDistrictComparison } from '@/app/estadisticas/estaciones/_components/StationDistrictComparison'
import { StationDetailSkeleton } from '@/app/estadisticas/estaciones/_components/StationDetailSkeleton'
import { buildBreadcrumbStructuredData, createStationBreadcrumb } from '@/lib/breadcrumbs'
import { formatHourRange, formatPercent } from '@/lib/format'
import { appRoutes } from '@/lib/routes'
import { getPublicStationPageData } from '@/server-functions/seo-details'
import { toJsonLdScript } from '@/lib/structured-data'
import { RouteErrorReporter } from '@/lib/route-error-reporting'
import {
  destinationPath,
  findDestinationsForStation,
  formatDestinationDistance,
  listLocalizedDestinations,
} from '@/lib/destinations'
import { DayType } from '@/analytics/types'
import { localizeInsight } from '@/lib/i18n/insights'
import { localizeStructuredData, localizedUrl } from '@/lib/i18n/seo'
import { localizePath, localizePathname } from '@/lib/i18n/locales'
import { translate, type Translator } from '@/lib/i18n/messages'
import { useT } from '@/lib/i18n/use-locale'
import { buildSeoHead, DEFAULT_ROBOTS } from '@/lib/seo-head'
import {
  getStationDirectionsUrl,
  getStationOpenStreetMapUrl,
  resolveStationPublicIdentity,
} from '@/lib/station-detail'

function describeOccupancyDelta(delta: number, t: Translator): string {
  const difference = Math.abs(delta)
  if (difference < 0.05) return t('station.occupancy.nearAverage')
  return delta > 0 ? t('station.occupancy.aboveAverage') : t('station.occupancy.belowAverage')
}

function describeDayType(dayType: string | null | undefined, t: Translator): string {
  switch (dayType) {
    case DayType.WEEKDAY:
      return t('station.dayType.weekday')
    case DayType.WEEKEND:
      return t('station.dayType.weekend')
    default:
      return t('station.dayType.unknown')
  }
}

export function resolveStationNearbyDestinations(
  station: { lat: number; lon: number },
  locale: 'es' | 'en',
  limit = 3,
) {
  const localizedDestinations = new Map(
    listLocalizedDestinations(locale).map((destination) => [destination.slug, destination]),
  );
  return findDestinationsForStation(station, { limit }).map((match) => ({
    ...match,
    destination: localizedDestinations.get(match.destination.slug) ?? match.destination,
  }));
}

export const Route = createFileRoute('/estadisticas/estaciones/$stationId')({
  // Una estación fuera de catálogo no es un 200 con estado vacío: lanzamos
  // `notFound` para que el SSR responda 404 a crawlers y motores de búsqueda,
  // y `notFoundComponent` conserva la ficha amable para la persona usuaria.
  loader: async ({ params }) => {
    const data = await getPublicStationPageData({ data: params.stationId })
    if (!data) throw notFound()
    return data
  },
  pendingComponent: StationDetailSkeleton,
  notFoundComponent: StationNotFoundPage,
  head: ({ params, loaderData, match }) => {
    const locale = match.context.locale
    const id = params.stationId ?? ''
    const stationPath = appRoutes.stationDetail(id)
    const stationName = loaderData?.summary?.station?.name ?? id
    const title = translate(locale, 'station.seo.title', { name: stationName })
    const description = translate(locale, 'station.seo.description', { name: stationName })
    const robots = loaderData
      ? loaderData.indexable === false
        ? 'noindex, follow'
        : DEFAULT_ROBOTS
      : 'noindex, follow'
    return buildSeoHead({
      title,
      description,
      path: stationPath,
      locale,
      robots,
      socialImagePath: appRoutes.api.ogStation(id),
      ogType: 'website',
    })
  },
  errorComponent: StationErrorPage,
  component: StationPage,
})

function StationErrorPage({ error }: { error: unknown }) {
  const { t } = useT()
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.stats.station" />
      <InteriorHeader
        title={t('station.error.title')}
        description={
          <>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {t('station.error.eyebrow')}
            </p>
            <p className="mt-2">{t('station.error.body')}</p>
          </>
        }
        actions={
          <>
            <TrackedLink className="ui-primary-button" href={appRoutes.statsEstaciones()}>
              {t('station.error.viewStations')}
            </TrackedLink>
            <TrackedLink className="ui-inline-action" href={appRoutes.status()}>
              {t('station.error.viewStatus')}
            </TrackedLink>
          </>
        }
      />
    </PageShell>
  )
}

function StationNotFoundPage() {
  const { stationId } = Route.useParams()
  const { t } = useT()

  return (
    <PageShell>
      <InteriorHeader
        title={t('station.notFound.title', { id: stationId })}
        description={
          <>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {t('station.notFound.eyebrow')}
            </p>
            <p className="mt-2">{t('station.notFound.body')}</p>
          </>
        }
        actions={
          <TrackedLink
            className="ui-inline-action"
            href={appRoutes.statsEstaciones()}
            ctaEvent={{
              source: 'station_not_found',
              ctaId: 'back_to_stations',
              destination: 'stats_estaciones',
              sourceRole: 'hub',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('station.notFound.viewAll')}
          </TrackedLink>
        }
      />
    </PageShell>
  )
}

function StationPage() {
  const data = Route.useLoaderData()
  const { locale, t } = useT()

  const { summary, relatedStations, relatedInsights, reliability } = data
  const station = summary.station
  const stationIdentity = resolveStationPublicIdentity(station)
  const nearbyDestinations = resolveStationNearbyDestinations(station, locale)
  const occupancyDelta = summary.currentOccupancy - summary.cityAverageOccupancy
  const next30Point = data.predictions.predictions.find((p) => p.horizonMinutes === 30)
  const next30 = next30Point?.predictedBikesAvailable ?? null
  const nameParams = { name: station.name, bikes: station.bikesAvailable, anchors: station.anchorsFree }
  const actionableMessage = station.bikesAvailable <= 0
    ? t('station.action.empty', nameParams)
    : station.anchorsFree <= 0
      ? t('station.action.full', nameParams)
      : (next30 !== null && next30 >= station.capacity * 0.5)
        ? t('station.action.good', nameParams)
        : t('station.action.default', nameParams)
  const occupancyDeltaDescription = describeOccupancyDelta(occupancyDelta, t)
  const highSlot = data.highOccupancySlots[0]
  const lowSlot = data.lowOccupancySlots[0]
  const directionsUrl = getStationDirectionsUrl(station.lat, station.lon)
  const osmUrl = getStationOpenStreetMapUrl(station.lat, station.lon)
  const compareHref = localizePath(
    appRoutes.compare({
      dimension: 'stations',
      left: station.id,
      right: relatedStations[0]?.station.id ?? null,
    }),
    locale,
  )
  const faqItems = [
    {
      question: t('station.faq.easyBike.question'),
      answer: highSlot
        ? t('station.faq.easyBike.answer', { dayType: describeDayType(highSlot.dayType, t), hours: formatHourRange(highSlot.hour), percent: formatPercent(highSlot.occupancyAvg) })
        : t('station.faq.easyBike.none'),
    },
    {
      question: t('station.faq.easyDock.question'),
      answer: lowSlot
        ? t('station.faq.easyDock.answer', { dayType: describeDayType(lowSlot.dayType, t), hours: formatHourRange(lowSlot.hour), percent: formatPercent(lowSlot.occupancyAvg) })
        : t('station.faq.easyDock.none'),
    },
    {
      question: t('station.faq.average.question'),
      answer: t('station.faq.average.answer', { delta: occupancyDeltaDescription, current: formatPercent(summary.currentOccupancy), average: formatPercent(summary.cityAverageOccupancy) }),
    },
  ]
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: t('station.ld.name', { name: station.name }), description: t('station.ld.description', { name: station.name }), url: localizedUrl(appRoutes.stationDetail(station.id), locale), inLanguage: locale },
      { '@type': 'FAQPage', mainEntity: faqItems.map((item) => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })) },
    ],
  }
  const breadcrumbLabels = ['station.breadcrumb.home', 'station.breadcrumb.stats', 'station.breadcrumb.stations'] as const
  const breadcrumbs = createStationBreadcrumb(
    station.name,
    appRoutes.stationDetail(station.id)
  ).map((item, index) => (index < breadcrumbLabels.length ? { ...item, label: t(breadcrumbLabels[index]) } : item))
  const discoveryLinks = relatedInsights.map(({ monthKey, insight }) => {
    const localized = localizeInsight(insight, locale)
    const [year = '', month = ''] = monthKey.split('-')
    return {
      href: appRoutes.insight(year, month, insight.slug),
      label: localized.title,
      description: `${localized.typeLabel} · ${localized.summary}`,
    }
  })

  return (
    <PageShell>
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: toJsonLdScript(
            localizeStructuredData(
              {
                ...structuredData,
                '@graph': [buildBreadcrumbStructuredData(breadcrumbs, locale), ...structuredData['@graph']],
              },
              locale,
            ),
          ),
        }}
      />
      <InteriorHeader
        title={station.name}
        breadcrumbs={breadcrumbs.map((item) => ({
          label: item.label,
          href: item.href ?? undefined,
        }))}
        description={
          <>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {t('station.hero.eyebrow')}
            </p>
            <p className="mt-2">{t('station.hero.intro')}</p>
          </>
        }
        meta={
          <>
            {stationIdentity.publicNumber ? (
              <span className="ui-chip">
                {t('station.hero.stationNumber', { number: stationIdentity.publicNumber })}
              </span>
            ) : null}
            {summary.districtSlug && data.districtName ? (
              <TrackedLink
                className="ui-chip"
                href={localizePath(appRoutes.districtDetail(summary.districtSlug), locale)}
                ctaEvent={{
                  source: 'station_detail',
                  ctaId: 'view_district',
                  destination: 'district_detail',
                  sourceRole: 'detail',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
              >
                {data.districtName}
              </TrackedLink>
            ) : null}
          </>
        }
        actions={
          <>
            <StationFavoriteButton
              stationId={station.id}
              stationName={station.name}
              source="station_detail"
            />
            <ShareButton
              title={station.name}
              url={localizedUrl(appRoutes.stationDetail(station.id), locale)}
              text={t('station.share.text', { name: station.name })}
              source="station_detail"
              locale={locale}
              entityType="station"
            />
            {directionsUrl ? (
              <TrackedAnchor
                className="ui-inline-action"
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                ctaEvent={{
                  source: 'station_detail',
                  ctaId: 'directions',
                  destination: 'external_map',
                  isExternal: true,
                  sourceRole: 'detail',
                  destinationRole: 'utility',
                  transitionKind: 'external',
                }}
              >
                {t('station.action.directions')}
              </TrackedAnchor>
            ) : null}
            <TrackedLink
              className="ui-primary-button"
              href={compareHref}
              ctaEvent={{
                source: 'station_detail',
                ctaId: 'compare_station',
                destination: 'compare',
                sourceRole: 'detail',
                destinationRole: 'utility',
                transitionKind: 'within_public',
              }}
            >
              {t('station.action.compare')}
            </TrackedLink>
            <TrackedLink
              className="ui-inline-action"
              href={appRoutes.dashboardStation(station.id)}
              ctaEvent={{
                source: 'station_detail',
                ctaId: 'open_dashboard',
                destination: 'dashboard_station',
                entityType: 'station',
                sourceRole: 'detail',
                destinationRole: 'dashboard',
                transitionKind: 'to_dashboard',
              }}
            >
              {t('station.hero.openMap')}
            </TrackedLink>
          </>
        }
      />

      <StationCurrentStatus
        station={station}
        currentOccupancy={summary.currentOccupancy}
        occupancyDeltaDescription={occupancyDeltaDescription}
        actionableMessage={actionableMessage}
        summaryBody={t('station.summary.body', { delta: occupancyDeltaDescription })}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <StationPredictionCard predictions={data.predictions} capacity={station.capacity} />
        <section className="ui-section-card" aria-labelledby="station-map-heading">
          <h2
            id="station-map-heading"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {t('station.map.title')}
          </h2>
          <p className="text-sm leading-6 text-[var(--muted)]">
            {t('station.map.intro')}
          </p>
          <StationLocalMap station={station} alternatives={relatedStations} />
          <div className="flex flex-wrap gap-3">
            <TrackedLink
              className="ui-inline-action"
              href={appRoutes.dashboardStation(station.id)}
              ctaEvent={{
                source: 'station_detail',
                ctaId: 'open_dashboard',
                destination: 'dashboard_station',
                sourceRole: 'detail',
                destinationRole: 'dashboard',
                transitionKind: 'to_dashboard',
              }}
            >
              {t('station.hero.openMap')}
            </TrackedLink>
            {osmUrl ? (
              <TrackedAnchor
                className="ui-inline-action"
                href={osmUrl}
                target="_blank"
                rel="noopener noreferrer"
                ctaEvent={{
                  source: 'station_detail',
                  ctaId: 'open_osm_map',
                  destination: 'openstreetmap',
                  isExternal: true,
                  sourceRole: 'detail',
                  destinationRole: 'utility',
                  transitionKind: 'external',
                }}
              >
                {t('station.map.openOsm')}
              </TrackedAnchor>
            ) : null}
          </div>
        </section>
      </div>

      <StationAlternatives station={station} alternatives={relatedStations} />

      <div className="grid gap-4 lg:grid-cols-2">
        <StationBestTime patterns={data.patterns} peakHours={data.peakHours} />
        <StationReliabilityCard reliability={reliability} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <StationDistrictComparison
            stationMetrics={data.stationMetrics}
            districtName={data.districtName}
            peerMetrics={data.districtPeerMetrics}
          />
        </div>
        <section
          className="ui-section-card"
          aria-labelledby="station-district-heading"
        >
          <h2
            id="station-district-heading"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {t('station.district.title')}
          </h2>
          {summary.districtSlug && data.districtName ? (
            <>
              <p className="text-sm leading-6 text-[var(--muted)]">
                {t('station.district.body', { district: data.districtName })}
              </p>
              <TrackedLink
                className="ui-inline-action self-start"
                href={localizePath(appRoutes.districtDetail(summary.districtSlug), locale)}
                ctaEvent={{
                  source: 'station_detail',
                  ctaId: 'view_district',
                  destination: 'district_detail',
                  sourceRole: 'detail',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
              >
                {t('station.hero.viewDistrict')}
              </TrackedLink>
            </>
          ) : (
            <p className="text-sm leading-6 text-[var(--muted)]">
              {t('station.district.none')}
            </p>
          )}
        </section>
      </div>

      {(data.highOccupancySlots.length > 0 || data.lowOccupancySlots.length > 0) ? (
        <section className="ui-section-card" aria-labelledby="station-slots-heading">
          <h2
            id="station-slots-heading"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {t('station.slots.title')}
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="ui-surface-block">
              <p className="text-sm font-semibold text-[var(--foreground)]">
                {t('station.slots.easyBike')}
              </p>
              {data.highOccupancySlots.map((slot) => (
                <p key={`h-${slot.dayType}-${slot.hour}`} className="mt-1 text-[11px] text-[var(--muted)]">
                  {describeDayType(slot.dayType, t)} · {formatHourRange(slot.hour)} · {formatPercent(slot.occupancyAvg)}
                </p>
              ))}
            </div>
            <div className="ui-surface-block">
              <p className="text-sm font-semibold text-[var(--foreground)]">
                {t('station.slots.easyDock')}
              </p>
              {data.lowOccupancySlots.map((slot) => (
                <p key={`l-${slot.dayType}-${slot.hour}`} className="mt-1 text-[11px] text-[var(--muted)]">
                  {describeDayType(slot.dayType, t)} · {formatHourRange(slot.hour)} · {formatPercent(slot.occupancyAvg)}
                </p>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {nearbyDestinations.length > 0 ? (
        <section className="ui-section-card" aria-labelledby="station-destinations-heading">
          <h2
            id="station-destinations-heading"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {t('station.destinations.title')}
          </h2>
          <p className="text-sm leading-6 text-[var(--muted)]">
            {t('station.destinations.intro')}
          </p>
          <ul className="grid gap-3 md:grid-cols-3">
            {nearbyDestinations.map(({ destination, distanceMeters }) => (
              <li key={destination.slug} className="min-w-0">
                <TrackedLink
                  className="ui-metric-card ui-surface-block-interactive block h-full"
                  href={localizePathname(destinationPath(destination.slug), locale)}
                  ctaEvent={{
                    source: 'station_destinations',
                    ctaId: 'open_destination',
                    destination: 'destination_detail',
                    sourceRole: 'detail',
                    destinationRole: 'detail',
                    transitionKind: 'within_public',
                  }}
                >
                  <span className="block font-semibold text-[var(--foreground)]">
                    {destination.name}
                  </span>
                  <span className="mt-1 block text-xs text-[var(--muted)]">
                    {t('station.destinations.distance', {
                      distance: formatDestinationDistance(distanceMeters, locale),
                    })}
                  </span>
                </TrackedLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <RelatedContent
        title={t('station.discoveries.title')}
        links={discoveryLinks}
      />
    </PageShell>
  )
}
