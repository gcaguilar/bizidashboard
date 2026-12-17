import { createFileRoute } from '@tanstack/react-router'
import { buildRebalancingReport, compactRebalancingReport } from '@/lib/rebalancing-report'
import { escapeCsvCell } from '@/lib/csv'
import { withPublicApiRoute } from '@/lib/security/public-api-route'
import type { StationDiagnostic, TransferRecommendation } from '@/types/rebalancing'

const MAX_DAYS = 90
const DEFAULT_DAYS = 15
/**
 * Cada ventana distinta es una entrada en frio de varias decenas de segundos
 * sobre el crudo; se redondea hacia abajo al preset (como `quantizeMobilityDays`)
 * y el informe devuelve la ventana real en `analysisWindowDays`.
 */
const DAY_PRESETS = [1, 7, 15, 30, 60, MAX_DAYS] as const

function parseDays(value: string | null): number | null {
  if (value === null) return DEFAULT_DAYS
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_DAYS) return null
  return DAY_PRESETS.reduce<number>((resolved, preset) => (preset <= parsed ? preset : resolved), DAY_PRESETS[0])
}

function toCsvDiagnostics(rows: StationDiagnostic[]): string {
  const headers = [
    'stationId', 'stationName', 'districtName', 'capacity', 'currentBikes', 'currentAnchors',
    'currentOccupancy', 'inferredType', 'classification', 'actionGroup', 'urgency',
    'priorityScore', 'targetBandMin', 'targetBandMax', 'occupancyAvg', 'pctTimeEmpty',
    'pctTimeFull', 'rotation', 'persistenceProxy', 'riskEmptyAt1h', 'riskFullAt1h',
    'selfCorrectionProbability', 'estimatedRecoveryMinutes', 'classificationReasons', 'actionReasons',
  ]
  const values = rows.map((row) => [
    row.stationId, row.stationName, row.districtName ?? '', row.capacity,
    row.currentBikes, row.currentAnchors, row.currentOccupancy.toFixed(3), row.inferredType,
    row.classification, row.actionGroup, row.urgency, row.priorityScore.toFixed(3),
    row.targetBand.min, row.targetBand.max, row.globalMetrics.occupancyAvg.toFixed(3),
    row.globalMetrics.pctTimeEmpty.toFixed(3), row.globalMetrics.pctTimeFull.toFixed(3),
    row.globalMetrics.rotation.toFixed(0), row.globalMetrics.persistenceProxy.toFixed(3),
    row.risk.riskEmptyAt1h.toFixed(3), row.risk.riskFullAt1h.toFixed(3),
    row.risk.selfCorrectionProbability.toFixed(3), row.risk.estimatedRecoveryMinutes ?? '',
    row.classificationReasons.join(' | '), row.actionReasons.join(' | '),
  ])
  return [headers, ...values].map((row) => row.map(escapeCsvCell).join(',')).join('\n')
}

function toCsvTransfers(rows: TransferRecommendation[]): string {
  const headers = [
    'originStationId', 'originStationName', 'destinationStationId', 'destinationStationName',
    'bikesToMove', 'timeWindowStart', 'timeWindowEnd', 'matchScore', 'confidence',
    'emptiesAvoided', 'fullsAvoided', 'usesRecovered', 'costScore', 'reasons',
  ]
  const values = rows.map((row) => [
    row.originStationId, row.originStationName, row.destinationStationId, row.destinationStationName,
    row.bikesToMove, row.timeWindow.start, row.timeWindow.end, row.matchScore.toFixed(3),
    row.confidence.toFixed(3), row.expectedImpact.emptiesAvoided.toFixed(2),
    row.expectedImpact.fullsAvoided.toFixed(2), row.expectedImpact.usesRecovered.toFixed(2),
    row.expectedImpact.costScore.toFixed(3), row.reasons.join(' | '),
  ])
  return [headers, ...values].map((row) => row.map(escapeCsvCell).join(',')).join('\n')
}

export const Route = createFileRoute('/api/rebalancing-report/')({
  server: {
    handlers: {
      GET: withPublicApiRoute(
        {
          route: '/api/rebalancing-report',
          routeGroup: 'api.rebalancing-report',
          namespace: 'public-rebalancing',
          limit: 20,
          windowMs: 60_000,
          requireApiKey: (url) => {
            const format = url.searchParams.get('format')
            const days = parseDays(url.searchParams.get('days'))
            return format === 'csv' || (days !== null && days > 30)
          },
          cacheControl: 'public, max-age=300, stale-while-revalidate=60',
        },
        async ({ request }) => {
          const { searchParams } = new URL(request.url)
          const format = searchParams.get('format')
          const daysParam = searchParams.get('days')
          const district = searchParams.get('district')
          const view = searchParams.get('view')

          const days = parseDays(daysParam)
          if (days === null) {
            return new Response(JSON.stringify({ error: `Invalid days parameter. Must be an integer between 1 and ${MAX_DAYS}.`, dataState: 'error' }), { status: 400, headers: { 'Content-Type': 'application/json' } })
          }

          if (view !== null && view !== 'full' && view !== 'compact') {
            return new Response(JSON.stringify({ error: 'Invalid view. Use full or compact.' }), { status: 400, headers: { 'Content-Type': 'application/json' } })
          }

          if (format !== null && format !== 'json' && format !== 'csv') {
            return new Response(JSON.stringify({ error: 'Invalid format. Use json or csv.' }), { status: 400, headers: { 'Content-Type': 'application/json' } })
          }

          const report = await buildRebalancingReport({ days, district })
          const gated = format === 'csv' || days > 30
          const privateHeaders: Record<string, string> = gated ? { 'Cache-Control': 'private, no-store' } : {}

          if (format === 'csv') {
            const diagCsv = toCsvDiagnostics(report.diagnostics)
            const transfersCsv = toCsvTransfers(report.transfers)
            const combined = `# DIAGNOSTICOS\n${diagCsv}\n\n# TRANSFERENCIAS\n${transfersCsv}`
            return new Response(combined, {
              status: 200,
              headers: {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="rebalancing-report-${days}d.csv"`,
                ...privateHeaders,
              },
            })
          }

          // `compact` es lo que lee el dashboard; el valor por defecto sigue siendo el informe completo.
          return new Response(JSON.stringify(view === 'compact' ? compactRebalancingReport(report) : report), {
            status: 200,
            headers: { 'Content-Type': 'application/json', ...privateHeaders },
          })
        }
      ),
    },
  },
})
