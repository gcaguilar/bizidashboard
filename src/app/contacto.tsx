import { createFileRoute } from '@tanstack/react-router'
import { buildSeoHead } from '@/lib/seo-head'
import { PageShell } from '@/components/layout/page-shell'
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker'
import { TrackedAnchor } from '@/app/_components/TrackedAnchor'
import { TrackedLink } from '@/app/_components/TrackedLink'
import { appRoutes, toAbsoluteRouteUrl } from '@/lib/routes'
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs'
import { toJsonLdScript } from '@/lib/structured-data'
import { getInstanceConfig } from '@/lib/instance-config'
import { resolveRouteKeyFromPathname } from '@/lib/analytics/events'
import { InteriorHeader, RelatedContent } from '@/components/layout/interior'

export const Route = createFileRoute('/contacto')({
  head: () => {
    const { brandName: brand } = getInstanceConfig()
    return buildSeoHead({
      title: `Contacto de ${brand} | Correcciones, prensa y colaboración`,
      description: `Contacta con ${brand} para corregir un dato, proponer una colaboración, solicitar información de prensa o reportar un problema técnico.`,
      path: appRoutes.contacto(),
    })
  },
  component: ContactoPage,
})

function ContactoPage() {
  const instance = getInstanceConfig()
  const contactOptions = [
    ...(instance.features.feedback && instance.links.feedbackUrl
      ? [{
          title: 'Correcciones y sugerencias',
          description: 'Si un dato no cuadra, una estación aparece mal o echas en falta una métrica, cuéntanoslo con la URL y la fecha de consulta.',
          href: instance.links.feedbackUrl,
          label: 'Abrir formulario de contacto',
          external: true,
        }]
      : []),
    {
      title: 'Prensa y medios',
      description: `Para declaraciones, cifras, gráficos o entrevistas sobre movilidad ciclista en ${instance.cityName}, usa la página de prensa.`,
      href: appRoutes.prensa(),
      label: 'Ir a prensa',
      external: false,
    },
    ...(instance.links.repositoryUrl
      ? [{
          title: 'Errores técnicos y código',
          description: 'Los fallos reproducibles y las propuestas de mejora del proyecto se pueden registrar en el repositorio.',
          href: `${instance.links.repositoryUrl}/issues`,
          label: 'Abrir issues del repositorio',
          external: true,
        }]
      : []),
    ...(instance.links.ownerUrl
      ? [{
          title: 'Colaboración e investigación',
          description: 'Si trabajas en movilidad, datos abiertos o periodismo de datos y quieres usar el dataset, contacta con el proyecto.',
          href: instance.links.ownerUrl,
          label: 'Contactar con el proyecto',
          external: true,
        }]
      : []),
  ]
  const breadcrumbs = createRootBreadcrumbs({
    label: 'Contacto',
    href: appRoutes.contacto(),
  })
  const relatedLinks = [
    {
      href: appRoutes.faq(),
      label: 'Preguntas frecuentes',
      description: 'Respuestas directas sobre la red, los datos y el proyecto.',
    },
    {
      href: appRoutes.about(),
      label: 'Sobre el proyecto',
      description: 'Quién lo hace, independencia y cómo citar el observatorio.',
    },
    {
      href: appRoutes.methodology(),
      label: 'Metodología',
      description: 'Cómo se calculan las métricas y los informes.',
    },
    {
      href: appRoutes.status(),
      label: 'Estado de los datos',
      description: 'Cobertura, frescura e incidencias.',
    },
  ]
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs),
      {
        '@type': 'ContactPage',
        name: `Contacto de ${instance.brandName}`,
        description:
          `Canales de contacto de ${instance.brandName} para correcciones, prensa, colaboración y errores técnicos.`,
        url: toAbsoluteRouteUrl(appRoutes.contacto()),
        inLanguage: 'es-ES',
        isPartOf: { '@id': `${toAbsoluteRouteUrl('/')}#website` },
      },
    ],
  }

  return (
    <PageShell>
      <PublicPageViewTracker routeKey="contact" pageType="utility" template="contact" />
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }}
      />
      <InteriorHeader
        breadcrumbs={breadcrumbs.map((item) => ({
          label: item.label,
          href: item.href ?? undefined,
        }))}
        title={`Hablemos de datos de ${instance.systemName} ${instance.cityName}`}
        meta={<span className="ui-chip">Contacto</span>}
        description={
          <>
            {instance.brandName} es un proyecto independiente. No gestiona altas, abonos ni incidencias del
            servicio: para eso debes acudir a la web oficial de {instance.systemName} {instance.cityName}. Aquí puedes reportar
            errores de datos, proponer mejoras o contactar por temas de prensa.
          </>
        }
      />

      <section className="grid gap-4 md:grid-cols-2">
        {contactOptions.map((option) => (
          <article key={option.title} className="ui-section-card">
            <h2 className="text-lg font-black text-[var(--foreground)]">{option.title}</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">{option.description}</p>
            {option.external ? (
              <TrackedAnchor
                href={option.href}
                target="_blank"
                rel="noopener noreferrer"
                ctaEvent={{
                  source: 'contacto',
                  ctaId: resolveRouteKeyFromPathname(option.label),
                  destination: resolveRouteKeyFromPathname(option.href),
                  sourceRole: 'utility',
                  destinationRole: 'utility',
                  transitionKind: 'external',
                  isExternal: true,
                }}
                className="ui-inline-action mt-4 inline-flex"
              >
                {option.label}
              </TrackedAnchor>
            ) : (
              <TrackedLink
                href={option.href}
                ctaEvent={{
                  source: 'contacto',
                  ctaId: resolveRouteKeyFromPathname(option.label),
                  destination: 'prensa',
                  sourceRole: 'utility',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
                className="ui-inline-action mt-4 inline-flex"
              >
                {option.label}
              </TrackedLink>
            )}
          </article>
        ))}
      </section>

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">Antes de escribir</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[var(--muted)]">
          <li>Incluye la URL exacta y la fecha y hora de la consulta.</li>
          <li>Si el problema es de disponibilidad, indica la estación y el barrio.</li>
          <li>Para datos históricos, señala el mes y la métrica que no cuadra.</li>
          <li>No envíes datos personales que no sean necesarios para responder.</li>
        </ul>
        <p className="mt-3 text-sm text-[var(--muted)]">
          Consulta también las{' '}
          <TrackedLink
            href={appRoutes.faq()}
            className="text-[var(--primary)] underline underline-offset-2"
          >
            preguntas frecuentes
          </TrackedLink>{' '}
          y la{' '}
          <TrackedLink
            href={appRoutes.privacidad()}
            className="text-[var(--primary)] underline underline-offset-2"
          >
            política de privacidad
          </TrackedLink>
          .
        </p>
      </section>

      <RelatedContent title="También te puede interesar" links={relatedLinks} />
    </PageShell>
  )
}
