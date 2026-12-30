import { createFileRoute } from '@tanstack/react-router'
import { buildSeoHead } from '@/lib/seo-head'
import { PageShell } from '@/components/layout/page-shell'
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs'
import { TrackedLink } from '@/app/_components/TrackedLink'
import { appRoutes, toAbsoluteRouteUrl } from '@/lib/routes'
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs'
import { toJsonLdScript } from '@/lib/structured-data'
import { getSiteUrl } from '@/lib/site'
import { getInstanceConfig } from '@/lib/instance-config'
import { PressHistory } from '@/components/PressHistory'

export const Route = createFileRoute('/prensa')({
  validateSearch: (search): { fecha?: string } => {
    const fecha = search.fecha
    if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return {}
    if (fecha < '1900-01-01' || fecha > new Date().toISOString().slice(0, 10)) return {}
    return Number.isFinite(Date.parse(fecha)) && new Date(fecha).toISOString().startsWith(fecha)
      ? { fecha } : {}
  },
  head: () => {
    const instance = getInstanceConfig()
    return buildSeoHead({
      title: `Prensa y datos de ${instance.systemName} ${instance.cityName} | ${instance.brandName}`,
      description: `Compara fechas, consulta rankings e informes especiales de ${instance.systemName} ${instance.cityName} y descarga gráficos SVG y datos CSV con su metodología.`,
      path: appRoutes.prensa(),
    })
  },
  component: PrensaPage,
})

function PrensaPage() {
  const { fecha } = Route.useSearch()
  const navigate = Route.useNavigate()
  const instance = getInstanceConfig()
  const siteUrl = getSiteUrl()
  const breadcrumbs = createRootBreadcrumbs({ label: 'Prensa', href: appRoutes.prensa() })
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs),
      {
        '@type': 'WebPage',
        name: `Prensa y datos de ${instance.systemName} ${instance.cityName}`,
        description: `Cifras clave, metodología y contacto de prensa del observatorio independiente ${instance.brandName}.`,
        url: toAbsoluteRouteUrl(appRoutes.prensa()),
        inLanguage: 'es-ES',
        isPartOf: { '@id': `${siteUrl}/#website` },
        about: { '@id': `${siteUrl}/#organization` },
      },
    ],
  }

  return (
    <PageShell>
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }} />
      <SiteBreadcrumbs items={breadcrumbs} />
      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">Prensa</p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          Datos de {instance.systemName} {instance.cityName} para medios
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
          {instance.brandName} es un observatorio independiente que reutiliza el feed público GBFS de {instance.systemName} {instance.cityName}.
          Las cifras son una foto fechada: indica la fecha y hora de consulta porque la disponibilidad cambia cada pocos minutos.
        </p>
      </header>

      <PressHistory picked={fecha ?? ''} setPicked={(date) => {
        void navigate({ search: date ? { fecha: date } : {}, resetScroll: false, replace: true })
      }} />

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">Cómo citar</h2>
        <p className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--secondary)] p-3 text-sm text-[var(--foreground)]">
          {instance.brandName} (2026). Observatorio independiente de {instance.systemName} {instance.cityName}. Consultado el [fecha] en {siteUrl}
        </p>
        <p className="mt-3 text-sm text-[var(--muted)]">
          Si usas una métrica concreta, enlaza a la página o informe consultado e incluye la hora de la última muestra.
          El «índice de actividad» no cuenta viajes ni equivale al número oficial de viajes.
        </p>
      </section>

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">Qué podemos aportar</h2>
        <ul className="mt-3 space-y-2 text-sm text-[var(--muted)]">
          <li>· Series de disponibilidad y uso por estación, barrio y franja horaria.</li>
          <li>· Rankings de fricción: estaciones con más horas sin bicis o sin anclajes.</li>
          <li>· Informes mensuales con evolución, comparativas y conclusiones.</li>
          <li>· Contexto metodológico para no confundir actividad estimada con viajes oficiales.</li>
        </ul>
      </section>

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">Contacto de prensa</h2>
        <p className="mt-3 text-sm text-[var(--muted)]">
          Para entrevistas, datos adicionales o gráficos, usa los canales configurados en la página de contacto.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          {instance.links.contactUrl ? (
            <a href={instance.links.contactUrl} target="_blank" rel="noopener noreferrer" className="ui-primary-button">Contacto de prensa</a>
          ) : null}
          {instance.links.ownerUrl ? (
            <a href={instance.links.ownerUrl} target="_blank" rel="noopener noreferrer" className="ui-inline-action">Contactar con el proyecto</a>
          ) : null}
          <TrackedLink href={appRoutes.contacto()} className="ui-inline-action">Ir a contacto</TrackedLink>
          <a href={`${siteUrl}${instance.ogImagePath}`} className="ui-inline-action" download>Descargar imagen social</a>
        </div>
      </section>

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">Independencia</h2>
        <p className="mt-3 text-sm text-[var(--muted)]">
          {instance.brandName} no representa a la administración ni al operador de {instance.systemName} {instance.cityName}. Es un proyecto independiente que reutiliza datos publicados en formato GBFS.
        </p>
      </section>
    </PageShell>
  )
}
