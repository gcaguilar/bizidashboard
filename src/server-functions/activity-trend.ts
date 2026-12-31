import { queryOptions } from '@tanstack/react-query';
import { createServerFn } from '@tanstack/react-start';
import type { ActivityTrendPayload } from '@/lib/activity-trend';

const ACTIVITY_TREND_GC_TIME_MS = 10 * 60 * 1000;

/**
 * Client-facing endpoint for `ActivityTrend`. The server-only loader is
 * imported dynamically inside the handler so the client bundle never pulls it,
 * `history-read-model` or Prisma/pg (`Buffer`).
 */
export const getActivityTrend = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ActivityTrendPayload> => {
    const { loadActivityTrendData } = await import(
      '@/lib/activity-trend-service.server'
    );
    return loadActivityTrendData();
  },
);

export function activityTrendQueryOptions() {
  return queryOptions({
    queryKey: ['home', 'activity-trend'] as const,
    queryFn: () => getActivityTrend(),
    staleTime: 5 * 60 * 1000,
    gcTime: ACTIVITY_TREND_GC_TIME_MS,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}
