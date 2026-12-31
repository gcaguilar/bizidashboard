import { CacheTTL } from '@/lib/cache/config';
import { cachedJsonKeys, getCachedJson, withCache } from '@/lib/cache/cache';
import {
  buildHomeLatestReportData,
  currentMonthFromIso,
  isUsableHomeLatestReport,
  type HomeLatestReportData,
} from '@/lib/home-latest-report';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { getInstanceConfig } from '@/lib/instance-config';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/db';
import { MONTHLY_REPORT_CACHE_VERSION, MONTHLY_REPORT_SCHEMA_VERSION } from '@/lib/monthly-report-version';
import { hasStoredMonthlyReportPdf } from '@/lib/monthly-report-pdf-store';
import { readMonthlyReportSnapshot } from '@/lib/monthly-report-snapshot';
import { validSealedReport } from '@/lib/monthly-report-validation';
import type { MonthlyReport } from '@/lib/monthly-report-types';
import { isValidMonthKey, previousMonthKey, REPORT_MONTHS_WINDOW } from '@/lib/months';

const HOME_LATEST_REPORT_CACHE_VERSION = 'v1';

type SelectedReport = {
  monthKey: string;
  report: MonthlyReport;
  previousMonths: string[];
};

type CachedHomeLatestReport = {
  data: HomeLatestReportData | null;
};

function resolveCityId(): string {
  try {
    const id = getInstanceConfig().id;
    if (id) return id;
  } catch {
    // Fall back to the environment below.
  }
  return process.env.CITY?.trim() || 'default';
}

/** Meses cerrados más recientes dentro de la ventana pública de informes. */
export function recentClosedReportMonths(
  nowIso: string,
  count: number = REPORT_MONTHS_WINDOW - 1,
): string[] {
  const currentMonth = currentMonthFromIso(nowIso);
  if (!currentMonth) return [];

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

/**
 * Lee solo la caché L1 de informes sellados. Nunca ensambla un informe ni
 * ejecuta consultas analíticas: como mucho hace un mget por lotes y lee las
 * claves válidas hasta encontrar el primer mes utilizable.
 */
async function findLatestInRedis(
  months: readonly string[],
  nowIso: string,
  locale: Locale,
): Promise<{ selected: Omit<SelectedReport, 'previousMonths'> | null; sealedMonths: string[] }> {
  try {
    const keys = months.map(sealedReportCacheKey);
    const monthByKey = new Map(months.map((month) => [sealedReportCacheKey(month), month]));
    const validKeys = await cachedJsonKeys(keys, (value, key) => {
      const month = monthByKey.get(key);
      return Boolean(month && validSealedReport(value, month));
    });
    const sealedMonths = months.filter((month) => validKeys.has(sealedReportCacheKey(month)));

    for (const month of months) {
      if (!validKeys.has(sealedReportCacheKey(month))) continue;
      const value = await getCachedJson<unknown>(sealedReportCacheKey(month));
      if (value && isUsableHomeLatestReport(value, month, nowIso, locale)) {
        return { selected: { monthKey: month, report: value }, sealedMonths };
      }
    }

    return { selected: null, sealedMonths };
  } catch (error) {
    logger.warn('home.latest_report.redis_failed', { error });
    return { selected: null, sealedMonths: [] };
  }
}

/**
 * Inventario mínimo del L2 (Postgres): solo claves de mes, sin traer todos los
 * payloads JSON de la ventana.
 */
async function listSnapshotMonths(months: readonly string[]): Promise<string[]> {
  try {
    const rows = await prisma.monthlyReportSnapshot.findMany({
      where: {
        monthKey: { in: [...months] },
        schemaVersion: MONTHLY_REPORT_SCHEMA_VERSION,
      },
      select: { monthKey: true },
      orderBy: { monthKey: 'desc' },
    });
    const allowed = new Set(months);
    return rows
      .map((row) => row.monthKey)
      .filter((month): month is string => isValidMonthKey(month) && allowed.has(month))
      .sort((left, right) => right.localeCompare(left));
  } catch (error) {
    logger.warn('home.latest_report.snapshot_inventory_failed', { error });
    return [];
  }
}

async function findLatestInSnapshots(
  months: readonly string[],
  nowIso: string,
  locale: Locale,
): Promise<Omit<SelectedReport, 'previousMonths'> | null> {
  for (const month of months) {
    try {
      const report = await readMonthlyReportSnapshot(month);
      if (report && isUsableHomeLatestReport(report, month, nowIso, locale)) {
        return { monthKey: month, report };
      }
    } catch (error) {
      logger.warn('home.latest_report.snapshot_read_failed', { month, error });
      break;
    }
  }
  return null;
}

async function resolveLatestClosedReport(
  nowIso: string,
  locale: Locale,
): Promise<SelectedReport | null> {
  const months = recentClosedReportMonths(nowIso);
  if (months.length === 0) return null;

  const redis = await findLatestInRedis(months, nowIso, locale);
  if (redis.selected) {
    return { ...redis.selected, previousMonths: redis.sealedMonths };
  }

  const snapshotMonths = await listSnapshotMonths(months);
  if (snapshotMonths.length === 0) return null;

  const selected = await findLatestInSnapshots(snapshotMonths, nowIso, locale);
  if (!selected) return null;
  return { ...selected, previousMonths: snapshotMonths };
}

async function hasReportPdf(monthKey: string): Promise<boolean> {
  try {
    return await hasStoredMonthlyReportPdf(monthKey);
  } catch (error) {
    // La falta de PDF no invalida el informe: se oculta solo la descarga.
    logger.warn('home.latest_report.pdf_check_failed', { month: monthKey, error });
    return false;
  }
}

/**
 * Servicio del bloque de último informe mensual de la portada.
 *
 * - Reutiliza la caché final durante 5 minutos por ciudad, idioma y mes actual.
 * - Lee el informe sellado de Redis o del snapshot de Postgres, nunca reensambla
 *   el informe ni lanza las agregaciones pesadas del mes.
 * - Cualquier fallo (caché, base de datos, PDF o localización) degrada a `null`
 *   para aislar a la portada.
 */
export async function loadHomeLatestMonthlyReport(
  locale: Locale = DEFAULT_LOCALE,
  nowIso: string = new Date().toISOString(),
): Promise<HomeLatestReportData | null> {
  const cityId = resolveCityId();
  const cacheMonth = currentMonthFromIso(nowIso) ?? 'unknown';
  const cacheKey = `home:latest-monthly-report:${HOME_LATEST_REPORT_CACHE_VERSION}:${cityId}:${locale}:${cacheMonth}`;

  try {
    const cached = await withCache<CachedHomeLatestReport>(
      cacheKey,
      CacheTTL.DEFAULT,
      async () => {
        const selected = await resolveLatestClosedReport(nowIso, locale);
        if (!selected) return { data: null };
        const hasPdf = await hasReportPdf(selected.monthKey);
        return {
          data: buildHomeLatestReportData({
            report: selected.report,
            locale,
            nowIso,
            hasPdf,
            previousMonths: selected.previousMonths,
          }),
        };
      },
    );

    return cached?.data ?? null;
  } catch (error) {
    logger.warn('home.latest_report.unavailable', { locale, error });
    return null;
  }
}
