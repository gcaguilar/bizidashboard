import { createFileRoute } from '@tanstack/react-router';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { buildSeoHead } from '@/lib/seo-head'
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs, navBreadcrumb } from '@/lib/breadcrumbs';
import { appRoutes, toAbsoluteRouteUrl } from '@/lib/routes';
import { PageShell } from '@/components/layout/page-shell';
import { toJsonLdScript } from '@/lib/structured-data';

export const Route = createFileRoute('/estadisticas/')({
  head: () =>
    buildSeoHead({
      title: `Estadísticas ${getSystemName()} ${getCityName()} - ${getBrandName()}`,
      description: `Explora estadísticas de ${getSystemName()} ${getCityName()}: estaciones, barrios, horarios, viajes y más.`,
      path: appRoutes.statsHub(),
    }),
  component: EstadisticasHubPage,
});

function EstadisticasHubPage() {
  const canonicalPath = appRoutes.statsHub();
  const breadcrumbs = createRootBreadcrumbs(navBreadcrumb('stats'));
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs),
      {
        '@type': 'CollectionPage',
        name: `Estadísticas ${getSystemName()} ${getCityName()}`,
        description: `Estadísticas públicas de estaciones, barrios, horarios y evolución de ${getSystemName()} ${getCityName()}.`,
        url: toAbsoluteRouteUrl(canonicalPath),
      },
    ],
  };

  return (
    <PageShell>
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }} />
      <div className="mx-auto mb-4 w-full max-w-[1280px]">
        <SiteBreadcrumbs items={breadcrumbs} />
      </div>
      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">Datos públicos de {getSystemName()}</p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">¿Qué quieres saber de {getSystemName()} {getCityName()}?</h1>
        <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
          Elige una entrada según lo que necesitas: encontrar bici, analizar problemas o revisar evolución histórica.
        </p>
        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <TrackedLink href={appRoutes.advancedMap()} ctaEvent={{ source: 'stats_hub_hero', ctaId: 'open_map', destination: 'stats_map', sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }} className="ui-primary-button">Abrir mapa avanzado</TrackedLink>
          <TrackedLink href={appRoutes.statsEstaciones()} ctaEvent={{ source: 'stats_hub_hero', ctaId: 'browse_stations', destination: 'stats_estaciones', sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }} className="ui-inline-action">Buscar estación</TrackedLink>
        </div>
        <div className="mt-5 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary)]/8 p-4 text-sm text-[var(--foreground)]">
          <strong>Respuesta rápida:</strong> a 20/10/2026 la red tenía 276 estaciones operativas.
          Aquí puedes ver cuántas tienen bicis, cuáles acumulan más problemas y cómo evoluciona el
          uso. Si buscas el número actualizado, abre el{' '}
          <TrackedLink href={appRoutes.cuantasEstaciones()} className="text-[var(--primary)] underline underline-offset-2">dato de estaciones</TrackedLink>{' '}
          o las{' '}
          <TrackedLink href={appRoutes.faq()} className="text-[var(--primary)] underline underline-offset-2">preguntas frecuentes</TrackedLink>.
        </div>
      </header>
      <section className="mb-6 sm:mb-10">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)] mb-3">Necesito una bici ahora</p>
        <div className="grid gap-4 md:grid-cols-2">
          <TrackedLink href={appRoutes.advancedMap()} ctaEvent={{ source: 'stats_hub_needs_bike', ctaId: 'open_map', destination: 'stats_map', sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }} className="ui-surface-block ui-surface-block-interactive block">
            <p className="mt-2 text-base font-black text-[var(--foreground)]">Mapa avanzado</p>
            <p className="mt-1 text-[11px] text-[var(--muted)]">Abre el panel con mapa, filtros y estaciones cercanas.</p>
          </TrackedLink>
          <TrackedLink href={appRoutes.statsEstaciones()} ctaEvent={{ source: 'stats_hub_needs_bike', ctaId: 'browse_stations', destination: 'stats_estaciones', sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }} className="ui-surface-block ui-surface-block-interactive block">
            <p className="mt-2 text-base font-black text-[var(--foreground)]">Estaciones con más bicis</p>
            <p className="mt-1 text-[11px] text-[var(--muted)]">Filtra por bicis, huecos, favoritas o estaciones casi vacías.</p>
          </TrackedLink>
        </div>
      </section>
      <section className="mb-6 sm:mb-10">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)] mb-3">Quiero analizar uso y problemas</p>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <TrackedLink href={appRoutes.statsEstaciones()} ctaEvent={{ source: 'stats_hub_analyze', ctaId: 'station_ranking', destination: 'stats_estaciones', sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }} className="ui-surface-block ui-surface-block-interactive block">
            <p className="mt-2 text-base font-black text-[var(--foreground)]">Ranking de estaciones</p>
            <p className="mt-1 text-[11px] text-[var(--muted)]">Detecta estaciones con más actividad o más horas con problemas.</p>
          </TrackedLink>
          <TrackedLink href={appRoutes.statsBarrios()} ctaEvent={{ source: 'stats_hub_analyze', ctaId: 'districts', destination: 'stats_barrios', sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }} className="ui-surface-block ui-surface-block-interactive block">
            <p className="mt-2 text-base font-black text-[var(--foreground)]">Barrios de {getCityName()}</p>
            <p className="mt-1 text-[11px] text-[var(--muted)]">Compara actividad y disponibilidad por zona.</p>
          </TrackedLink>
          <TrackedLink href={appRoutes.statsHorarios()} ctaEvent={{ source: 'stats_hub_analyze', ctaId: 'horarios', destination: 'stats_horarios', sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }} className="ui-surface-block ui-surface-block-interactive block">
            <p className="mt-2 text-base font-black text-[var(--foreground)]">Horarios y patrones</p>
            <p className="mt-1 text-[11px] text-[var(--muted)]">Descubre cuándo hay más actividad.</p>
          </TrackedLink>
        </div>
      </section>
      <section>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)] mb-3">Quiero ver evolución</p>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <TrackedLink href={appRoutes.statsEvolucion()} ctaEvent={{ source: 'stats_hub_evolution', ctaId: 'evolucion', destination: 'stats_evolucion', sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }} className="ui-surface-block ui-surface-block-interactive block">
            <p className="mt-2 text-base font-black text-[var(--foreground)]">Timelapse de la red</p>
            <p className="mt-1 text-[11px] text-[var(--muted)]">Reproduce cómo cambia la disponibilidad de cada estación desde el inicio de los datos.</p>
          </TrackedLink>
          <TrackedLink href={appRoutes.statsViajes()} ctaEvent={{ source: 'stats_hub_evolution', ctaId: 'viajes', destination: 'stats_viajes', sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }} className="ui-surface-block ui-surface-block-interactive block">
            <p className="mt-2 text-base font-black text-[var(--foreground)]">Viajes e informes</p>
            <p className="mt-1 text-[11px] text-[var(--muted)]">Tendencias diarias, mensuales y archivo de informes.</p>
          </TrackedLink>
          <TrackedLink href={appRoutes.statsRedistribucion()} ctaEvent={{ source: 'stats_hub_evolution', ctaId: 'redistribucion', destination: 'stats_redistribucion', sourceRole: 'hub', destinationRole: 'hub', transitionKind: 'within_public' }} className="ui-surface-block ui-surface-block-interactive block">
            <p className="mt-2 text-base font-black text-[var(--foreground)]">Redistribución</p>
            <p className="mt-1 text-[11px] text-[var(--muted)]">Estaciones que necesitan que se muevan bicis donde hacen falta.</p>
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}
