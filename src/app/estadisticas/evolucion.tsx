import { createFileRoute } from '@tanstack/react-router';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { z } from 'zod';
import { buildSeoHead } from '@/lib/seo-head';
import { PageShell } from '@/components/layout/page-shell';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { toJsonLdScript } from '@/lib/structured-data';
import { appRoutes } from '@/lib/routes';
import { getEvolutionPageData } from '@/server-functions/evolution';
import { EvolutionClient } from './evolucion/_components/EvolutionClient';

const evolutionSearchSchema = z.object({
  granularity: z.enum(['week', 'day', 'month']).optional(),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  metric: z.enum(['availability', 'activity']).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  station: z.string().trim().max(40).optional(),
});

export const EVOLUTION_CACHE_CONTROL =
  'public, max-age=60, s-maxage=300, stale-while-revalidate=1800';

export const Route = createFileRoute('/estadisticas/evolucion')({
  validateSearch: evolutionSearchSchema,
  headers: () => ({ 'Cache-Control': EVOLUTION_CACHE_CONTROL }),
  loaderDeps: ({ search }) => ({
    granularity: search.granularity,
    month: search.month,
  }),
  loader: ({ deps }) =>
    getEvolutionPageData({
      data: {
        granularity: deps.granularity,
        month: deps.month,
      },
    }),
  head: () =>
    buildSeoHead({
      title: `Evolución de ${getSystemName()} ${getCityName()} | Timelapse de la red | ${getBrandName()}`,
      description:
        `Timelapse interactivo de la red de ${getSystemName()} ${getCityName()}: explora cómo cambian la disponibilidad, la ocupación y la rotación estimada de cada estación a lo largo del tiempo.`,
      path: appRoutes.statsEvolucion(),
    }),
  component: EvolutionPage,
});

function EvolutionPage() {
  const { meta, series, breadcrumbs, structuredData, initialParams, events } = Route.useLoaderData();

  return (
    <PageShell>
      <PublicPageViewTracker
        pageType="seo_hub"
        template="statistics_subpage"
        pageSlug="evolucion-bizi-zaragoza"
      />
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }}
      />
      <div className="mx-auto mb-4 w-full max-w-[1280px]">
        <SiteBreadcrumbs items={breadcrumbs} />
      </div>
      <EvolutionClient meta={meta} initialSeries={series} initialParams={initialParams} events={events} />
    </PageShell>
  );
}
