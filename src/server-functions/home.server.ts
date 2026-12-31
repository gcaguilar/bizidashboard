import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import type { Locale } from '@/lib/i18n/locales'
import { getStationSeoRows } from '@/lib/seo-stations'
import type { StationSeoSummary } from '@/lib/seo-stations'
import type { HomeDiagnosisSummary } from '@/lib/home-diagnosis'
import { buildHomeDistribution } from '@/lib/home-distribution'
import { selectDailyInsight } from '@/lib/insights/home-daily'
import { buildNetworkBriefing } from '@/lib/network-briefing'
import { hasNoAvailability } from '@/lib/network-health'
import { slugifyDistrictName } from '@/lib/seo-districts'
import { fetchAlerts, fetchSharedDatasetSnapshot, fetchStatus } from '@/lib/api'
import { buildFallbackDatasetSnapshot, buildFallbackStatus } from '@/services/shared-data'
import { fetchComparableNetworkBaseline } from '@/lib/network-briefing-baseline'
import type { CriticalDistrictCount, DistrictOption } from '@/server-functions/home'
import type { Insight } from '@/lib/insights/types'
import type { StationSnapshot } from '@/lib/api-types'

// Solo viaja al HTML lo que la portada pinta: el resto del ranking (horas punta,
// indexabilidad, etc.) no se usa en cliente. La red completa se pide a /api/stations.
function toHomeDiagnosisSummary(row: StationSeoSummary): HomeDiagnosisSummary {
  return {
    station: row.station,
    districtName: row.districtName,
    currentOccupancy: row.currentOccupancy,
    turnover: row.turnover ? { turnoverScore: row.turnover.turnoverScore } : null,
    availability: row.availability
      ? {
          emptyHours: row.availability.emptyHours,
          fullHours: row.availability.fullHours,
          totalHours: row.availability.totalHours,
        }
      : null,
  }
}

type AvailabilityShares = {
  emptyShare: number
  fullShare: number
}

function getAvailabilityShares(row: StationSeoSummary): AvailabilityShares | null {
  const availability = row.availability
  if (!availability) return null

  const emptyHours = Number(availability.emptyHours ?? 0)
  const fullHours = Number(availability.fullHours ?? 0)
  const totalHours = Number(availability.totalHours)

  if (
    !Number.isFinite(emptyHours) ||
    !Number.isFinite(fullHours) ||
    !Number.isFinite(totalHours) ||
    totalHours <= 0 ||
    emptyHours < 0 ||
    fullHours < 0
  ) {
    return null
  }

  return {
    emptyShare: emptyHours / totalHours,
    fullShare: fullHours / totalHours,
  }
}

function buildProblemStations(stationRows: StationSeoSummary[]): HomeDiagnosisSummary[] {
  const validRows = stationRows.flatMap((row) => {
    const shares = getAvailabilityShares(row)
    return shares ? [{ row, ...shares }] : []
  })

  const topEmpty = [...validRows]
    .sort((a, b) => b.emptyShare - a.emptyShare)
    .slice(0, 5)
  const topFull = [...validRows]
    .sort((a, b) => b.fullShare - a.fullShare)
    .slice(0, 5)

  const seenStationIds = new Set<string>()
  const problem: HomeDiagnosisSummary[] = []
  for (const entry of [...topEmpty, ...topFull]) {
    const stationId = entry.row.station.id
    if (seenStationIds.has(stationId)) continue
    seenStationIds.add(stationId)
    problem.push(toHomeDiagnosisSummary(entry.row))
  }
  return problem
}

function buildSafeHomeDistribution(stations: StationSnapshot[]) {
  try {
    return buildHomeDistribution(stations)
  } catch {
    try {
      return buildHomeDistribution([]) ?? null
    } catch {
      return null
    }
  }
}

function resolveLastSampleAt(
  stationRows: StationSeoSummary[],
  dataset: {
    lastUpdated?: { lastSampleAt?: string | null } | null
    coverage?: { lastRecordedAt?: string | null } | null
  } | null | undefined,
): string | null {
  const candidates: string[] = []

  for (const row of stationRows) {
    const recordedAt = row.station?.recordedAt
    if (typeof recordedAt === 'string' && recordedAt.length > 0) {
      candidates.push(recordedAt)
    }
  }

  const datasetLastSampleAt = dataset?.lastUpdated?.lastSampleAt
  if (typeof datasetLastSampleAt === 'string' && datasetLastSampleAt.length > 0) {
    candidates.push(datasetLastSampleAt)
  }

  const coverageLastRecordedAt = dataset?.coverage?.lastRecordedAt
  if (typeof coverageLastRecordedAt === 'string' && coverageLastRecordedAt.length > 0) {
    candidates.push(coverageLastRecordedAt)
  }

  let latest: { value: string; time: number } | null = null
  for (const candidate of candidates) {
    const time = new Date(candidate).getTime()
    if (!Number.isFinite(time)) continue
    if (!latest || time > latest.time) {
      latest = { value: candidate, time }
    }
  }

  return latest?.value ?? null
}

