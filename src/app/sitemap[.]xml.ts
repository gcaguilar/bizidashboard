import { createFileRoute } from '@tanstack/react-router'
import { fetchCachedMonthlyDemandCurve } from '@/lib/analytics-series'
import { fetchAvailableDataMonths } from '@/lib/api'
import { isValidMonthKey, REPORT_MONTHS_WINDOW } from '@/lib/months'
import { appRoutes, getIndexablePublicRouteRegistry } from '@/lib/routes'
import { destinationPath, type Destination } from '@/lib/destinations'
import {
  getCityEventPath,
  getCityEventYearPath,
  getCityEvents,
  type CityEvent,
} from '@/lib/city-events'
import {
  getIndexableCityEventYears,
  getIndexableCityEvents,
  getIndexableDestinations,
  isCityEventsHubIndexable,
  isDestinationsHubIndexable,
} from '@/lib/growth-indexability'
import { getCachedPublicInsights } from '@/lib/insights/catalog'
import { isGrowthCity } from '@/lib/growth-city'
import { getDistrictSeoRows } from '@/lib/seo-districts'
import { getStationSeoRows } from '@/lib/seo-stations'
import { getRobotsBaseUrl } from '@/lib/site'
import { renderSitemapUrlEntry, SITEMAP_URLSET_OPEN, withEnglishAlternates } from '@/lib/i18n/sitemap'

type SitemapEntry = {
  href: string
  lastModified?: string
  changeFrequency: string
  priority: number
}

/** Un informe cerrado se sella al terminar el mes; el mes en curso usa "ahora". */
function reportLastModified(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const monthEnd = new Date(Date.UTC(year, monthNumber, 1))
  const now = new Date()

  return (monthEnd > now ? now : monthEnd).toISOString()
}

function dedupeEntries(entries: SitemapEntry[]): SitemapEntry[] {
  const seen = new Set<string>()
  const uniqueEntries: SitemapEntry[] = []

  for (const entry of entries) {
    if (seen.has(entry.href)) {
      continue
    }

    seen.add(entry.href)
    uniqueEntries.push(entry)
  }

  return uniqueEntries
}

type GrowthSitemapContext = {
  destinations: Destination[]
  events: CityEvent[]
}

function getGrowthSitemapContext(): GrowthSitemapContext {
  if (!isGrowthCity()) {
    return { destinations: [], events: [] }
  }
  return {
    destinations: getIndexableDestinations(),
    events: getCityEvents(),
  }
}

function getIndexableRegistryEntries(
  context: GrowthSitemapContext,
  options: { includeInsights: boolean },
): SitemapEntry[] {
  const destinationsHubIndexable = isDestinationsHubIndexable(context.destinations)
  const eventsHubIndexable = isCityEventsHubIndexable(context.events)
  return getIndexablePublicRouteRegistry()
    .filter((entry) => {
      if (entry.href === appRoutes.insights()) {
        return options.includeInsights
      }
      if (entry.href === appRoutes.destinations()) {
        return destinationsHubIndexable
      }
      if (entry.href === appRoutes.events()) {
        return eventsHubIndexable
      }
      return true
    })
    .map((entry) => ({
      href: entry.href,
      changeFrequency: entry.sitemap.changeFrequency,
      priority: entry.sitemap.priority,
    }))
}

/**
 * Destinos y eventos se resuelven con su catálogo editorial local: no consultan
 * disponibilidad en vivo ni históricos por URL, así que también son válidos
 * en el sitemap estático de respaldo.
 */
function buildGrowthDetailEntries(context: GrowthSitemapContext): SitemapEntry[] {
  return [
    ...context.destinations.map((destination) => ({
      href: destinationPath(destination.slug),
      changeFrequency: 'daily',
      priority: 0.74,
    })),
    ...getIndexableCityEventYears(context.events).map((year) => ({
      href: getCityEventYearPath(year),
      changeFrequency: 'weekly',
      priority: 0.66,
    })),
    ...getIndexableCityEvents(context.events).map((event) => ({
      href: getCityEventPath(event.year, event.slug),
      changeFrequency: 'monthly',
      priority: 0.64,
    })),
  ]
}

