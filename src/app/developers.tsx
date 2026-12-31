import { createFileRoute } from '@tanstack/react-router';
import { buildSeoHead } from '@/lib/seo-head';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { DeveloperApiRegistration } from '@/app/_components/DeveloperApiRegistration';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { PublicSearchForm } from '@/app/_components/PublicSearchForm';
import { TrackedAnchor } from '@/app/_components/TrackedAnchor';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { buildBreadcrumbStructuredData } from '@/lib/breadcrumbs';
import { shouldShowDataStateNotice } from '@/lib/data-state';
import { formatMonthLabel } from '@/lib/months';
import { openApiDocument } from '@/lib/openapi-document';
import { appRoutes } from '@/lib/routes';
import { buildItemListStructuredData, toJsonLdScript } from '@/lib/structured-data';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { PageShell } from '@/components/layout/page-shell';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';
import { Card } from '@/components/ui/card';
import { formatStatusDateTime } from '@/lib/system-status';
import { getDevelopersPageData } from '@/server-functions/developers';
import { ObservatoryEventTracker } from '@/app/_components/ObservatoryEventTracker';
import { DeveloperCodeExamples } from '@/app/developers/_components/DeveloperCodeExamples';
import { DeveloperCopyButton } from '@/app/developers/_components/DeveloperCopyButton';
import {
  DEVELOPER_ANCHORS,
  getDeveloperEndpointAnchorId,
  type DeveloperEndpointDoc,
} from '@/app/developers/_components/developers-content';

const OPENAPI_DESTINATION = 'openapi';

function buildOpenApiCtaEvent(
  source: 'developers_hero' | 'developers_endpoints' | 'developers_downloads'
) {
  return {
    source,
    ctaId: 'api_open',
    destination: OPENAPI_DESTINATION,
    entityType: 'api',
    sourceRole: 'utility',
    destinationRole: 'utility',
    transitionKind: 'within_public',
  } as const;
}

function buildHeroCtaEvent(ctaId: string, destination: string) {
  return {
    source: 'developers_hero',
    ctaId,
    destination,
    entityType: 'api',
    sourceRole: 'hub',
    destinationRole: 'utility',
    transitionKind: 'within_public',
  } as const;
}

function buildNavigation(source: string, destination: string) {
  return {
    source,
    destination,
    sourceRole: 'utility',
    destinationRole: 'utility',
    transitionKind: 'within_public',
  } as const;
}

function RichText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);

  return (
    <>
      {parts.map((part, index) =>
        part.startsWith('`') && part.endsWith('`') ? (
          <code
            key={index}
            className="rounded bg-[var(--secondary)] px-1 py-0.5 font-mono text-[0.92em] text-[var(--foreground)]"
          >
            {part.slice(1, -1)}
          </code>
        ) : (
          <span key={index}>{part}</span>
        )
      )}
    </>
  );
}

function endpointParamsLabel(endpoint: DeveloperEndpointDoc): string {
  return endpoint.params.length > 0
    ? `Parámetros: ${endpoint.params.join(', ')}`
    : 'Sin parámetros destacados.';
}

export const Route = createFileRoute('/developers')({
  head: () =>
    buildSeoHead({
      title: `API y datos abiertos de ${getSystemName()} ${getCityName()} | ${getBrandName()}`,
      description: `API pública, ejemplos ejecutables, descargas CSV, metodología, versiones y citación de ${getSystemName()} ${getCityName()}.`,
      path: appRoutes.developers(),
    }),
  loader: () => getDevelopersPageData(),
  component: DevelopersPage,
});

