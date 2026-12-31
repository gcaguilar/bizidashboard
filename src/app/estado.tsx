import { createFileRoute } from '@tanstack/react-router';
import { buildSeoHead } from '@/lib/seo-head'
import { useState } from 'react';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { PublicSearchForm } from '@/app/_components/PublicSearchForm';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import { formatMonthLabel } from '@/lib/months';
import { appRoutes, toAbsoluteRouteUrl } from '@/lib/routes';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import {
  formatStatusDateTime,
  formatStatusNumber,
  getApiVersionLabel,
  getCoverageLabel,
  getDatasetVersionLabel,
  getHealthLabel,
  getHealthToneClasses,
  getObservedCadenceLabel,
  getPipelineLagLabel,
} from '@/lib/system-status';
import { StatusBanner } from '@/app/dashboard/_components/StatusBanner';
import { PageShell } from '@/components/layout/page-shell';
import { getSystemStatusPageData } from '@/server-functions/estado';
import { productTerms } from '@/lib/product-copy';
import { toJsonLdScript } from '@/lib/structured-data';
import { Alert } from '@/components/ui/alert';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';

export const Route = createFileRoute('/estado')({
  head: () =>
    buildSeoHead({
      title: `Cobertura y estado de datos de ${getBrandName()} · ${getCityName()}`,
      description: `Comprueba si los datos de ${getSystemName()} ${getCityName()} están frescos, qué cobertura tienen y si hay incidencias que afecten al mapa avanzado, la API o los informes.`,
      socialDescription: `Comprueba si los datos de ${getSystemName()} ${getCityName()} están frescos, qué cobertura tienen y si hay incidencias activas.`,
      path: appRoutes.status(),
    }),
  loader: () => getSystemStatusPageData(),
  component: SystemStatusPage,
});

