import { createServerFn } from '@tanstack/react-start';

/**
 * Stats hub loader. Uses the shared dataset snapshot (cached) and degrades to
 * the standard empty fallback instead of failing the page or inventing a
 * timestamp/count.
 */
export const getStatsHubData = createServerFn({ method: 'GET' }).handler(async () => {
  const [{ fetchSharedDatasetSnapshot }, { buildFallbackDatasetSnapshot }, { buildStatsHubSnapshot }] =
    await Promise.all([
      import('@/lib/api'),
      import('@/services/shared-data'),
      import('@/lib/stats-hub'),
    ]);

  const nowIso = new Date().toISOString();
  const dataset = await fetchSharedDatasetSnapshot().catch(() =>
    buildFallbackDatasetSnapshot(nowIso),
  );
  return buildStatsHubSnapshot(dataset);
});