function DevelopersPage() {
  const {
    siteUrl,
    cityName,
    systemName,
    breadcrumbs,
    latestMonth,
    endpointDocs,
    endpointGroups,
    datasetVersion,
    apiVersion,
    codeLicense,
    developersDataState,
    datasetTemporalCoverage,
    codeExamples,
    csvDownloads,
    resourceLinks,
    accessPaths,
    accessPolicies,
    methodologyLinks,
    useCases,
    academicUses,
    relatedLinks,
    citationText,
    changelog,
    datasetDownloadEntries,
    dataset,
    consultedAtLabel,
  } = Route.useLoaderData();

  const openApiVersion = openApiDocument.info.version;

  return (
    <PageShell>
      <ObservatoryEventTracker name="api_docs_opened" source="developers_hub" routeKey="developers" />
      <PublicPageViewTracker pageType="developers" template="developers_hub" pageSlug="developers" />

      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: toJsonLdScript({
            '@context': 'https://schema.org',
            '@graph': [
              buildBreadcrumbStructuredData(breadcrumbs),
              {
                '@type': 'TechArticle',
                name: `Developers y API ${cityName}`,
                description:
                  'Punto de entrada para consultar la API, descargar datos y entender versiones, ejemplos y límites.',
                url: `${siteUrl}${appRoutes.developers()}`,
                inLanguage: 'es',
              },
              {
                '@type': 'Dataset',
                name: `Dataset ${getSystemName()} ${cityName}`,
                description:
                  'Datos actuales, histórico agregado y descargas CSV que alimentan el mapa avanzado, los informes y los rankings.',
                url: `${siteUrl}${appRoutes.developers()}`,
                inLanguage: 'es',
                isAccessibleForFree: true,
                dateModified: dataset.coverage.generatedAt,
                ...(datasetTemporalCoverage ? { temporalCoverage: datasetTemporalCoverage } : {}),
                publisher: {
                  '@type': 'Organization',
                  name: getBrandName(),
                  url: siteUrl,
                },
                distribution: csvDownloads.map((item) => ({
                  '@type': 'DataDownload',
                  name: item.label,
                  description: item.detail,
                  encodingFormat: 'text/csv',
                  contentUrl: `${siteUrl}${item.href}`,
                })),
              },
              buildItemListStructuredData('Descargas CSV y dataset', datasetDownloadEntries),
            ],
          }),
        }}
      />

      <InteriorHeader
        title={`API y datos abiertos de ${systemName} en ${cityName}`}
        description={
          <>
            Consulta, descarga y reutiliza los datos de {systemName} {cityName}: API pública,
            ejemplos ejecutables, CSV, metodología, versiones y citación.
          </>
        }
        breadcrumbs={breadcrumbs.map((item) => ({
          label: item.label,
          href: item.href ?? undefined,
        }))}
        meta={
          <>
            <span className="ui-chip">OpenAPI {openApiDocument.openapi} · v{openApiVersion}</span>
            <span className="ui-chip">API v{apiVersion}</span>
            <span className="ui-chip">Datos {datasetVersion}</span>
            <span className="ui-chip">{endpointDocs.length} endpoints documentados</span>
          </>
        }
        actions={
          <>
            <div className="flex flex-wrap items-center gap-3">
              <TrackedLink
                href={`#${DEVELOPER_ANCHORS.downloads}`}
                ctaEvent={buildHeroCtaEvent('data_downloads', 'datasets')}
                className="ui-primary-button min-h-11"
              >
                Descargar datos
              </TrackedLink>
              <TrackedLink
                href={`#${DEVELOPER_ANCHORS.start}`}
                ctaEvent={buildHeroCtaEvent('api_start', 'api')}
                className="ui-secondary-button min-h-11"
              >
                Empezar con la API
              </TrackedLink>
              <TrackedLink
                href={appRoutes.api.openApi()}
                ctaEvent={buildOpenApiCtaEvent('developers_hero')}
                className="ui-inline-action min-h-11"
              >
                Descargar OpenAPI
              </TrackedLink>
              <TrackedLink
                href={appRoutes.status()}
                navigationEvent={buildNavigation('developers_hero', 'status')}
                className="ui-inline-action min-h-11"
              >
                Ver estado del sistema
              </TrackedLink>
              <TrackedLink
                href={appRoutes.methodology()}
                navigationEvent={buildNavigation('developers_hero', 'methodology')}
                className="ui-inline-action min-h-11"
              >
                Metodología
              </TrackedLink>
              <TrackedLink
                href={appRoutes.mcp()}
                navigationEvent={buildNavigation('developers_hero', 'mcp')}
                className="ui-inline-action min-h-11"
              >
                Conectar un asistente (MCP)
              </TrackedLink>
            </div>
            <PublicSearchForm
              className="w-full lg:ml-auto lg:max-w-md"
              eventSource="developers"
            />
          </>
        }
      />

      {shouldShowDataStateNotice(developersDataState) ? (
        <DataStateNotice
          state={developersDataState}
          subject="la API pública"
          description="La documentación sigue disponible, pero los datos actuales, el histórico y las exportaciones dependen del mismo estado que usa el mapa avanzado."
          href={appRoutes.status()}
          actionLabel="Revisar estado"
        />
      ) : null}

      <section
        className="ui-section-card"
        id={DEVELOPER_ANCHORS.access}
        aria-labelledby="developer-access-title"
      >
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
            Accesos
          </p>
          <h2 id="developer-access-title" className="text-xl font-black text-[var(--foreground)]">
            Investigar, Desarrollar, Visualizar
          </h2>
          <p className="mt-2 max-w-4xl text-sm text-[var(--muted)]">
            Elige por dónde entrar según lo que necesites: entender y citar los datos, integrar la
            API o explorar la red en las herramientas públicas.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {accessPaths.map((path) => (
            <article key={path.id} className="ui-metric-card flex flex-col">
              <p className="stat-label">{path.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                {path.description}
              </p>
              <ul className="mt-4 space-y-2">
                {path.links.map((link) => (
                  <li key={`${path.id}-${link.label}`}>
                    <TrackedLink
                      href={link.href}
                      ctaEvent={{
                        source: 'developers_access',
                        ctaId: `access_${path.id}`,
                        destination: path.id,
                        entityType: 'api',
                        sourceRole: 'hub',
                        destinationRole: 'utility',
                        transitionKind: 'within_public',
                      }}
                      className="ui-inline-action min-h-11"
                    >
                      {link.label}
                    </TrackedLink>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        <article className="ui-section-card">
          <p className="stat-label">Versión API</p>
          <p className="stat-value">{apiVersion}</p>
          <p className="text-xs text-[var(--muted)]">
            Versión de la especificación OpenAPI vigente; no confundir con la versión desplegada
            en <code>/api/version</code>.
          </p>
        </article>
        <article className="ui-section-card">
          <p className="stat-label">Versión de datos</p>
          <p className="text-sm font-semibold leading-snug text-[var(--foreground)]">
            {datasetVersion}
          </p>
          <p className="text-xs text-[var(--muted)]">
            Calculada a partir de la última muestra útil y del histórico agregado.
          </p>
        </article>
        <article className="ui-section-card">
          <p className="stat-label">Cobertura histórica</p>
          <p className="stat-value">{dataset.coverage.totalDays}</p>
          <p className="text-xs text-[var(--muted)]">
            {dataset.stats.totalSamples} muestras y {dataset.stats.totalStations} estaciones.
          </p>
        </article>
        <article className="ui-section-card">
          <p className="stat-label">Última generación</p>
          <p className="text-sm font-semibold leading-snug text-[var(--foreground)]">
            {formatStatusDateTime(dataset.coverage.generatedAt)}
          </p>
          <p className="text-xs text-[var(--muted)]">
            {latestMonth
              ? `Último mes publicado ${formatMonthLabel(latestMonth)}.`
              : 'Sin archivo mensual publicado.'}
          </p>
        </article>
      </section>

      <DeveloperCodeExamples examples={codeExamples} />

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <article
          className="ui-section-card"
          id={DEVELOPER_ANCHORS.downloads}
          aria-labelledby="developer-downloads-title"
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Datos y descargas
            </p>
            <h2 id="developer-downloads-title" className="text-xl font-black text-[var(--foreground)]">
              Histórico, CSV y versiones de datos
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Descargas directas de la API pública con el cupo y la autenticación reales de cada
              ruta. No necesitas clave para estos CSV.
            </p>
          </div>
          <div className="space-y-3">
            {csvDownloads.map((item) => (
              <TrackedLink
                key={item.label}
                href={item.href}
                ctaEvent={{
                  source: 'developers_dataset',
                  ctaId: 'dataset_download',
                  destination: 'reports_api',
                  entityType: 'api',
                  sourceRole: 'utility',
                  destinationRole: 'utility',
                  transitionKind: 'within_public',
                }}
                className="ui-surface-block ui-surface-block-interactive flex items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--foreground)]">{item.label}</p>
                  <p className="mt-1 text-[11px] text-[var(--muted)]">{item.detail}</p>
                </div>
                <span className="shrink-0 text-xs font-bold text-[var(--primary)]">Descargar</span>
              </TrackedLink>
            ))}
          </div>
        </article>

        <article className="ui-section-card">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Recursos
            </p>
            <h2 className="text-xl font-black text-[var(--foreground)]">
              Metodología, especificación y versiones
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Enlaces directos a la documentación de método, la especificación OpenAPI y las
              versiones de la API y de la app móvil.
            </p>
          </div>
          <div className="space-y-3">
            {resourceLinks.map((item) => (
              <TrackedLink
                key={item.label}
                href={item.href}
                ctaEvent={{
                  source: 'developers_resources',
                  ctaId: 'developer_resource',
                  destination: 'utility',
                  entityType: 'api',
                  sourceRole: 'utility',
                  destinationRole: 'utility',
                  transitionKind: 'within_public',
                }}
                className="ui-surface-block ui-surface-block-interactive flex items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--foreground)]">{item.label}</p>
                  <p className="mt-1 text-[11px] text-[var(--muted)]">{item.detail}</p>
                </div>
                <span className="shrink-0 text-xs font-bold text-[var(--primary)]">Abrir</span>
              </TrackedLink>
            ))}
          </div>
        </article>
      </section>

      <section
        className="ui-section-card"
        id={DEVELOPER_ANCHORS.policies}
        aria-labelledby="developer-policies-title"
      >
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
            Acceso y seguridad
          </p>
          <h2 id="developer-policies-title" className="text-xl font-black text-[var(--foreground)]">
            Reglas de acceso actuales
          </h2>
          <p className="mt-2 max-w-4xl text-sm text-[var(--muted)]">
            Resumen contrastado con la implementación de <code>src/app/api/**</code>: autenticación,
            límites y cabeceras reales. No hay bloqueo general de CSV ni de ventanas de movilidad.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {accessPolicies.map((policy) => (
            <Card key={policy.label} variant="stat" className="rounded-2xl px-4 py-4">
              <p className="stat-label">{policy.label}</p>
              <p className="mt-2 text-sm font-semibold text-[var(--foreground)]">
                <RichText text={policy.title} />
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                <RichText text={policy.detail} />
              </p>
            </Card>
          ))}
        </div>
      </section>

      <DeveloperApiRegistration siteUrl={siteUrl} />

      <section
        className="ui-section-card"
        id={DEVELOPER_ANCHORS.endpoints}
        aria-labelledby="developer-endpoints-title"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Endpoints publicados
            </p>
            <h2 id="developer-endpoints-title" className="text-xl font-black text-[var(--foreground)]">
              Endpoints públicos
            </h2>
            <p className="mt-2 max-w-4xl text-sm text-[var(--muted)]">
              {endpointDocs.length} endpoints reales documentados por grupos, incluidos
              `/api/predictions`, `/api/app-versions` y `/api/version`, ausentes de la especificación
              OpenAPI {openApiVersion}. Si actualizas una ruta, revisa también esta tabla y
              `docs/redesign/developers.md`.
            </p>
          </div>
          <TrackedLink
            href={appRoutes.api.openApi()}
            ctaEvent={buildOpenApiCtaEvent('developers_endpoints')}
            className="ui-inline-action min-h-11"
          >
            Ver JSON OpenAPI
          </TrackedLink>
        </div>

        <div className="space-y-8">
          {endpointGroups.map((group) => (
            <section
              key={group.id}
              aria-labelledby={`developer-endpoint-group-${group.id}`}
              className="space-y-3"
            >
              <div>
                <h3
                  id={`developer-endpoint-group-${group.id}`}
                  className="text-lg font-black text-[var(--foreground)]"
                >
                  {group.title}
                </h3>
                <p className="mt-1 max-w-4xl text-sm text-[var(--muted)]">{group.description}</p>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {group.endpoints.map((endpoint) => (
                  <Card
                    key={`${endpoint.method}-${endpoint.path}`}
                    variant="stat"
                    id={getDeveloperEndpointAnchorId(endpoint.path, endpoint.method)}
                    className="scroll-mt-24 px-4 py-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
                        {endpoint.method}
                      </p>
                      <span className="rounded-full border border-[var(--border)] bg-[var(--card)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                        {endpoint.auth}
                      </span>
                    </div>
                    <p className="mt-2 break-words font-mono text-sm font-semibold text-[var(--foreground)]">
                      {endpoint.path}
                    </p>
                    <p className="mt-2 text-sm text-[var(--muted)]">{endpoint.summary}</p>
                    <p className="mt-2 text-xs text-[var(--muted)]">
                      {endpointParamsLabel(endpoint)}
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Límite: {endpoint.rateLimit}
                    </p>
                    {endpoint.notes ? (
                      <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                        <RichText text={endpoint.notes} />
                      </p>
                    ) : null}
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>

      <section
        className="ui-section-card"
        id={DEVELOPER_ANCHORS.rebalancing}
        aria-labelledby="developer-rebalancing-title"
      >
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
            Logística y redistribución
          </p>
          <h2 id="developer-rebalancing-title" className="text-xl font-black text-[var(--foreground)]">
            API de reequilibrio
          </h2>
          <p className="mt-2 max-w-4xl text-sm text-[var(--muted)]">
            El endpoint <code>/api/rebalancing-report</code> devuelve recomendaciones
            origen-destino, clasificación A-F y métricas estimadas para priorizar movimientos. El
            JSON público acepta ventanas de hasta 30 días; <code>format=csv</code> o las ventanas
            efectivas de 60/90 días requieren <code>x-api-key</code> (o sesión/Bearer con{' '}
            <code>read:exports</code>). La ventana se redondea a 1, 7, 15, 30, 60 o 90 días.
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card variant="stat" className="p-4">
            <p className="stat-label">Ejemplo público (cURL)</p>
            <pre className="mt-3 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3 text-xs text-[var(--foreground)]">
              <code>{`curl -sG "${siteUrl}${appRoutes.api.rebalancingReport({ days: 15 })}"`}</code>
            </pre>
          </Card>
          <Card variant="stat" className="p-4">
            <p className="stat-label">Ejemplo público (Python)</p>
            <pre className="mt-3 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3 text-xs text-[var(--foreground)]">
              <code>{`import requests

base_url = "${siteUrl}"
params = {"days": 15, "format": "json"}
res = requests.get(f"{base_url}${appRoutes.api.rebalancingReport()}", params=params, timeout=20)
res.raise_for_status()
print(len(res.json().get("transfers", [])))`}</code>
            </pre>
          </Card>
        </div>
        <p className="text-xs text-[var(--muted)]">
          Para CSV: añade <code>-H "x-api-key: $BIZI_API_KEY"</code> y{' '}
          <code>format=csv</code>, o crea tu clave más arriba.
        </p>
      </section>

      <section
        className="ui-section-card"
        id={DEVELOPER_ANCHORS.methodology}
        aria-labelledby="developer-methodology-title"
      >
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
            Metodología
          </p>
          <h2 id="developer-methodology-title" className="text-xl font-black text-[var(--foreground)]">
            Cómo interpretar y citar los datos
          </h2>
          <p className="mt-2 max-w-4xl text-sm text-[var(--muted)]">
            Antes de publicar o comparar cifras, revisa qué mide cada métrica, qué estados de
            cobertura existen y qué límites tienen las estimaciones.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {methodologyLinks.map((item) => (
            <TrackedLink
              key={item.label}
              href={item.href}
              navigationEvent={buildNavigation('developers_methodology', 'methodology')}
              className="ui-surface-block ui-surface-block-interactive block h-full"
            >
              <p className="stat-label">{item.label}</p>
              <p className="mt-2 text-sm font-semibold text-[var(--foreground)]">{item.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{item.detail}</p>
              <span className="mt-3 inline-block text-xs font-bold text-[var(--primary)]">
                Consultar
              </span>
            </TrackedLink>
          ))}
        </div>
      </section>

      <section
        className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"
        id={DEVELOPER_ANCHORS.versions}
      >
        <article className="ui-section-card">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Versiones
            </p>
            <h2 className="text-xl font-black text-[var(--foreground)]">
              Versiones y novedades visibles
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Referencias estables para reproducir una consulta: versión de la especificación API,
              versión calculada del dataset y cambios de acceso y límites.
            </p>
          </div>
          <div className="space-y-3">
            {changelog.map((item) => (
              <Card key={item} variant="stat" className="px-4 py-3 text-sm text-[var(--muted)]">
                <RichText text={item} />
              </Card>
            ))}
          </div>
        </article>

        <article className="ui-section-card">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Estado de los datos
            </p>
            <h2 className="text-xl font-black text-[var(--foreground)]">
              Cobertura, frescura y licencia
            </h2>
          </div>
          <div className="space-y-3 text-sm text-[var(--muted)]">
            <div className="ui-metric-card">
              <p className="stat-label">Última actualización compartida</p>
              <p className="text-sm font-semibold text-[var(--foreground)]">
                {formatStatusDateTime(dataset.coverage.generatedAt)}
              </p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                La frescura y las incidencias se consultan en{' '}
                <TrackedLink
                  href={appRoutes.status()}
                  navigationEvent={buildNavigation('developers_versions', 'status')}
                  className="underline underline-offset-2"
                >
                  Estado del sistema
                </TrackedLink>
                .
              </p>
            </div>
            <div className="ui-metric-card">
              <p className="stat-label">Licencia del código</p>
              <p className="text-sm font-semibold text-[var(--foreground)]">{codeLicense}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                La app es software libre. Para redistribuir datos derivados, revisa también los
                términos del proveedor GBFS.
              </p>
            </div>
          </div>
        </article>
      </section>

      <section
        className="grid gap-6 lg:grid-cols-2"
        id={DEVELOPER_ANCHORS.academic}
      >
        <article className="ui-section-card">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Cita y licencia de datos
            </p>
            <h2 className="text-xl font-black text-[var(--foreground)]">
              Cómo citar y reutilizar
            </h2>
          </div>
          <div className="space-y-3 text-sm text-[var(--muted)]">
            <div className="ui-metric-card">
              <p className="stat-label">Cita sugerida</p>
              <p className="text-sm leading-relaxed text-[var(--foreground)]">{citationText}</p>
              <div className="mt-3">
                <DeveloperCopyButton
                  value={citationText}
                  label="Copiar cita"
                  copiedLabel="Cita copiada"
                  ctaId="copy_citation"
                  source="developer_citation"
                />
              </div>
              <p className="mt-2 text-xs text-[var(--muted)]">
                Consultado el {consultedAtLabel}; incluye siempre la versión del dataset y la
                fuente primaria.
              </p>
            </div>
            <div className="ui-metric-card">
              <p className="stat-label">Fuente primaria</p>
              <TrackedAnchor
                href={dataset.source.gbfsDiscoveryUrl}
                target="_blank"
                rel="noopener noreferrer"
                navigationEvent={{
                  source: 'developer_citation',
                  destination: 'external',
                  sourceRole: 'utility',
                  destinationRole: 'utility',
                  transitionKind: 'external',
                }}
                className="ui-inline-action break-all"
              >
                {dataset.source.gbfsDiscoveryUrl}
              </TrackedAnchor>
            </div>
          </div>
        </article>

        <article className="ui-section-card">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Usos académicos
            </p>
            <h2 className="text-xl font-black text-[var(--foreground)]">
              Investigación, docencia y análisis reproducible
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Usa la metodología y el registro de métricas como referencia para citar los datos sin
              confundir estimaciones con recuentos oficiales.
            </p>
          </div>
          <ul className="space-y-3 text-sm text-[var(--muted)]">
            {academicUses.map((item) => (
              <li key={item} className="ui-surface-block px-4 py-3">
                {item}
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="ui-section-card" id="casos-uso" aria-labelledby="developer-use-cases-title">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
            Casos de uso
          </p>
          <h2 id="developer-use-cases-title" className="text-xl font-black text-[var(--foreground)]">
            Para qué sirve esta API hoy
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {useCases.map((item) => (
            <Card key={item} variant="stat" className="px-4 py-4 text-sm text-[var(--muted)]">
              {item}
            </Card>
          ))}
        </div>
      </section>

      <RelatedContent links={relatedLinks} />
    </PageShell>
  );
}
