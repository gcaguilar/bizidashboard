import { createFileRoute } from '@tanstack/react-router';
import { appRoutes } from '@/lib/routes'
import { buildSeoHead } from '@/lib/seo-head'
import { buildBreadcrumbStructuredData, createRootBreadcrumbs, navBreadcrumb } from '@/lib/breadcrumbs'
import { toAbsoluteRouteUrl } from '@/lib/routes'
import { PageShell } from '@/components/layout/page-shell';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { StationsDirectory } from '@/app/estadisticas/estaciones/_components/StationsDirectory';
import { StationsSkeleton } from '@/app/estadisticas/estaciones/_components/StationsSkeleton';
import { getStationsDirectoryData } from '@/server-functions/estaciones';
import { toJsonLdScript } from '@/lib/structured-data';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';

export const Route = createFileRoute('/estadisticas/estaciones/')({
  loader: () => getStationsDirectoryData(),
  pendingComponent: StationsSkeleton,
  head: () =>
    buildSeoHead({
      title: `Estaciones ${getSystemName()} ${getCityName()} - ${getBrandName()}`,
      description: `Ranking y disponibilidad de estaciones de ${getSystemName()} ${getCityName()}. Consulta las más usadas con datos actualizados.`,
      path: appRoutes.statsEstaciones(),
    }),
  component: EstadisticasEstacionesPage,
});

function EstadisticasEstacionesPage() {
  const stationRows = Route.useLoaderData();
  const canonicalPath = '/estadisticas/estaciones';
  const breadcrumbs = createRootBreadcrumbs(navBreadcrumb('stats-estaciones'));
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs),
      {
        '@type': 'CollectionPage',
        name: `Estaciones ${getSystemName()} ${getCityName()}`,
        description: `Ranking y disponibilidad actual de estaciones de ${getSystemName()} ${getCityName()}.`,
        url: toAbsoluteRouteUrl(canonicalPath),
      },
    ],
  };

  return (
    <PageShell>
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }} />
      <div className="mx-auto max-w-7xl px-4 pt-6">
        <SiteBreadcrumbs items={breadcrumbs} />
      </div>
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
        <header className="max-w-3xl space-y-3">
          <p className="stat-label">Directorio público</p>
          <h1 className="text-3xl font-black tracking-tight text-[var(--foreground)] md:text-4xl">
            Estaciones {getSystemName()} {getCityName()}
          </h1>
          <p className="text-base text-[var(--muted)] md:text-lg">
            Busca una estación y filtra por bicis, huecos, disponibilidad o índice de actividad. Así podrás encontrar una opción útil ahora o analizar la red con más calma.
          </p>
          <p className="text-sm text-[var(--muted)]">
            ¿Buscas el número total de estaciones? Consulta{' '}
            <TrackedLink href={appRoutes.cuantasEstaciones()} className="text-[var(--primary)] underline underline-offset-2">
              cuántas estaciones tiene {getSystemName()} {getCityName()}
            </TrackedLink>{' '}
            o resuelve dudas en las{' '}
            <TrackedLink href={appRoutes.faq()} className="text-[var(--primary)] underline underline-offset-2">
              preguntas frecuentes
            </TrackedLink>
            .
          </p>
        </header>
        <StationsDirectory stationRows={stationRows} />
      </div>
    </PageShell>
  );
}
