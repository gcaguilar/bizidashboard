import { createFileRoute } from '@tanstack/react-router'
import { errorResponse } from '@/lib/api-response'
import { csvSectionsResponse } from '@/lib/csv'
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/i18n/locales'
import { localizeMonthlyReportForExport } from '@/lib/i18n/reports'
import { logger } from '@/lib/logger'
import { isValidMonthKey } from '@/lib/months'
import { buildMonthlyReport, isClosedReportMonth } from '@/lib/monthly-report'
import { isUncached } from '@/lib/cache/transient'
import { isReportMonthSealable } from '@/lib/months'
import {
  buildReportExportSections,
  getReportExportSection,
  isReportExportSectionId,
  monthlyReportCsvFilename,
} from '@/lib/monthly-report-export'
import { renderMonthlyReportPagePdf } from '@/lib/monthly-report-page-pdf'
import {
  buildMonthlyReportPdf,
  monthlyReportPdfFilename,
} from '@/lib/monthly-report-pdf'
import {
  getStoredMonthlyReportPdf,
  storeMonthlyReportPdf,
} from '@/lib/monthly-report-pdf-store'
import type { MonthlyReport } from '@/lib/monthly-report'
import { captureExceptionWithContext } from '@/lib/sentry-reporting'
import { withPublicApiRoute } from '@/lib/security/public-api-route'

const SUCCESS_CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=600'
const LIVE_PDF_CACHE_TTL_MS = 60_000
const MAX_PDF_RENDER_QUEUE = 20

/** Origen del PDF: la pagina renderizada o el fallback de tablas. */
type ReportPdfSource = 'page' | 'table'

type ReportPdfResult = {
  bytes: Uint8Array
  source: ReportPdfSource
}

/**
 * Evita que dos descargas simultaneas del mismo mes abran dos navegadores.
 * La generacion es idempotente: el resultado se persiste y las siguientes
 * peticiones lo leen de la base de datos.
 */
const inflightPdfRenders = new Map<string, Promise<ReportPdfResult>>()
const livePdfCache = new Map<string, { result: ReportPdfResult; expiresAt: number }>()

/**
 * Un solo render de navegador a la vez por proceso: evita que varias descargas
 * de meses distintos levanten varios Chromium y agoten la memoria. Las
 * peticiones sobrantes esperan en cola.
 */
let pdfRenderQueue: Promise<unknown> = Promise.resolve()
let pdfRenderQueueDepth = 0

function enqueuePdfRender<T>(task: () => Promise<T>): Promise<T> {
  if (pdfRenderQueueDepth >= MAX_PDF_RENDER_QUEUE) {
    return Promise.reject(new Error('Report PDF render queue is full'));
  }

  pdfRenderQueueDepth += 1
  const run = pdfRenderQueue.then(task, task)
  pdfRenderQueue = run.then(
    () => undefined,
    () => undefined
  ).finally(() => {
    pdfRenderQueueDepth = Math.max(0, pdfRenderQueueDepth - 1)
  })
  return run
}

/**
 * Locale de la exportacion directa. Por defecto es espanol; se acepta
 * `locale=en|es` en la query o la cabecera explicita `X-Report-Locale`.
 */
function resolveRequestLocale(request: Request, url: URL): Locale | null {
  const raw = url.searchParams.get('locale') ?? request.headers.get('X-Report-Locale')
  if (raw === null) {
    return DEFAULT_LOCALE
  }
  const normalized = raw.trim().toLowerCase()
  if (!normalized) {
    return DEFAULT_LOCALE
  }
  return (LOCALES as readonly string[]).includes(normalized)
    ? (normalized as Locale)
    : null
}

function pdfCacheKey(month: string, locale: Locale): string {
  return locale === DEFAULT_LOCALE ? month : `${month}:${locale}`
}

function pdfFilename(month: string, locale: Locale): string {
  return monthlyReportPdfFilename(month, locale)
}

function pdfResponse(
  { bytes, source }: ReportPdfResult,
  month: string,
  cacheControl: string,
  locale: Locale
): Response {
  // Copia a un ArrayBuffer propio: `BodyInit` no acepta un Uint8Array sobre
  // memoria compartida.
  const body = new Uint8Array(bytes.byteLength)
  body.set(bytes)

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Cache-Control': cacheControl,
      'Content-Disposition': `attachment; filename="${pdfFilename(month, locale)}"`,
      'Vary': 'X-Report-Locale',
      // La web usa esta cabecera para decidir si captura la pagina en el
      // cliente cuando el servidor no pudo renderizarla.
      'X-Report-Pdf': source,
    },
  })
}

/**
 * Devuelve el PDF publico del informe. Un mes cerrado se lee de la base de
 * datos solo para la edicion por defecto (espanol); las ediciones
 * localizadas (p. ej. ingles) se renderizan desde su propia ruta y se cachean
 * en memoria sin mezclarse con el PDF persistido. Si el render falla, se cae al
 * PDF de tablas localizado para no romper la descarga.
 */
