/**
 * Insights generation job
 *
 * Regenera diariamente el catálogo determinista de descubrimientos del último
 * mes cerrado, lo deja caliente en Redis y sincroniza sus instantáneas
 * versionadas en el archivo persistente (Redis sin TTL). Es idempotente: si dos
 * ejecuciones coinciden, el lock evita trabajo duplicado; una repetición solo
 * añade una versión de archivo cuando cambia el contenido visible de un
 * hallazgo y nunca resucita un slug retirado explícitamente.
 */

import { acquireJobLock } from '@/analytics/job-lock';
import { publishInsightsToArchive } from '@/lib/insights/archive';
import { regenerateInsightsCatalog } from '@/lib/insights/catalog';
import { defaultInsightsMonthKey } from '@/lib/insights/source';
import { logger } from '@/lib/logger';
import { isReportMonthSealable } from '@/lib/months';
import { captureExceptionWithContext } from '@/lib/sentry-reporting';
import * as Sentry from '@sentry/tanstackstart-react';
import { defineCronJob } from './cron-job';

const INSIGHTS_LOCK = 'insights-generation';
const INSIGHTS_LOCK_TTL_MS = 10 * 60 * 1000;

export async function runInsightsGeneration(): Promise<void> {
  return Sentry.startSpan({ name: 'insights.generation', op: 'function' }, async () => {
    const lock = await acquireJobLock(INSIGHTS_LOCK, INSIGHTS_LOCK_TTL_MS);
    if (!lock) {
      logger.info('insights.generation_skipped_existing_lock');
      return;
    }

    const runStart = Date.now();
    try {
      const nowIso = new Date().toISOString();
      const monthKey = defaultInsightsMonthKey(nowIso);
      if (!isReportMonthSealable(monthKey, nowIso)) {
        logger.info('insights.generation_not_sealable', { monthKey });
        return;
      }
      const catalog = await regenerateInsightsCatalog({ monthKey, nowIso });

      if (catalog.degraded) {
        logger.warn('insights.generation_degraded', {
          monthKey,
          insights: catalog.stats.total,
          durationMs: Date.now() - runStart,
        });
        return;
      }

      // Segunda pasada idempotente: si el catálogo ya se archivó durante la
      // regeneración no escribe versiones nuevas; si Redis falló antes, deja
      // constancia en el log para operar la recuperación.
      const archive = await publishInsightsToArchive(catalog, { nowIso });
      if (archive.status === 'unavailable' || archive.status === 'invalid_catalog') {
        logger.warn('insights.archive_sync_failed', {
          monthKey,
          status: archive.status,
          reason: archive.reason,
        });
      }

      logger.info('insights.generation_completed', {
        monthKey,
        insights: catalog.stats.total,
        indexable: catalog.stats.indexable,
        dataVersion: catalog.dataVersion,
        archivedVersions: archive.written,
        archiveUnchanged: archive.unchanged,
        retiredInsights: archive.retiredSlugs.length,
        durationMs: Date.now() - runStart,
      });
    } catch (error) {
      captureExceptionWithContext(error, {
        area: 'jobs.insights',
        operation: 'runInsightsGeneration',
      });
      logger.error('insights.run_failed', { error });
    } finally {
      try {
        await lock.release();
      } catch (releaseError) {
        captureExceptionWithContext(releaseError, {
          area: 'jobs.insights',
          operation: 'release insights lock',
        });
        logger.error('insights.lock_release_failed', { error: releaseError });
      }
    }
  });
}

const insightsGenerationJob = defineCronJob({
  monitor: 'insights-generation',
  logPrefix: 'insights',
  schedule: '0 6 * * *',
  timezone: 'UTC',
  run: () => runInsightsGeneration(),
});

export function startInsightsGenerationJob(): void {
  insightsGenerationJob.start();
}

export function stopInsightsGenerationJob(): void {
  insightsGenerationJob.stop();
}

export function isInsightsGenerationScheduled(): boolean {
  return insightsGenerationJob.isScheduled();
}
