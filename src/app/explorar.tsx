import { createFileRoute, useLocation } from '@tanstack/react-router';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { useEffect } from 'react';
import { z } from 'zod';
import { PageShell } from '@/components/layout/page-shell';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { getExploreLoaderData } from '@/server-functions/explorar';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { appRoutes } from '@/lib/routes';
import { buildSeoHead } from '@/lib/seo-head';
import type { GlobalSearchResponse } from '@/lib/global-search';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import {
  buildSearchNoResultsEvent,
  buildSearchResultSelectEvent,
  buildSearchResultsViewEvent,
  resolveRouteKeyFromPathname,
  trackEvent,
} from '@/lib/analytics';

export const Route = createFileRoute('/explorar')({
  ssr: 'data-only',
  validateSearch: z.object({
    q: z.string().trim().max(200).optional(),
  }),
  head: () =>
    buildSeoHead({
      title: `Explorar datos de ${getSystemName()} ${getCityName()} - ${getBrandName()}`,
      description:
        `Hub de herramientas para analizar datos de ${getSystemName()} ${getCityName()}: mapas, alertas, comparativas, histórico y movilidad.`,
      path: appRoutes.explore(),
      robots: 'noindex, follow',
    }),
  loaderDeps: ({ search }) => ({ q: search.q }),
  loader: ({ deps, context }) =>
    getExploreLoaderData({
      data: {
        q: deps.q,
        locale: (context as { locale?: 'es' | 'en' } | undefined)?.locale ?? 'es',
      },
    }),
  errorComponent: ExploreErrorPage,
  component: ExplorePage,
});

function ExploreErrorPage({ error }: { error: unknown }) {
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.explore" />
      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">Hub no disponible</p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          No se pudo cargar Explorar
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
          Intenta recargar en unos minutos o revisa el estado de datos del sistema.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink href={appRoutes.status()} className="ui-primary-button">Ver estado</TrackedLink>
          <TrackedLink href={appRoutes.statsHub()} className="ui-inline-action">Ir a estadísticas</TrackedLink>
        </div>
      </header>
    </PageShell>
  );
}

function ExploreSearchResults({
  searchQuery,
  searchResults,
}: {
  searchQuery: string;
  searchResults: GlobalSearchResponse;
}) {
  const pathname = useLocation().pathname;
  const routeKey = resolveRouteKeyFromPathname(pathname);
  const surface = pathname?.startsWith('/dashboard') ? ('dashboard' as const) : ('public' as const);
  const hasMatches = searchResults.totalMatches > 0;

  useEffect(() => {
    const base = {
      surface,
      routeKey,
      source: 'explore_search',
      searchType: 'global',
      section: 'explore_results',
    };

    if (hasMatches) {
      trackEvent(buildSearchResultsViewEvent({
        ...base,
        resultsCount: searchResults.totalMatches,
      }));
      return;
    }

    trackEvent(buildSearchNoResultsEvent({
      ...base,
      queryLength: searchQuery.length,
    }));
  }, [hasMatches, routeKey, searchQuery.length, searchResults.totalMatches, surface]);

  return (
    <section className="ui-section-card">
      <h2 className="text-xl font-black text-[var(--foreground)]">
        Resultados para &ldquo;{searchQuery}&rdquo;
      </h2>
      {!hasMatches && (
        <p className="mt-2 text-sm text-[var(--muted)]">
          No hay resultados para esta búsqueda. Prueba con el nombre de una estación, un barrio, un destino, un acontecimiento o una herramienta.
        </p>
      )}
      {searchResults.groups
        .filter((group) => group.results.length > 0)
        .map((group) => (
          <div key={group.id} className="mt-4">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">{group.title}</h3>
            <div className="mt-2 grid gap-3 md:grid-cols-2">
              {group.results.map((result) => (
                <TrackedLink
                  key={result.id}
                  href={result.href}
                  trackingEvent={buildSearchResultSelectEvent({
                    surface: 'public',
                    routeKey: 'explore',
                    source: 'explore_search',
                    searchType: 'global_search',
                    section: 'explore_hub',
                    action: 'open_result',
                  })}
                  className="ui-surface-block ui-surface-block-interactive flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">{result.badge}</p>
                    <p className="mt-0.5 text-sm font-semibold text-[var(--foreground)]">{result.title}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--muted)]">{result.description}</p>
                  </div>
                </TrackedLink>
              ))}
            </div>
          </div>
        ))}
    </section>
  );
}

function ExplorePage() {
  const { sections, breadcrumbs, latestMonth, searchQuery, searchResults } = Route.useLoaderData();

  return (
    <PageShell>
      <PublicPageViewTracker routeKey="explore" pageType="explore_hub" template="explore_hub" />
      <SiteBreadcrumbs items={breadcrumbs} />

      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">Hub de herramientas</p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">Explorar datos de {getSystemName()} {getCityName()}</h1>
        <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
          Elige cómo quieres entender {getSystemName()}: mapa, alertas, comparativas, histórico o movimiento entre zonas.
          {latestMonth ? ` Último informe mensual disponible: ${latestMonth}.` : ''}
        </p>
      </header>

      {searchQuery && searchResults && (
        <ExploreSearchResults searchQuery={searchQuery} searchResults={searchResults} />
      )}

      {sections.map((section) => (
        <section key={section.id} className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">{section.title}</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">{section.description}</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {section.items.map((item) => (
              <TrackedLink
                key={item.id}
                href={item.href}
                navigationEvent={{
                  source: 'explore_hub',
                  destination: item.id,
                  sourceRole: 'hub',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
                className="ui-surface-block ui-surface-block-interactive group flex items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">{item.eyebrow}</p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--foreground)]">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--muted)]">{item.description}</p>
                </div>
                <span className="shrink-0 text-xs font-bold text-[var(--primary)] group-hover:underline">{item.destinationLabel}</span>
              </TrackedLink>
            ))}
          </div>
        </section>
      ))}
    </PageShell>
  );
}
