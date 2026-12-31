import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { buildSeoHead } from '@/lib/seo-head'
import { getCityName, getSystemName } from '@/lib/site';
import { getDashboardRebalancingPageData } from '@/server-functions/dashboard-redistribucion';

import { RedistribucionClient } from '@/app/dashboard/redistribucion/_components/RedistribucionClient';
import { DEFAULT_ANALYSIS_DAYS } from '@/app/dashboard/redistribucion/rebalancing-report-query';
import { redistribucionSearchSchema } from './redistribucion-search';

export const Route = createFileRoute('/dashboard/redistribucion/')({
  validateSearch: redistribucionSearchSchema,
  head: () =>
    buildSeoHead({
      title: `Redistribución | ${getSystemName()} ${getCityName()}`,
      description: `Revisa dónde faltan bicis o huecos en ${getSystemName()} ${getCityName()} y qué señales apuntan a un desequilibrio.`,
      robots: 'noindex, nofollow',
    }),
  loader: () => getDashboardRebalancingPageData(),
  component: RedistribucionPage,
});

function RedistribucionPage() {
  const { districtNames } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: '/dashboard/redistribucion/' });

  return (
    <RedistribucionClient
      districtNames={districtNames}
      tableParams={search}
      initialDistrict={search.district ?? ''}
      initialDays={search.days}
      onFilterChange={(next) => {
        void navigate({
          replace: true,
          // Conserva la tabla y el scroll; solo actualiza los filtros del informe.
          resetScroll: false,
          search: (prev) => ({
            ...prev,
            district: next.district || undefined,
            days: next.days === DEFAULT_ANALYSIS_DAYS ? undefined : next.days,
          }),
        });
      }}
    />
  );
}