async function resolveReportPdf(
  month: string,
  report: MonthlyReport,
  locale: Locale
): Promise<ReportPdfResult> {
  // Un mes sin informe publicado no merece un render de navegador: la pagina
  // solo mostraria el aviso de "informe en preparacion".
  if (!report.hasReport && !isUncached(report)) {
    return { bytes: new Uint8Array(buildMonthlyReportPdf(report, locale)), source: 'table' }
  }

  const closed =
    locale === DEFAULT_LOCALE &&
    isClosedReportMonth(month, new Date().toISOString()) &&
    isReportMonthSealable(month)
  const cacheKey = pdfCacheKey(month, locale)

  if (closed) {
    const stored = await getStoredMonthlyReportPdf(month).catch((error) => {
      captureExceptionWithContext(error, {
        area: 'reports.pdf',
        operation: 'readStoredPdf',
        extra: { month },
      })
      logger.warn('reports.pdf_read_failed', { month, error })
      return null
    })

    if (stored) {
      return { bytes: stored, source: 'page' }
    }
  } else {
    const cached = livePdfCache.get(cacheKey)
    if (cached && cached.expiresAt > Date.now()) {
      return cached.result
    }
  }

  if (isUncached(report)) {
    return { bytes: new Uint8Array(buildMonthlyReportPdf(report, locale)), source: 'table' }
  }
  const inflight = inflightPdfRenders.get(cacheKey)

  if (inflight) {
    return inflight
  }

  const render = (async () => {
    try {
      const bytes = await enqueuePdfRender(() =>
        locale === DEFAULT_LOCALE
          ? renderMonthlyReportPagePdf(month)
          : renderMonthlyReportPagePdf(month, undefined, locale)
      )

      if (closed) {
        await storeMonthlyReportPdf(month, bytes).catch((error) => {
          captureExceptionWithContext(error, {
            area: 'reports.pdf',
            operation: 'storePdf',
            extra: { month },
          })
          logger.warn('reports.pdf_store_failed', { month, error })
        })
      } else {
        livePdfCache.set(cacheKey, {
          result: { bytes, source: 'page' },
          expiresAt: Date.now() + LIVE_PDF_CACHE_TTL_MS,
        })
      }

      return { bytes, source: 'page' as const }
    } catch (error) {
      captureExceptionWithContext(error, {
        area: 'reports.pdf',
        operation: 'renderPdf',
        extra: { month, locale },
      })
      logger.warn('reports.pdf_render_failed', { month, locale, error })
      return {
        bytes: new Uint8Array(buildMonthlyReportPdf(report, locale)),
        source: 'table' as const,
      }
    } finally {
      inflightPdfRenders.delete(cacheKey)
    }
  })()

  inflightPdfRenders.set(cacheKey, render)

  return render
}

/**
 * Export publico de un informe mensual. `format=json` devuelve el payload tal
 * cual; `format=csv` devuelve el informe completo como documento de secciones, o
 * una sola seccion con `section=<id>`; `format=pdf` devuelve el PDF de la propia
 * pagina, generado una vez y guardado al sellar el mes. El ensamblado ya esta
 * cacheado por mes, de modo que la descarga no recalcula el informe.
 */
export const Route = createFileRoute('/api/reports/')({
  server: {
    handlers: {
      GET: withPublicApiRoute(
        {
          route: '/api/reports',
          routeGroup: 'api.reports',
          namespace: 'public-reports',
          limit: 30,
          windowMs: 60_000,
          requireApiKey: false,
        },
        async ({ request }) => {
          const url = new URL(request.url)
          const month = url.searchParams.get('month') ?? ''
          const format = url.searchParams.get('format')
          const section = url.searchParams.get('section')
          const locale = resolveRequestLocale(request, url)

          if (!isValidMonthKey(month)) {
            return errorResponse('Invalid month. Use YYYY-MM.', 400)
          }

          if (locale === null) {
            return errorResponse('Invalid locale. Use es or en.', 400)
          }

          if (section !== null && !isReportExportSectionId(section)) {
            return errorResponse('Unknown section.', 400)
          }

          const report = await buildMonthlyReport(month, new Date().toISOString())
          const cacheControl = isUncached(report) ? 'no-store' : SUCCESS_CACHE_CONTROL

          if (format === 'pdf') {
            return pdfResponse(
              await resolveReportPdf(month, report, locale),
              month,
              cacheControl,
              locale
            )
          }

          if (format === 'csv') {
            const sections = section
              ? [getReportExportSection(report, section, locale)]
              : buildReportExportSections(report, locale)

            return csvSectionsResponse({
              sections,
              filename: monthlyReportCsvFilename(month, locale, section ?? undefined),
              extraHeaders: { 'Cache-Control': cacheControl, Vary: 'X-Report-Locale' },
            })
          }

          return new Response(JSON.stringify(localizeMonthlyReportForExport(report, locale)), {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': cacheControl,
              'Vary': 'X-Report-Locale',
            },
          })
        }
      ),
    },
  },
})
