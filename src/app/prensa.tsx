import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { buildSeoHead } from '@/lib/seo-head';
import { PageShell } from '@/components/layout/page-shell';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { appRoutes } from '@/lib/routes';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import { toJsonLdScript } from '@/lib/structured-data';
import { getInstanceConfig } from '@/lib/instance-config';
import { formatDateTimeLabel } from '@/lib/format';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import { PressHistory } from '@/components/PressHistory';
import { PressBriefingSections } from '@/app/prensa/_components/PressBriefingSections';
import { PressCitationSection } from '@/app/prensa/_components/PressCitationSection';
import { PressContactSection } from '@/app/prensa/_components/PressContactSection';
import { pressYearForDate } from '@/lib/press-briefing';
import { getPressYear } from '@/server-functions/press';

export function isValidPressDate(value: string, today = new Date().toISOString().slice(0, 10)): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  if (value < '1900-01-01' || value > today) return false;
  return (
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value)
  );
}

const relatedLinks = [
  {
    href: appRoutes.reports(),
    label: 'Informes mensuales',
    description: 'Archivo de informes cerrados con exportaciones PDF, CSV y JSON.',
  },
  {
    href: appRoutes.insights(),
    label: 'Descubrimientos',
    description: 'Hallazgos verificables sobre estaciones, barrios y red.',
  },
  {
    href: appRoutes.events(),
    label: 'Acontecimientos',
    description: 'Calendario de eventos, festivos y periodos de referencia.',
  },
  {
    href: appRoutes.methodology(),
    label: 'Metodología',
    description: 'Qué mide cada cifra, su cobertura y sus límites.',
  },
];

export const Route = createFileRoute('/prensa')({
  validateSearch: (search: Record<string, unknown>): { fecha?: string } => {
    const fecha = search.fecha;
    if (typeof fecha !== 'string' || !isValidPressDate(fecha)) return {};
    return { fecha };
  },
  // El loader solo sella la hora de consulta: no consulta base de datos, caché
  // ni fuentes externas. El archivo y el briefing se cargan en cliente.
  loader: () => ({ loadedAt: new Date().toISOString() }),
  head: () => {
    const instance = getInstanceConfig();
    return buildSeoHead({
      title: `Prensa y datos de ${instance.systemName} ${instance.cityName} | ${instance.brandName}`,
      description: `Cifras fechadas, comparador, rankings, descubrimientos citables, informes cerrados y descargas de ${instance.systemName} ${instance.cityName} para medios, con metodología y contacto.`,
      path: appRoutes.prensa(),
    });
  },
  errorComponent: PressErrorPage,
  pendingComponent: PressPendingPage,
  component: PrensaPage,
});

function PressPendingPage() {
  return (
    <PageShell aria-busy="true">
      <div className="ui-page-hero" role="status">
        <p className="text-sm text-[var(--muted)]">Cargando sala de prensa…</p>
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-11 w-36 rounded-xl" />
          <Skeleton className="h-11 w-40 rounded-xl" />
        </div>
      </div>
      <Skeleton className="h-44 rounded-[var(--radius-lg)]" />
      <Skeleton className="h-64 rounded-[var(--radius-lg)]" />
    </PageShell>
  );
}

function PressErrorPage({ error }: { error: unknown }) {
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.press" />
      <InteriorHeader
        title="No se pudo cargar la sala de prensa"
        description={
          <Alert variant="danger">
            Ocurrió un error al cargar los datos de prensa. Intenta recargar en unos minutos o
            revisa el estado del sistema.
          </Alert>
        }
        actions={
          <>
            <a href={appRoutes.prensa()} className="ui-primary-button">
              Reintentar
            </a>
            <TrackedLink href={appRoutes.reports()} className="ui-inline-action">
              Ver informes
            </TrackedLink>
            <TrackedLink href={appRoutes.status()} className="ui-inline-action">
              Ver estado
            </TrackedLink>
          </>
        }
      />
      <RelatedContent title="Más en el observatorio" links={relatedLinks} />
    </PageShell>
  );
}

