import { createFileRoute } from '@tanstack/react-router';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { buildSeoHead } from '@/lib/seo-head'
import { z } from 'zod';
import { PublicSearchForm } from '@/app/_components/PublicSearchForm';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { CompareHubContent } from '@/app/comparar/_components/CompareHubContent';
import { appRoutes } from '@/lib/routes';
import { PageShell } from '@/components/layout/page-shell';
import { getCompareHubLoaderData } from '@/server-functions/comparar';
import { ObservatoryEventTracker } from '@/app/_components/ObservatoryEventTracker';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { toJsonLdScript } from '@/lib/structured-data';
import { RouteErrorReporter } from '@/lib/route-error-reporting';

export const Route = createFileRoute('/comparar')({
  ssr: 'data-only',
  validateSearch: z.object({
    dimension: z.string().optional(),
    left: z.string().optional(),
    right: z.string().optional(),
    scope: z.string().optional(),
  }),
  head: () =>
    buildSeoHead({
      title: `Comparar estaciones y barrios de ${getSystemName()} ${getCityName()}`,
      socialTitle: `Comparador de ${getSystemName()} ${getCityName()} | ${getBrandName()}`,
      description: `Compara estaciones, barrios, meses y horarios para entender cómo cambia la disponibilidad y la actividad de ${getSystemName()} ${getCityName()}.`,
      path: appRoutes.compare(),
      robots: 'noindex, follow',
    }),
  loader: () => getCompareHubLoaderData(),
  errorComponent: CompareErrorPage,
  component: ComparePage,
});

function CompareErrorPage({ error }: { error: unknown }) {
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.compare" />
      <ObservatoryEventTracker name="comparison_validated_viewed" source="comparison_hub" routeKey="compare" />
      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">Comparador no disponible</p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          No se pudo cargar el comparador
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
          Vuelve a intentarlo en unos minutos o revisa el estado general de cobertura.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink href={appRoutes.status()} className="ui-primary-button">Ver estado</TrackedLink>
          <TrackedLink href={appRoutes.explore()} className="ui-inline-action">Ir a explorar</TrackedLink>
        </div>
      </header>
    </PageShell>
  );
}

function ComparePage() {
  const { breadcrumbs, structuredData, comparisonData } = Route.useLoaderData();
  const search = Route.useSearch();
  const initialQuery = {
    dimensionId: search.dimension ?? null,
    leftId: search.left ?? null,
    rightId: search.right ?? null,
    scopeId: search.scope ?? null,
  };

  return (
    <PageShell>
      <PublicPageViewTracker routeKey="compare" pageType="compare_hub" template="compare_hub" />
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: toJsonLdScript(structuredData),
        }}
      />

      <header className="ui-page-hero">
        <SiteBreadcrumbs items={breadcrumbs} />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-4xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              Asistente de comparación
            </p>
            <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
              Compara y decide en un vistazo
            </h1>
            <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
              Elige dos estaciones, barrios o periodos y lee una conclusión clara sobre la
              disponibilidad de {getSystemName()}. Sin registro: tus estaciones guardadas se quedan en este
              dispositivo.
            </p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex flex-wrap gap-3">
            <TrackedLink href={appRoutes.dashboardView('research')}
              className="ui-primary-button"
            >
              Ver más detalle en el mapa
            </TrackedLink>
            <TrackedLink href={appRoutes.explore()}
              className="ui-inline-action"
            >
              Explorar otras herramientas
            </TrackedLink>
          </div>
          <PublicSearchForm />
        </div>
      </header>

      <CompareHubContent initialQuery={initialQuery} data={comparisonData} />
    </PageShell>
  );
}
