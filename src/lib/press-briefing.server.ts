import { CacheTTL } from '@/lib/cache/config';
import { cachedJsonKeys, getCachedJson, withCache } from '@/lib/cache/cache';
import { uncached } from '@/lib/cache/transient';
import { getInstanceConfig } from '@/lib/instance-config';
import { getCachedPublicInsights } from '@/lib/insights/catalog';
import { defaultInsightsMonthKey } from '@/lib/insights/source';
import { logger } from '@/lib/logger';
import {
  MONTHLY_REPORT_CACHE_VERSION,
  MONTHLY_REPORT_SCHEMA_VERSION,
} from '@/lib/monthly-report-version';
import { validSealedReport } from '@/lib/monthly-report-validation';
import type { MonthlyReport } from '@/lib/monthly-report-types';
import {
  isReportMonthSealable,
  isValidMonthKey,
  previousMonthKey,
  REPORT_MONTHS_WINDOW,
} from '@/lib/months';
import {
  buildPressBriefing,
  type PressBriefing,
  type PressInsightsIndexInput,
} from '@/lib/press-briefing';

const PRESS_BRIEFING_CACHE_VERSION = 'v2';

function publishable(value: unknown, month: string) {
  if (!validSealedReport(value, month)) return false;
  const r = value as MonthlyReport;
  return (
    r.hasReport &&
    r.coverage.isComplete &&
    r.coverage.sampleCount > 0 &&
    r.coverage.coveredDays === r.coverage.expectedDays &&
    r.headline.activeStations > 0 &&
    r.headline.avgOccupancy >= 0 &&
    r.headline.avgOccupancy <= 1
  );
}

/** Meses cerrados más recientes dentro de la ventana pública de informes. */
export function recentClosedReportMonths(
  nowIso: string,
  count: number = REPORT_MONTHS_WINDOW - 1,
): string[] {
  const currentMonth = nowIso.slice(0, 7);
  if (!isValidMonthKey(currentMonth)) return [];

  const months: string[] = [];
  let cursor = previousMonthKey(currentMonth);
  while (cursor && months.length < count && isValidMonthKey(cursor)) {
    months.push(cursor);
    cursor = previousMonthKey(cursor);
  }
  return months;
}

function sealedReportCacheKey(monthKey: string): string {
  return `reports:monthly:${MONTHLY_REPORT_CACHE_VERSION}:sealed:${monthKey}`;
}

async function readCachedInsights(
  nowIso: string,
): Promise<PressInsightsIndexInput | null> {
  try {
    const catalog = await getCachedPublicInsights();
    if (!catalog) {
      // Sin catálogo público cacheado no se fuerza la generación ni se consultan
      // agregados pesados: la sección muestra su estado vacío honesto.
      return {
        monthKey: defaultInsightsMonthKey(nowIso),
        generatedAt: nowIso,
        degraded: false,
        insights: [],
      };
    }

    return {
      monthKey: catalog.targetMonthKey,
      generatedAt: catalog.generatedAt,
      degraded: Boolean(catalog.degraded),
      insights: catalog.insights,
    };
  } catch (error) {
    logger.warn('press.briefing.insights_unavailable', {
      error: String(error),
    });
    return null;
  }
}

type CachedReportResult = {
  report: MonthlyReport | null;
  error: boolean;
};