function PrensaPage() {
  const { fecha } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { loadedAt } = Route.useLoaderData();
  const instance = getInstanceConfig();
  // El sitio configurado viaja serializado en la configuración pública;
  // usar el origen del navegador rompería la hidratación en local/QA.
  const siteUrl = instance.siteUrl;
  // Comparte la misma query que PressHistory (misma clave y staleTime) para
  // mostrar el año y la extracción en la cabecera sin duplicar peticiones.
  const archiveYear = pressYearForDate(fecha, loadedAt);
  const { data: pressYearPayload } = useQuery({
    queryKey: ['press', archiveYear],
    queryFn: () => getPressYear({ data: archiveYear }),
    staleTime: 600000,
  });
  const latestExtraction = pressYearPayload?.stats?.generated ?? null;
  const accessedLabel = formatDateTimeLabel(loadedAt);
  const breadcrumbs = createRootBreadcrumbs({ label: 'Prensa', href: appRoutes.prensa() });
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs),
      {
        '@type': 'WebPage',
        name: `Prensa y datos de ${instance.systemName} ${instance.cityName}`,
        description: `Cifras fechadas, comparador, rankings, descubrimientos citables, informes cerrados y contacto de prensa del observatorio independiente ${instance.brandName}.`,
        url: `${siteUrl}${appRoutes.prensa()}`,
        inLanguage: 'es-ES',
        dateModified: loadedAt,
        isPartOf: { '@id': `${siteUrl}/#website` },
        about: { '@id': `${siteUrl}/#organization` },
      },
    ],
  };

  return (
    <PageShell>
      <PublicPageViewTracker pageType="press" template="press_room" pageSlug="prensa" />
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }}
      />

      <InteriorHeader
        title={`Datos de ${instance.systemName} ${instance.cityName} para medios`}
        description={
          <p>
            {instance.brandName} es un observatorio independiente que reutiliza el feed público
            GBFS de {instance.systemName} {instance.cityName}. Las cifras son una foto fechada:
            indica la fecha y hora de consulta porque la disponibilidad cambia cada pocos minutos.
          </p>
        }
        breadcrumbs={breadcrumbs.map((item, index) => ({
          label: item.label,
          href:
            index === breadcrumbs.length - 1
              ? undefined
              : item.href ?? undefined,
        }))}
        meta={
          <>
            <span className="ui-chip">Archivo {archiveYear}</span>
            {latestExtraction ? (
              <span className="ui-chip">
                Extracción:{' '}
                <time dateTime={latestExtraction}>
                  {formatDateTimeLabel(latestExtraction)}
                </time>
              </span>
            ) : null}
          </>
        }
        actions={
          <>
            <a href="#cifras" className="ui-inline-action">
              Cifras fechadas
            </a>
            <a href="#archivo" className="ui-inline-action">
              Archivo y comparador
            </a>
            <a href="#descubrimientos" className="ui-inline-action">
              Descubrimientos
            </a>
            <a href="#informe" className="ui-inline-action">
              Informe cerrado
            </a>
            <a href="#contacto" className="ui-primary-button">
              Contacto de prensa
            </a>
          </>
        }
      />

      <PressHistory
        picked={fecha ?? ''}
        setPicked={(date) => {
          void navigate({
            search: date ? { fecha: date } : {},
            resetScroll: false,
            replace: true,
          });
        }}
        loadedAt={loadedAt}
        siteUrl={siteUrl}
      />

      <PressBriefingSections
        siteUrl={siteUrl}
        brandName={instance.brandName}
        systemName={instance.systemName}
        cityName={instance.cityName}
        accessedLabel={accessedLabel}
        loadedAt={loadedAt}
        socialImagePath={instance.ogImagePath}
      />

      <PressCitationSection
        brandName={instance.brandName}
        systemName={instance.systemName}
        cityName={instance.cityName}
        siteUrl={siteUrl}
        loadedAt={loadedAt}
      />

      <PressContactSection
        brandName={instance.brandName}
        systemName={instance.systemName}
        cityName={instance.cityName}
        contactUrl={instance.links.contactUrl}
        ownerUrl={instance.links.ownerUrl}
        socialImageUrl={`${siteUrl}${instance.ogImagePath}`}
      />

      <RelatedContent title="Más en el observatorio" links={relatedLinks} />
    </PageShell>
  );
}
