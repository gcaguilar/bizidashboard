import { createFileRoute } from '@tanstack/react-router';
import { appRoutes } from '@/lib/routes'
import { buildSeoHead } from '@/lib/seo-head'
import { buildBreadcrumbStructuredData, createRootBreadcrumbs, navBreadcrumb } from '@/lib/breadcrumbs'
import { toAbsoluteRouteUrl } from '@/lib/routes'
import { PageShell } from '@/components/layout/page-shell';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { StationsDirectory } from '@/app/estadisticas/estaciones/_components/StationsDirectory';
import { StationsSkeleton } from '@/app/estadisticas/estaciones/_components/StationsSkeleton';
import { getStationsDirectoryEntries } from '@/app/estadisticas/estaciones/_components/stations-directory-data';
import { getStationsDirectoryCopy } from '@/app/estadisticas/estaciones/_components/stations-directory-copy';
import { formatInteger } from '@/lib/format';
import { useT } from '@/lib/i18n/use-locale';
import { toJsonLdScript } from '@/lib/structured-data';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';

export const Route = createFileRoute('/estadisticas/estaciones/')({
  loader: () => getStationsDirectoryEntries(),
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
  const { locale } = useT();
  const copy = getStationsDirectoryCopy(locale);
  const systemName = getSystemName();
  const cityName = getCityName();
  const canonicalPath = '/estadisticas/estaciones';
  const breadcrumbs = createRootBreadcrumbs(navBreadcrumb('stats-estaciones'));
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs),
      {
        '@type': 'CollectionPage',
        name: `Estaciones ${systemName} ${cityName}`,
        description: `Ranking y disponibilidad actual de estaciones de ${systemName} ${cityName}.`,
        url: toAbsoluteRouteUrl(canonicalPath),
      },
    ],
  };
  const relatedLinks = [
    {
      href: appRoutes.statsBarrios(),
      label: copy.relatedDistrictsLabel({ city: cityName }),
      description: copy.relatedDistrictsDescription,
    },
    {
      href: appRoutes.advancedMap(),
      label: copy.relatedMapLabel,
      description: copy.relatedMapDescription,
    },
    {
      href: appRoutes.methodology(),
      label: copy.relatedMethodologyLabel,
      description: copy.relatedMethodologyDescription,
    },
    {
      href: appRoutes.status(),
      label: copy.relatedStatusLabel,
      description: copy.relatedStatusDescription,
    },
  ];

  return (
    <PageShell>
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }} />
      <SiteBreadcrumbs items={breadcrumbs} />
      <InteriorHeader
        title={copy.title({ system: systemName, city: cityName })}
        meta={
          <>
            <span className="ui-chip">{copy.eyebrow}</span>
            <span className="ui-chip">
              {copy.stationCount(formatInteger(stationRows.length, locale))}
            </span>
          </>
        }
        description={
          <div className="space-y-2">
            <p>{copy.description}</p>
            <p className="text-sm text-[var(--muted)]">
              {copy.totalQuestion}
              <TrackedLink
                href={appRoutes.cuantasEstaciones()}
                className="text-[var(--primary)] underline underline-offset-2"
              >
                {copy.totalLink({ system: systemName, city: cityName })}
              </TrackedLink>
              {copy.introOr}
              <TrackedLink
                href={appRoutes.faq()}
                className="text-[var(--primary)] underline underline-offset-2"
              >
                {copy.faqLink}
              </TrackedLink>
              {copy.introEnd}
            </p>
          </div>
        }
      />
      <StationsDirectory stationRows={stationRows} />
      <RelatedContent links={relatedLinks} />
    </PageShell>
  );
}