async function readCachedSealedReport(
  nowIso: string,
): Promise<CachedReportResult> {
  const months = recentClosedReportMonths(nowIso);
  if (months.length === 0) {
    return { report: null, error: false };
  }

  try {
    const keys = months.map(sealedReportCacheKey);
    const monthByKey = new Map(
      months.map((month) => [sealedReportCacheKey(month), month]),
    );
    const validKeys = await cachedJsonKeys(keys, (value, key) => {
      const month = monthByKey.get(key);
      return Boolean(month && publishable(value, month));
    });

    for (const month of months) {
      const key = sealedReportCacheKey(month);
      if (!validKeys.has(key)) continue;
      const value = await getCachedJson<unknown>(key);
      if (value && publishable(value, month)) {
        return { report: value as MonthlyReport, error: false };
      }
    }
  } catch (error) {
    logger.warn('press.briefing.redis_failed', { error: String(error) });
  }

  try {
    const { prisma } = await import('@/lib/db');
    for (let offset = 0; offset < months.length; offset += 3) {
      const rows = await prisma.monthlyReportSnapshot.findMany({
        where: {
          monthKey: { in: months },
          schemaVersion: MONTHLY_REPORT_SCHEMA_VERSION,
        },
        orderBy: { monthKey: 'desc' },
        take: 3,
        ...(offset ? { skip: offset } : {}),
        select: { monthKey: true, payload: true },
      });

      const currentMonth = nowIso.slice(0, 7);
      for (const row of rows) {
        if (row.monthKey >= currentMonth) continue;
        if (!isReportMonthSealable(row.monthKey, nowIso)) continue;
        if (!publishable(row.payload, row.monthKey)) continue;
        const report = row.payload as unknown as MonthlyReport;
        if (!report.hasReport) continue;
        return { report, error: false };
      }
      if (rows.length < 3) break;
    }
  } catch (error) {
    logger.warn('press.briefing.snapshot_failed', { error: String(error) });
    return { report: null, error: true };
  }

  // Sin informe sellado en caché/snapshot: se conserva la funcionalidad de
  // mostrar el último mes cerrado con datos ensamblándolo una sola vez en
  // servidor (nunca a través del índice completo) y devolviendo solo el resumen.
  return buildFallbackClosedReport(nowIso);
}

async function buildFallbackClosedReport(
  nowIso: string,
): Promise<CachedReportResult> {
  const month = recentClosedReportMonths(nowIso, 2).find((candidate) =>
    isReportMonthSealable(candidate, nowIso),
  );
  if (!month) {
    return { report: null, error: false };
  }

  try {
    const { buildMonthlyReport } = await import('@/lib/monthly-report');
    const report = await buildMonthlyReport(month, nowIso);
    if (
      !publishable(report, month) ||
      !report.coverage.isClosed ||
      report.coverage.coveredDays <= 0 ||
      report.coverage.sampleCount <= 0
    ) {
      return { report: null, error: false };
    }
    return { report, error: false };
  } catch (error) {
    logger.warn('press.briefing.report_fallback_failed', {
      month,
      error: String(error),
    });
    return { report: null, error: true };
  }
}

/**
 * Briefing compacto de prensa para carga diferida en cliente.
 *
 * Solo lee datos cacheados/sellados:
 * - descubrimientos: catálogo público ya cacheado (no regenera catálogo ni
 *   consulta agregados);
 * - informe cerrado: caché Redis de informes sellados o snapshot L2 de
 *   Postgres (no reensambla informes ni vuelve a pasar por el índice de
 *   informes).
 * El resultado compacto se cachea brevemente por ciudad y mes.
 */
export async function loadPressBriefing(
  nowIso: string = new Date().toISOString(),
): Promise<PressBriefing> {
  const config = getInstanceConfig();
  const cacheKey = `press:briefing:${PRESS_BRIEFING_CACHE_VERSION}:${config.id}:${nowIso.slice(0, 7)}`;

  try {
    return await withCache<PressBriefing>(
      cacheKey,
      CacheTTL.ANALYTICS,
      async () => {
        const [insightsIndex, closed] = await Promise.all([
          readCachedInsights(nowIso),
          readCachedSealedReport(nowIso),
        ]);

        const report = closed.report;
        const briefing = buildPressBriefing({
          nowIso,
          reportsIndex:
            closed.error && !report
              ? null
              : { months: report ? [report.monthKey] : [] },
          insightsIndex,
          closedReportData: report
            ? {
                month: report.monthKey,
                report,
                dataState: 'ok',
                coverageState: null,
              }
            : null,
        });

        if (
          briefing.closedReportState === 'error' ||
          briefing.insights.status === 'unavailable'
        ) {
          return uncached(briefing);
        }
        return briefing;
      },
    );
  } catch (error) {
    logger.warn('press.briefing.cache_failed', { error: String(error) });
    return {
      generatedAt: nowIso,
      insights: {
        status: 'unavailable',
        monthKey: null,
        generatedAt: null,
        items: [],
      },
      closedReport: null,
      closedReportState: 'error',
    };
  }
}
