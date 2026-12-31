import { PressGallery } from './prensa/_components/PressGallery';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { useEffect } from 'react';
import { getPressBriefing } from '@/server-functions/press-briefing';
import { buildPressCitation } from '@/lib/press-briefing';
import { pressAction } from '@/lib/press-events';
import { PressCopyButton } from './prensa/_components/PressCopyButton';
import { NewsContact } from './prensa/_components/NewsContact';
import { buildSeoHead } from '@/lib/seo-head';
import { PageShell } from '@/components/layout/page-shell';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { appRoutes } from '@/lib/routes';
import {
  buildBreadcrumbStructuredData,
  createRootBreadcrumbs,
} from '@/lib/breadcrumbs';
import { toJsonLdScript } from '@/lib/structured-data';
import { getInstanceConfig } from '@/lib/instance-config';
import { formatDateTimeLabel } from '@/lib/format';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
export function isValidPressDate(
  value: string,
  today = new Date().toISOString().slice(0, 10),
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  if (value < '1900-01-01' || value > today) return false;
  return (
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value)
  );
}

export const Route = createFileRoute('/prensa')({
  validateSearch: (search: Record<string, unknown>): { fecha?: string } => {
    const fecha = search.fecha;
    if (typeof fecha !== 'string' || !isValidPressDate(fecha)) return {};
    return { fecha };
  },
  beforeLoad: ({ search, location }) => {
    if (search.fecha)
      throw redirect({
        href: appRoutes.archive() + location.searchStr,
        replace: true,
      });
  },
  loader: async () => ({
    loadedAt: new Date().toISOString(),
    briefing: await getPressBriefing().catch(() => null),
  }),
  head: () => {
    const instance = getInstanceConfig();
    return buildSeoHead({
      title: `Sala de prensa | ${instance.brandName} ${instance.cityName}`,
      description: `Informes, gráficos y estadísticas sobre la bicicleta pública de ${instance.cityName}. Consulta datos abiertos y contacta con ${instance.brandName}.`,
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
            Ocurrió un error al cargar los datos de prensa. Intenta recargar en
            unos minutos o revisa el estado del sistema.
          </Alert>
        }
        actions={
          <>
            <a href={appRoutes.prensa()} className="ui-primary-button">
              Reintentar
            </a>
            <TrackedLink
              href={appRoutes.reports()}
              className="ui-inline-action"
            >
              Ver informes
            </TrackedLink>
            <TrackedLink href={appRoutes.status()} className="ui-inline-action">
              Ver estado
            </TrackedLink>
          </>
        }
      />
      <RelatedContent
        title="Más en el observatorio"
        links={tools.map(([, label, href]) => ({ label, href }))}
      />
    </PageShell>
  );
}

const tools = [
  ['archivo', '¿Qué ocurrió en una fecha concreta?', appRoutes.archive()],
  ['acontecimientos', '¿Cómo afectó un acontecimiento?', appRoutes.events()],
  ['comparar', '¿Qué diferencias hay entre barrios?', appRoutes.compare()],
  ['rankings', '¿Qué estaciones tienen más problemas?', appRoutes.rankings()],
  ['datos', '¿Cómo descargo datos o consulto la API?', appRoutes.developers()],
  ['metodologia', '¿Cómo se calcula cada indicador?', appRoutes.methodology()],
] as const;

function Trend({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return null;
  const max = Math.max(...values),
    min = Math.min(...values);
  return (
    <figure className="my-4 text-[var(--primary)]">
      <svg
        viewBox="0 0 400 98"
        role="img"
        aria-label={label}
        className="w-full"
      >
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          points={values
            .map((v, i) =>
              [
                4 + (i * 392) / (values.length - 1),
                92 - (86 * (v - min)) / (max - min || 1),
              ].join(','),
            )
            .join(' ')}
        />
      </svg>
      <figcaption className="text-sm text-[var(--muted)]">
        {label} · {min} – {max}
      </figcaption>
    </figure>
  );
}

function PrensaPage() {
  const { loadedAt, briefing } = Route.useLoaderData();
  const { cityName, systemName, brandName, siteUrl, links } =
    getInstanceConfig();
  const report = briefing?.closedReport;
  const stories = briefing?.insights.items ?? [];
  const breadcrumbs = createRootBreadcrumbs({
    label: 'Sala de prensa',
    href: appRoutes.prensa(),
  });
  const citation =
    buildPressCitation({
      brandName,
      cityName,
      systemName,
      year: loadedAt.slice(0, 4),
      accessedDateLabel: formatDateTimeLabel(loadedAt),
      url: siteUrl + appRoutes.prensa(),
    }) +
    '. Fuente primaria: GBFS de ' +
    systemName +
    '.';
  useEffect(() => {
    function migrate() {
      const target = tools.find(
        ([id]) =>
          ['archivo', 'acontecimientos', 'rankings'].includes(id) &&
          location.hash === '#' + id,
      );
      if (target) location.replace(target[2] + location.search);
    }
    migrate();
    window.addEventListener('hashchange', migrate);
    return () => window.removeEventListener('hashchange', migrate);
  }, []);
  const figures = report
    ? [
        [
          'Estaciones activas',
          report.headline.activeStations,
          'Con actividad registrada en el mes',
        ],
        ...(report.districts
          ? [['Barrios', report.districts, 'Con estaciones en el informe']]
          : []),
        [
          'Ocupación media',
          (100 * report.headline.avgOccupancy).toFixed(1).replace('.', ',') +
            ' %',
          'Proporción media de anclajes ocupados',
        ],
        [
          'Días observados',
          report.coverage.coveredDays,
          'Días con muestras de la red',
        ],
      ]
    : [];
  const heading = 'text-2xl font-black tracking-tight sm:text-3xl';
  return (
    <PageShell>
      <PublicPageViewTracker
        pageType="press"
        template="press_room"
        pageSlug="prensa"
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: toJsonLdScript({
            '@context': 'https://schema.org',
            ...buildBreadcrumbStructuredData(breadcrumbs),
            itemListElement: breadcrumbs.map(({ label, href }, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: label,
              item: siteUrl + href,
            })),
          }),
        }}
      />
      <InteriorHeader
        breadcrumbs={breadcrumbs.map((x) => ({
          label: x.label,
          href: x.href ?? undefined,
        }))}
        title={'Datos e historias sobre la movilidad de ' + cityName}
        description={
          <p>
            {brandName} analiza la bicicleta pública de {cityName} con datos
            abiertos. Consulta informes y descarga gráficos para tus
            publicaciones.
          </p>
        }
        actions={
          <>
            <a
              className="ui-primary-button"
              onClick={() => pressAction('press_contact_click')}
              href={links.contactUrl || appRoutes.contacto()}
            >
              Contactar con prensa
            </a>
            {getInstanceConfig().id === 'zaragoza' && (
              <a
                className="ui-inline-action"
                download
                href={appRoutes.pressKit()}
                onClick={() => pressAction('press_kit_download')}
              >
                Descargar kit de prensa
              </a>
            )}
            <a className="ui-inline-action" href="#citar">
              Cómo citar
            </a>
            <a
              className="ui-inline-action"
              onClick={() => pressAction('press_methodology_click')}
              href={appRoutes.methodology()}
            >
              Metodología
            </a>
          </>
        }
      />
      <section id="cifras" className="space-y-4">
        <h2 className={heading}>{cityName} en cifras</h2>
        {report ? (
          <>
            <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {figures.map(([label, value, description]) => (
                <div
                  key={label}
                  className="border-t border-[var(--border)] py-3"
                >
                  <dt>{label}</dt>
                  <dd className="text-3xl font-black">{value}</dd>
                  <dd className="text-sm text-[var(--muted)]">{description}</dd>
                </div>
              ))}
            </dl>
            <a className="underline" href={report.href}>
              {report.monthLabel}
            </a>{' '}
            <PressCopyButton
              source="press"
              ctaId="press_figures_copy"
              label="Copiar cifras"
              text={
                cityName +
                ' · ' +
                report.monthLabel +
                '. ' +
                figures.map(([k, v]) => k + ': ' + v).join('. ') +
                '. Fuente: ' +
                brandName +
                ' · ' +
                siteUrl +
                report.href
              }
            />
          </>
        ) : (
          <a className="underline" href={appRoutes.reports()}>
            Consultar cifras en los informes disponibles
          </a>
        )}
      </section>
      <section className="space-y-5" id="descubrimientos">
        <h2 className={heading}>Temas para reportajes</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {stories.map((s, n) => (
            <article
              key={s.id}
              className={
                n === 0
                  ? 'rounded-2xl bg-[var(--surface)] p-5 md:col-span-3'
                  : 'border-t border-[var(--border)] py-3'
              }
            >
              <p className="text-sm text-[var(--muted)]">
                {s.typeLabel} · {s.periodLabel}
              </p>
              <h3
                className={
                  n === 0 ? 'my-3 text-2xl font-bold' : 'my-3 text-lg font-bold'
                }
              >
                {s.title}
              </h3>
              <p>{s.summary}</p>
              {n === 0 && s.chart && (
                <div className="max-w-md">
                  <Trend
                    values={s.chart.points.map((p) => p.value)}
                    label={s.chart.title}
                  />
                </div>
              )}
              <a
                className="ui-inline-action"
                href={s.href}
                onClick={() => pressAction('press_story_click')}
              >
                Leer análisis →
              </a>
            </article>
          ))}
        </div>
        <a className="underline" href={appRoutes.insights()}>
          Ver todos los descubrimientos →
        </a>
      </section>
      <section className="ui-section-card space-y-4" id="informe">
        <h2 className={heading}>Último informe mensual</h2>
        {report && (
          <>
            <h3 className="text-xl font-bold">
              {report.monthLabel} · {report.balance.headline}
            </h3>
            <p>{report.summary}</p>
            <div className="grid gap-4 md:grid-cols-2">
              <ul className="list-disc space-y-2 pl-5">
                {report.highlights?.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
              <Trend
                values={report.series ?? []}
                label="Índice diario de actividad estimada"
              />
            </div>
            <p>
              {report.coverage.coveredDays}/{report.coverage.expectedDays} días
              · Actualizado el {formatDateTimeLabel(report.generatedAt)}
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                className="ui-primary-button"
                href={report.href}
                onClick={() => pressAction('press_report_open')}
              >
                Leer informe
              </a>
              {Object.entries(report.exports).map(([format, url]) => (
                <a
                  key={format}
                  className="ui-inline-action"
                  href={url}
                  download
                  onClick={() => pressAction('press_report_download')}
                >
                  {format.toUpperCase()}
                </a>
              ))}
            </div>
          </>
        )}
        <a className="underline" href={appRoutes.reports()}>
          Consultar todos los informes
        </a>
      </section>
      <section id="descargas">
        <h2 className={heading}>Gráficos para publicar</h2>
        {report?.charts?.length ? (
          <PressGallery
            charts={report.charts}
            source={
              'Fuente: ' +
              brandName +
              ' · GBFS ' +
              systemName +
              ' · ' +
              siteUrl +
              report.href +
              ' · ' +
              report.generatedAt.slice(0, 10)
            }
          />
        ) : (
          <a className="ui-inline-action" href={appRoutes.reports()}>
            Consultar gráficos en los informes
          </a>
        )}
        <p className="text-sm">
          Indica fuente y fecha.{' '}
          <a className="underline" href={appRoutes.avisoLegal()}>
            Condiciones de uso
          </a>
        </p>
      </section>
      <section>
        <h2 className={heading}>¿Estás preparando un reportaje?</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {tools.map(([id, label, href]) => (
            <a
              key={id}
              id={id}
              href={href}
              className="border-t border-[var(--border)] py-3 hover:underline"
              onClick={() => {
                if (id === 'archivo') pressAction('press_archive_click');
                if (id === 'metodologia')
                  pressAction('press_methodology_click');
              }}
            >
              <strong>
                {
                  {
                    archivo: 'Archivo histórico',
                    acontecimientos: 'Eventos',
                    comparar: 'Comparador',
                    rankings: 'Rankings',
                    datos: 'API y descargas',
                    metodologia: 'Metodología',
                  }[id]
                }{' '}
                →
              </strong>
              <br />
              {label}
            </a>
          ))}
        </div>
      </section>
      <NewsContact citation={citation} />
    </PageShell>
  );
}
