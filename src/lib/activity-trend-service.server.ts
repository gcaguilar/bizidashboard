import { withCache } from '@/lib/cache/cache';
import { CacheTTL } from '@/lib/cache/config';
import {
  ACTIVITY_TREND_MAX_DAYS,
  buildActivityTrendPayload,
  createEmptyActivityTrendPayload,
  isActivityTrendPayload,
  type ActivityTrendPayload,
} from '@/lib/activity-trend';
import { getHistorySeries } from '@/lib/history-read-model';
import { logger } from '@/lib/logger';
import { captureExceptionWithContext } from '@/lib/sentry-reporting';

export const ACTIVITY_TREND_CACHE_VERSION = 'v1';
export const ACTIVITY_TREND_CACHE_TTL_SECONDS = CacheTTL.ANALYTICS;

export function activityTrendCacheKey(today: string): string {
  return `home:activity-trend:${ACTIVITY_TREND_CACHE_VERSION}:${today}`;
}

/**
 * Lee la serie diaria ya agregada y cacheada en `history-read-model`
 * (`DailySystemStat` + día en curso + Redis) y la resume para la portada. La
 * respuesta de la sección tiene su propia caché corta para no recalcular el
 * modelo en cada montaje.
 */
export async function loadActivityTrendData(
  now: Date = new Date(),
): Promise<ActivityTrendPayload> {
  const nowIso = now.toISOString();
  const today = nowIso.slice(0, 10);

  try {
    return await withCache(
      activityTrendCacheKey(today),
      ACTIVITY_TREND_CACHE_TTL_SECONDS,
      async () => {
        const rows = await getHistorySeries({ days: ACTIVITY_TREND_MAX_DAYS });
        return buildActivityTrendPayload(rows, nowIso);
      },
      (value) => isActivityTrendPayload(value) && value.today === today,
    );
  } catch (error) {
    captureExceptionWithContext(error, {
      area: 'home.activity_trend',
      operation: 'loadActivityTrendData',
    });
    logger.warn('home.activity_trend_unavailable', { error });
    return createEmptyActivityTrendPayload(nowIso, 'error');
  }
}