function SystemStatusPage() {
  const { status, stationsGeneratedAt, dataset, availableMonths, latestMonth, incidents, capabilities, activeIncidentCount, activeStationsCount, networkBalance } = Route.useLoaderData();
  const cityName = getCityName();
  const breadcrumbs = createRootBreadcrumbs({
    label: 'Estado',
    href: appRoutes.status(),
  });
  const healthLabel = getHealthLabel(status.pipeline.healthStatus);
  const healthChipState =
    status.pipeline.healthStatus === 'healthy'
      ? 'success'
      : status.pipeline.healthStatus === 'degraded'
        ? 'warning'
        : 'error';
  const [showTechnical, setShowTechnical] = useState(false);
  const relatedLinks = [
    {
      href: appRoutes.methodology(),
      label: 'Metodología',
      description: 'Cómo se calculan las métricas y los límites de cobertura.',
    },
    {
      href: appRoutes.developers(),
      label: 'API y datos abiertos',
      description: 'Endpoints, descargas y versión publicada de la API.',
    },
    {
      href: appRoutes.faq(),
      label: 'Preguntas frecuentes',
      description: 'Respuestas sobre la red, los datos y el proyecto.',
    },
    {
      href: appRoutes.contacto(),
      label: 'Contacto',
      description: 'Correcciones, prensa y colaboración.',
    },
  ];
  const summaryCards = [
    {
      label: 'Última muestra útil',
      value: formatStatusDateTime(dataset.lastUpdated.lastSampleAt),
      hint: 'Es la referencia que usan el mapa, los informes y la API.',
    },
    {
      label: 'Frecuencia de actualización',
      value: getObservedCadenceLabel(status),
      hint: `Objetivo: que los datos tengan menos de ${Math.round(status.quality.freshness.maxAgeSeconds / 60)} min de retraso.`,
    },
    {
      label: 'Historial disponible',
      value: getCoverageLabel(dataset),
      hint: `${formatStatusNumber(dataset.coverage.totalStations)} estaciones con cobertura acumulada.`,
    },
    {
      label: 'Estaciones activas',
      value: formatStatusNumber(activeStationsCount),
      hint: 'Estaciones vistas en la muestra más reciente.',
    },
    {
      label: 'Registros almacenados',
      value: formatStatusNumber(dataset.stats.totalSamples),
      hint: 'Base disponible para ver el histórico, comparar y ordenar estaciones.',
    },
    {
      label: 'Atraso en los datos',
      value: getPipelineLagLabel(status),
      hint: 'Tiempo aproximado desde la última recogida válida.',
    },
    {
      label: 'Versión de datos',
      value: getDatasetVersionLabel(dataset),
      hint: 'Identificador creado a partir de la última muestra útil y los datos acumulados.',
    },
    {
      label: 'Versión de la API',
      value: getApiVersionLabel(),
      hint: 'Versión publicada en la especificación OpenAPI.',
    },
    {
      label: 'Última actualización de informes',
      value: formatStatusDateTime(availableMonths.generatedAt),
      hint: latestMonth ? `Último mes indexable ${formatMonthLabel(latestMonth)}.` : 'Sin meses publicados todavía.',
    },
    {
      label: 'Problemas activos',
      value: formatStatusNumber(activeIncidentCount),
      hint: activeIncidentCount > 0 ? 'Conviene revisarlas antes de usar los datos.' : 'No hay incidencias activas detectadas.',
    },
  ] as const;

  return (
    <PageShell>
      <PublicPageViewTracker pageType="status" template="system_status" pageSlug="estado" />

      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: toJsonLdScript({
            '@context': 'https://schema.org',
            '@graph': [
              buildBreadcrumbStructuredData(breadcrumbs),
              {
                '@type': 'Dataset',
                name: `Estado del sistema ${cityName}`,
                description:
                  'Cobertura, frescura, versiones e incidencias de los datos públicos.',
                url: toAbsoluteRouteUrl(appRoutes.status()),
              },
            ],
          }),
        }}
      />

      <InteriorHeader
        breadcrumbs={breadcrumbs.map((item) => ({
          label: item.label,
          href: item.href ?? undefined,
        }))}
        title={`Estado de los datos de ${cityName}`}
        meta={
          <>
            <span className="ui-chip">{productTerms.dataStatus.label}</span>
            <span className="ui-chip">Última muestra {formatStatusDateTime(dataset.lastUpdated.lastSampleAt)}</span>
            <span className="ui-chip" data-state={healthChipState}>
              {healthLabel}
            </span>
            <span className="ui-chip">{dataset.coverage.totalDays} días de cobertura</span>
            <span className="ui-chip">API {getApiVersionLabel()}</span>
          </>
        }
        description="Comprueba si los datos se están actualizando bien, cuánto histórico puedes consultar y si hay alguna incidencia que afecte al mapa, la API o los informes."
        actions={
          <div className="grid w-full gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="flex flex-wrap gap-3">
              <TrackedLink
                href={appRoutes.dashboard()}
                navigationEvent={{
                  source: 'status_hero',
                  destination: 'dashboard_home',
                  sourceRole: 'utility',
                  destinationRole: 'dashboard',
                  transitionKind: 'to_dashboard',
                }}
                className="ui-primary-button"
              >
                Ver estaciones en el mapa
              </TrackedLink>
              <TrackedLink
                href={appRoutes.developers()}
                ctaEvent={{
                  source: 'status_hero',
                  ctaId: 'api_open',
                  destination: 'developers',
                  entityType: 'api',
                  sourceRole: 'utility',
                  destinationRole: 'utility',
                  transitionKind: 'within_public',
                }}
                className="ui-inline-action"
              >
                Ver API y datos abiertos
              </TrackedLink>
              <TrackedLink
                href={appRoutes.methodology()}
                navigationEvent={{
                  source: 'status_hero',
                  destination: 'methodology',
                  sourceRole: 'utility',
                  destinationRole: 'utility',
                  transitionKind: 'within_public',
                }}
                className="ui-inline-action"
              >
                Cómo se calculan los datos
              </TrackedLink>
            </div>

            <PublicSearchForm />
          </div>
        }
      />

      <StatusBanner
        status={status}
        stationsGeneratedAt={stationsGeneratedAt}
        coverage={dataset.coverage}
        lastSampleAt={dataset.lastUpdated.lastSampleAt}
      />

      <section className="ui-section-card border-2">
        <div className="flex flex-wrap items-center gap-3">
          <div
            aria-hidden="true"
            className={`h-4 w-4 rounded-full ${status.pipeline.healthStatus === 'healthy' ? 'bg-[var(--success)]' : status.pipeline.healthStatus === 'degraded' ? 'bg-[var(--warning)]' : 'bg-[var(--danger)]'}`}
          />
          <p className="text-lg font-bold text-[var(--foreground)]">
            {healthLabel === 'Saludable' ? 'Los datos se reciben con normalidad' : healthLabel === 'Degradado' ? 'Los datos se reciben con algunas limitaciones' : 'Hay incidencias en la recogida de datos'}
          </p>
          <span className="ui-chip">
            {activeIncidentCount > 0 ? `${activeIncidentCount} incidencias activas` : 'Sin incidencias'}
          </span>
          <span className="ui-chip">
            {getPipelineLagLabel(status)}
          </span>
        </div>
        {activeIncidentCount > 0 ? (
          <Alert variant="warning">Hay incidencias activas que pueden afectar a la fiabilidad de los datos.</Alert>
        ) : status.pipeline.healthStatus === 'healthy' ? (
          <Alert variant="success" role="status">Los datos están al día y se reciben con normalidad.</Alert>
        ) : null}
        <p className="mt-2 text-sm text-[var(--muted)]">
          <span className="font-semibold text-[var(--foreground)]">{productTerms.networkBalance.label}: {networkBalance.label}</span>. {networkBalance.explanation} Este dato habla de bicis y huecos disponibles, no de la calidad del sistema de datos.
        </p>
      </section>

      <section className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        <article className="ui-metric-card">
          <p className="stat-label">Última muestra útil</p>
          <p className="text-sm font-semibold text-[var(--foreground)]">{formatStatusDateTime(dataset.lastUpdated.lastSampleAt)}</p>
        </article>
        <article className="ui-metric-card">
          <p className="stat-label">Retraso en los datos</p>
          <p className="text-sm font-semibold text-[var(--foreground)]">{getPipelineLagLabel(status)}</p>
        </article>
        <article className="ui-metric-card">
          <p className="stat-label">Estaciones activas</p>
          <p className="text-sm font-semibold text-[var(--foreground)]">{formatStatusNumber(activeStationsCount)}</p>
        </article>
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.95fr)]">
        <article className="ui-section-card">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Incidentes
            </p>
            <h2 className="text-xl font-black text-[var(--foreground)]">Avisos importantes</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Aquí verás cualquier problema que pueda cambiar cómo interpretas los datos. Si no hay avisos, la recogida funciona de forma estable.
            </p>
          </div>

          <div className="space-y-3">
            {incidents.map((incident) => (
              <article
                key={incident.id}
                className={`rounded-xl border px-4 py-3 ${getHealthToneClasses(incident.severity)}`}
              >
                <p className="text-sm font-semibold">{incident.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-current/90">{incident.description}</p>
              </article>
            ))}
          </div>
        </article>

        <article className="ui-section-card">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Fuente y versiones
            </p>
          <h2 className="text-xl font-black text-[var(--foreground)]">La fuente de los datos</h2>
          </div>
          <div className="space-y-3 text-sm text-[var(--muted)]">
            <div className="ui-metric-card">
              <p className="stat-label">Proveedor</p>
              <p className="text-sm font-semibold text-[var(--foreground)]">{dataset.source.provider}</p>
            </div>
            <div className="ui-metric-card min-w-0">
              <p className="stat-label">Discovery GBFS</p>
              <a
                href={dataset.source.gbfsDiscoveryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ui-inline-action ui-source-url w-full min-w-0"
              >
                {dataset.source.gbfsDiscoveryUrl}
              </a>
            </div>
            <div className="ui-metric-card">
              <p className="stat-label">Versión de datos</p>
              <p className="text-sm font-semibold text-[var(--foreground)]">{getDatasetVersionLabel(dataset)}</p>
            </div>
            <div className="ui-metric-card">
              <p className="stat-label">Último informe publicado</p>
              <p className="text-sm font-semibold text-[var(--foreground)]">
                {latestMonth ? formatMonthLabel(latestMonth) : 'Sin informes'}
              </p>
            </div>
          </div>
        </article>
      </section>

      <section className="ui-section-card">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
            Detalles técnicos
          </p>
          <h2 className="text-xl font-black text-[var(--foreground)]">Detalles para quien quiera profundizar</h2>
          <button
            type="button"
            aria-expanded={showTechnical}
            aria-controls="status-technical-details"
            onClick={() => setShowTechnical(v => !v)}
            className="ui-inline-action mt-2"
          >
            {showTechnical ? 'Ocultar detalles' : 'Mostrar detalles'}
          </button>
        </div>
        {showTechnical && (
          <section
            id="status-technical-details"
            className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-5"
          >
            {summaryCards.map((card) => (
              <article key={card.label} className="ui-metric-card">
                <p className="stat-label">{card.label}</p>
                <p className="text-sm font-semibold leading-snug text-[var(--foreground)]">{card.value}</p>
                <p className="text-xs text-[var(--muted)]">{card.hint}</p>
              </article>
            ))}
          </section>
        )}
      </section>

      <section className="ui-section-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Servicios conectados
            </p>
            <h2 className="text-xl font-black text-[var(--foreground)]">Estado por servicio</h2>
          </div>
          <TrackedLink href={appRoutes.compare()}
            className="ui-inline-action"
          >
            Abrir comparador
          </TrackedLink>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {capabilities.map((capability) => (
            <TrackedLink
              key={capability.id}
              to={capability.href}
              className={`ui-surface-block ui-surface-block-interactive ${getHealthToneClasses(capability.state)}`}
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-current/80">
                {capability.label}
              </p>
              <p className="mt-2 text-base font-bold text-current">{getHealthLabel(capability.state)}</p>
              <p className="mt-2 text-sm leading-relaxed text-current/90">{capability.description}</p>
            </TrackedLink>
          ))}
        </div>
      </section>

      <RelatedContent links={relatedLinks} />
    </PageShell>
  );
}