function buildStaticSitemapXml(): string {
  const siteUrl = getRobotsBaseUrl()
  const context = getGrowthSitemapContext()
  const urls = withEnglishAlternates([
    ...getIndexableRegistryEntries(context, { includeInsights: false }),
    ...buildGrowthDetailEntries(context),
  ])
    .map((entry) => renderSitemapUrlEntry(entry, siteUrl))
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
${SITEMAP_URLSET_OPEN}
${urls}
</urlset>
`
}

async function buildSitemapXml(): Promise<string> {
  const siteUrl = getRobotsBaseUrl()
  const [monthsResponse, monthlySeries, districts, stations, insightsCatalog] = await Promise.all([
    fetchAvailableDataMonths().catch((error) => {
      console.error('[sitemap.xml] fetchAvailableDataMonths failed:', error)
      return { months: [] }
    }),
    fetchCachedMonthlyDemandCurve(REPORT_MONTHS_WINDOW).catch((error) => {
      console.error('[sitemap.xml] fetchCachedMonthlyDemandCurve failed:', error)
      return []
    }),
    getDistrictSeoRows().catch((error) => {
      console.error('[sitemap.xml] getDistrictSeoRows failed:', error)
      return []
    }),
    getStationSeoRows().catch((error) => {
      console.error('[sitemap.xml] getStationSeoRows failed:', error)
      return []
    }),
    getCachedPublicInsights().catch((error) => {
      console.error('[sitemap.xml] getCachedPublicInsights failed:', error)
      return null
    }),
  ])
  const validMonths = Array.from(
    new Set(
      [
        ...(monthsResponse.months ?? []),
        ...monthlySeries.map((row) => row.monthKey),
      ].filter(isValidMonthKey)
    )
  ).sort((left, right) => right.localeCompare(left, 'es'))

  const growthContext = getGrowthSitemapContext()
  const entries = dedupeEntries(withEnglishAlternates([
    ...getIndexableRegistryEntries(growthContext, {
      includeInsights: Boolean(insightsCatalog?.insights.length),
    }),
    ...validMonths.map((month) => ({
      href: appRoutes.reportMonth(month),
      lastModified: reportLastModified(month),
      changeFrequency: 'monthly',
      priority: 0.74,
    })),
    ...districts
      .filter((district) => district.stationCount > 0 && district.topStations.length > 0)
      .map((district) => ({
        href: `/estadisticas/barrios/${district.slug}`,
        changeFrequency: 'daily',
        priority: 0.68,
      })),
    ...stations
      .filter((station) => station.indexability.includeInSitemap)
      .map((station) => ({
        href: `/estadisticas/estaciones/${station.station.id}`,
        ...(station.station.recordedAt ? { lastModified: station.station.recordedAt } : {}),
        changeFrequency: 'hourly',
        priority: 0.66,
      })),
    ...buildGrowthDetailEntries(growthContext),
    ...(insightsCatalog?.degraded
      ? []
      : (insightsCatalog?.insights ?? [])
          .filter((insight) => insight.indexable)
          .map((insight) => {
            const [year = '', month = ''] = insightsCatalog!.targetMonthKey.split('-')
            return {
              href: appRoutes.insight(year, month, insight.slug),
              lastModified: insight.updatedAt,
              changeFrequency: 'daily',
              priority: 0.7,
            }
          })),
  ]))

  const urls = entries
    .map((entry) => renderSitemapUrlEntry(entry, siteUrl))
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
${SITEMAP_URLSET_OPEN}
${urls}
</urlset>
`
}

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () => {
        try {
          const xml = await buildSitemapXml()
          return new Response(xml, {
            status: 200,
            headers: {
              'Content-Type': 'application/xml; charset=utf-8',
              'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=3600',
            },
          })
        } catch (error) {
          console.error('[sitemap.xml] Error building sitemap:', error)
          return new Response(
            buildStaticSitemapXml(),
            {
              status: 200,
              headers: {
                'Content-Type': 'application/xml; charset=utf-8',
                'Cache-Control': 'public, max-age=300',
              },
            }
          )
        }
      },
    },
  },
})
