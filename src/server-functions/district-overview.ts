import { createServerFn } from '@tanstack/react-start';
import type { DistrictOverviewData } from '@/lib/home-district-overview';

export type { DistrictOverviewData } from '@/lib/home-district-overview';

/**
 * Client-facing endpoint for `DistrictOverview`. The server-only loader is
 * imported dynamically inside the handler so the client bundle never pulls it
 * or its aggregate dependencies.
 */
export const getDistrictOverviewData = createServerFn({ method: 'GET' }).handler(
  async (): Promise<DistrictOverviewData> => {
    const { loadDistrictOverviewData } = await import(
      '@/server-functions/district-overview.server'
    );
    return loadDistrictOverviewData();
  },
);