/** Builds the home payload; `locale` only affects the generated network sentences. */
export async function loadHomePageData(locale: Locale = DEFAULT_LOCALE) {
  const nowIso = new Date().toISOString()
  const [stationRows, status, dataset, alerts] = await Promise.all([
    getStationSeoRows(),
    fetchStatus().catch(() => buildFallbackStatus(nowIso)),
    fetchSharedDatasetSnapshot().catch(() => buildFallbackDatasetSnapshot(nowIso)),
    fetchAlerts(20).catch(() => ({ limit: 20, alerts: [], generatedAt: nowIso })),
  ])
  const baseline = await fetchComparableNetworkBaseline(
    new Date(status.quality.freshness.lastUpdated ?? dataset.lastUpdated.lastSampleAt ?? nowIso),
    stationRows.length,
  )

  const mostUsed = [...stationRows]
    .filter(s => s.turnover?.turnoverScore != null && Number(s.turnover.turnoverScore) > 0)
    .sort((a, b) => Number(b.turnover!.turnoverScore) - Number(a.turnover!.turnoverScore))
    .slice(0, 5)
    .map(toHomeDiagnosisSummary)

  const problem = buildProblemStations(stationRows)

  // Todos los indicadores de red se calculan sobre el mismo conjunto (todas las
  // estaciones con datos), igual que el semáforo: así las cifras cuadran entre sí.
  const stations = stationRows.map((row) => row.station)
  const bikesAvailable = stationRows.reduce((sum, r) => sum + r.station.bikesAvailable, 0)
  const anchorsFreeTotal = stationRows.reduce((sum, r) => sum + r.station.anchorsFree, 0)
  const criticalStationsCount = stationRows.filter(r => hasNoAvailability(r.station)).length

  const briefing = buildNetworkBriefing({
    stations,
    activeAlertsCount: alerts.alerts.filter((alert) => alert.isActive).length,
    coverageDays: dataset.coverage.totalDays,
    lastUpdatedAt: status.quality.freshness.lastUpdated ?? dataset.lastUpdated.lastSampleAt,
    pipelineHealthy: status.pipeline.healthStatus === 'healthy',
    baseline,
  }, locale)

  const distribution = buildSafeHomeDistribution(stations)
  const lastSampleAt = resolveLastSampleAt(stationRows, dataset)

  const criticalDistrictsByName = new Map<string, CriticalDistrictCount>()
  for (const row of stationRows) {
    if (!row.districtName || !hasNoAvailability(row.station)) continue
    const known = criticalDistrictsByName.get(row.districtName)
    if (known) {
      known.criticalCount += 1
      if (known.slug == null && row.districtSlug != null) known.slug = row.districtSlug
      continue
    }
    criticalDistrictsByName.set(row.districtName, {
      name: row.districtName,
      slug: row.districtSlug,
      criticalCount: 1,
    })
  }
  const topCriticalDistricts = [...criticalDistrictsByName.values()]
    .filter(district => district.criticalCount > 0)
    .sort((a, b) => b.criticalCount - a.criticalCount || a.name.localeCompare(b.name, 'es'))
    .slice(0, 3)

  const districtSlugByName = new Map<string, string | null>()
  for (const row of stationRows) {
    if (!row.districtName) continue
    if (!districtSlugByName.has(row.districtName)) {
      districtSlugByName.set(row.districtName, null)
    }
    if (row.districtSlug != null && districtSlugByName.get(row.districtName) == null) {
      districtSlugByName.set(row.districtName, row.districtSlug)
    }
  }
  const districts = [...districtSlugByName.entries()]
    .map(([name, slug]): DistrictOption => ({ name, slug: slug ?? slugifyDistrictName(name) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))

  let featuredInsight: Insight | null = null
  let featuredInsightMonthKey: string | null = null
  try {
    const { getCachedPublicInsights } = await import('@/lib/insights/catalog')
    const catalog = await getCachedPublicInsights()
    if (catalog) {
      try {
        featuredInsight = selectDailyInsight(catalog.insights, new Date())
        featuredInsightMonthKey = featuredInsight ? catalog.targetMonthKey ?? null : null
      } catch {
        featuredInsight = null
        featuredInsightMonthKey = null
      }
    }
  } catch {
    featuredInsight = null
    featuredInsightMonthKey = null
  }

  return {
    mostUsedStations: mostUsed,
    problemStations: problem,
    bikesAvailable,
    activeStationsCount: stationRows.length,
    generatedAt: new Date().toISOString(),
    lastSampleAt,
    briefing,
    anchorsFreeTotal,
    criticalStationsCount,
    health: briefing.health,
    topCriticalDistricts,
    districts,
    distribution,
    featuredInsight,
    featuredInsightMonthKey,
  }
}
